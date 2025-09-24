import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { applyRideAction, RideAction, RideStatus } from './ride.domain';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { MetricsService } from 'src/common/metrics/metrics.service';
import { Repository } from 'typeorm';
import { Ride } from './entities/ride.entity';
import { Driver } from '../driver/entities/driver.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { DriverLocation } from '../driver/entities/driver-location.entity';
import { User } from '../auth/entities/user.entity';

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
  ) {}

  async createRide(riderId: string, pickup: any, dropoff: any): Promise<Ride> {
    const rider = await this.userRepo.findOne({ where: { id: riderId } });
    if (!rider) {
      throw new NotFoundException(`Rider with id ${riderId} not found`);
    }

    // for L2, we use flat price
    // in real world, we will calculate based on distance, time, demand etc
    // here we just set a fixed price for simplicity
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
      createdAt: new Date(),
      updatedAt: new Date(),
      requestedAt: new Date(),
      assignedAt: null,
      completedAt: null,
      cancelledAt: null,
    };

    await this.rideRepo.save(ride);

    this.metrics.increment('ride_created_total');
    this.logger.info({ riderId }, 'Creating new ride');

    return ride;
  }

  private async performAction(
    rideId: string,
    action: RideAction,
    updates?: Partial<Ride>,
  ): Promise<Ride> {
    const ride = await this.rideRepo.findOne({ where: { id: rideId } });
    if (!ride) throw new NotFoundException(`Ride ${rideId} not found`);
    const { metrics } = applyRideAction(ride, action);
    Object.assign(ride, updates);
    ride.updatedAt = new Date();
    await this.rideRepo.save(ride);
    this.metrics.increment(metrics);
    this.logger.info({ rideId }, `Ride ${action}`);
    return ride;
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
