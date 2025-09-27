import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { applyRideAction, RideAction, RideStatus } from './ride.domain';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { MetricsService } from 'src/common/metrics/metrics.service';
import { In, Repository } from 'typeorm';
import { Ride } from './entities/ride.entity';
import { Driver } from '../driver/entities/driver.entity';
import { DriverStatus } from '../driver/driver-status.enum';
import { InjectRepository } from '@nestjs/typeorm';
import { DriverLocation } from '../driver/entities/driver-location.entity';
import { User } from '../auth/entities/user.entity';
import { DriverLocationCache } from '../driver/driver-location-cache.service';

@Injectable()
export class RideService {
  constructor(
    @InjectRepository(Ride) private readonly rideRepo: Repository<Ride>,
    @InjectRepository(Driver) private readonly driverRepo: Repository<Driver>,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    @InjectPinoLogger(RideService.name) private logger: PinoLogger,
    @InjectRepository(DriverLocation)
    private readonly locations: Repository<DriverLocation>,
    private readonly metrics: MetricsService,
    private driverLocationCache: DriverLocationCache,
  ) {}

  private readonly MAX_ASSIGN_RETRIES = 3;

  private async tryAssignNearest(ride: Ride): Promise<Ride> {
    const candidates = await this.driverLocationCache.nearby(
      ride.pickupLat,
      ride.pickupLng,
      5000,
      5,
    );

    if (!candidates.length) {
      this.logger.warn({ rideId: ride.id }, 'No available drivers found');
      return ride;
    }

    for (let attempt = 1; attempt <= this.MAX_ASSIGN_RETRIES; attempt++) {
      for (const driverId of candidates) {
        const queryRunner =
          this.rideRepo.manager.connection.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
          // 1. Lock the ride row
          const freshRide = await queryRunner.manager.findOne(Ride, {
            where: { id: ride.id },
            lock: { mode: 'pessimistic_write' },
          });

          if (!freshRide || freshRide.status !== RideStatus.REQUESTED) {
            await queryRunner.rollbackTransaction();
            return ride;
          }

          // 2. Lock the driver row (only AVAILABLE drivers)
          const driver = await queryRunner.manager.findOne(Driver, {
            where: { id: driverId, status: DriverStatus.AVAILABLE },
            lock: { mode: 'pessimistic_write' },
          });

          if (!driver) {
            // Clean up stale driver from cache if it doesn't exist in database
            const driverExists = await queryRunner.manager.findOne(Driver, {
              where: { id: driverId },
            });

            if (!driverExists) {
              await this.driverLocationCache.remove(driverId);
            }

            await queryRunner.rollbackTransaction();
            continue;
          }

          // 3. Assign ride + mark driver busy
          freshRide.status = RideStatus.ASSIGNED;
          freshRide.driver = driver;
          freshRide.assignedAt = new Date();

          driver.status = DriverStatus.BUSY;

          await queryRunner.manager.save([freshRide, driver]);
          await queryRunner.commitTransaction();

          this.logger.info(
            { rideId: ride.id, driverId },
            'Assigned driver successfully',
          );

          return freshRide;
        } catch (err) {
          await queryRunner.rollbackTransaction();
          if (attempt === this.MAX_ASSIGN_RETRIES) throw err;

          this.logger.warn(
            { rideId: ride.id, attempt, err: err.message },
            'Assignment conflict, retrying...',
          );

          await new Promise((res) => setTimeout(res, 50 * attempt));
        }
      }
    }

    return ride;
  }

  async createRide(
    riderId: string,
    pickup: { lat: number; lng: number },
    dropoff: { lat: number; lng: number },
  ): Promise<Ride> {
    const rider = await this.userRepo.findOne({ where: { id: riderId } });
    if (!rider) {
      throw new NotFoundException(`Rider with id ${riderId} not found`);
    }

    const now = new Date();
    const ride: Ride = {
      id: randomUUID(),
      rider,
      driver: null,
      pickupLat: pickup.lat,
      pickupLng: pickup.lng,
      dropoffLat: dropoff.lat,
      dropoffLng: dropoff.lng,
      status: RideStatus.REQUESTED,
      price: 5.0,
      createdAt: now,
      updatedAt: now,
      requestedAt: now,
      assignedAt: null,
      completedAt: null,
      cancelledAt: null,
    } as Ride;

    await this.rideRepo.save(ride);

    const finalRide = await this.tryAssignNearest(ride);

    this.metrics.increment('ride_created_total');
    this.logger.info({ riderId }, 'Ride created successfully');

    return finalRide;
  }

  private async performAction(
    rideId: string,
    action: RideAction,
    updates?: Partial<Ride>,
  ): Promise<Ride> {
    const ride = await this.rideRepo.findOne({
      where: { id: rideId },
      relations: ['driver'],
    });

    if (!ride) {
      throw new NotFoundException(`Ride ${rideId} not found`);
    }
    const { metrics, driverStatusChange } = applyRideAction(ride, action);

    if (updates) {
      const currentDriver = ride.driver;
      Object.assign(ride, updates);
      if (!updates.driver) {
        ride.driver = currentDriver;
      }
    }
    ride.updatedAt = new Date();

    if (driverStatusChange && ride.driver) {
      ride.driver.status = driverStatusChange;
      await this.driverRepo.save(ride.driver);
      this.logger.info(
        { rideId, driverId: ride.driver.id, newStatus: driverStatusChange },
        'Driver status updated',
      );
    }

    const updatedRide = await this.rideRepo.save(ride);

    this.metrics.increment(metrics);
    this.logger.info({ rideId }, `Ride ${action} completed`);

    return updatedRide;
  }

  async acceptRide(rideId: string, driverId: string): Promise<Ride> {
    const driver = await this.driverRepo.findOne({
      where: { user: { id: driverId } },
    });
    if (!driver) {
      throw new NotFoundException(`Driver with id ${driverId} not found`);
    }
    return this.performAction(rideId, RideAction.accept, { driver });
  }

  async startRide(rideId: string): Promise<Ride> {
    return this.performAction(rideId, RideAction.start);
  }

  async dropoffRide(rideId: string): Promise<Ride> {
    return this.performAction(rideId, RideAction.dropoff);
  }

  async completeRide(rideId: string): Promise<Ride> {
    return this.performAction(rideId, RideAction.complete);
  }

  async cancelRide(rideId: string): Promise<Ride> {
    return this.performAction(rideId, RideAction.cancel);
  }

  async getAllRides(): Promise<Ride[]> {
    return this.rideRepo.find();
  }
}
