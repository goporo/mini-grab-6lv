import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InMemoryRideRepository } from './ride.repo';
import { randomUUID } from 'crypto';
import { nextStatus, Ride } from './ride.domain';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { MetricsService } from 'src/common/metrics/metrics.service';

@Injectable()
export class RideService {
  constructor(
    private repo: InMemoryRideRepository,
    private metrics: MetricsService,
    @InjectPinoLogger(RideService.name) private logger: PinoLogger,
  ) {}

  async createRide(riderId: string, pickup: any, dropoff: any): Promise<Ride> {
    const ride: Ride = {
      id: randomUUID(),
      riderId,
      pickupLat: pickup.lat,
      pickupLng: pickup.lng,
      dropoffLat: dropoff.lat,
      dropoffLng: dropoff.lng,
      status: 'REQUESTED',
      price: 5.0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.metrics.increment('ride_created_total');
    this.logger.info({ riderId }, 'Creating new ride');
    return this.repo.save(ride);
  }

  async acceptRide(rideId: string, driverId: string): Promise<Ride> {
    const ride = await this.repo.findById(rideId);
    if (!ride) {
      throw new NotFoundException(`Ride with id ${rideId} not found`);
    }
    if (ride.status !== 'REQUESTED') {
      throw new BadRequestException(
        `Cannot accept ride in ${ride.status} status. Ride must be in REQUESTED status`,
      );
    }
    ride.driverId = driverId;
    ride.status = nextStatus(ride.status, 'accept');
    ride.updatedAt = new Date();
    this.metrics.increment('ride_assigned_total');
    this.logger.info({ rideId, driverId }, 'Ride accepted by driver');

    return this.repo.save(ride);
  }

  async startRide(rideId: string): Promise<Ride> {
    const ride = await this.repo.findById(rideId);
    if (!ride) {
      throw new NotFoundException(`Ride with id ${rideId} not found`);
    }
    if (ride.status !== 'ASSIGNED') {
      throw new BadRequestException(
        `Cannot start ride in ${ride.status} status. Ride must be in ASSIGNED status`,
      );
    }
    ride.status = nextStatus(ride.status, 'start');
    ride.updatedAt = new Date();
    this.metrics.increment('ride_started_total');
    this.logger.info({ rideId }, 'Ride started');

    return this.repo.save(ride);
  }

  async dropoffRide(rideId: string): Promise<Ride> {
    const ride = await this.repo.findById(rideId);
    if (!ride) {
      throw new NotFoundException(`Ride with id ${rideId} not found`);
    }
    if (ride.status !== 'PICKUP') {
      throw new BadRequestException(
        `Cannot dropoff ride in ${ride.status} status. Ride must be in PICKUP status`,
      );
    }
    ride.status = nextStatus(ride.status, 'dropoff');
    ride.updatedAt = new Date();
    this.metrics.increment('ride_droppedoff_total');
    this.logger.info({ rideId }, 'Ride dropped off');

    return this.repo.save(ride);
  }

  async completeRide(rideId: string): Promise<Ride> {
    const ride = await this.repo.findById(rideId);
    if (!ride) {
      throw new NotFoundException(`Ride with id ${rideId} not found`);
    }
    if (ride.status !== 'DROPOFF') {
      throw new BadRequestException(
        `Cannot complete ride in ${ride.status} status. Ride must be in DROPOFF status`,
      );
    }
    ride.status = nextStatus(ride.status, 'complete');
    ride.updatedAt = new Date();
    this.metrics.increment('ride_completed_total');
    this.logger.info({ rideId }, 'Ride completed');

    return this.repo.save(ride);
  }

  async cancelRide(rideId: string): Promise<Ride> {
    const ride = await this.repo.findById(rideId);
    if (!ride) {
      throw new NotFoundException(`Ride with id ${rideId} not found`);
    }
    if (ride.status === 'COMPLETED' || ride.status === 'CANCELLED') {
      throw new BadRequestException(
        `Cannot cancel ride in ${ride.status} status. Ride must not be in COMPLETED or CANCELLED status`,
      );
    }
    ride.status = 'CANCELLED';
    ride.updatedAt = new Date();
    this.metrics.increment('ride_cancelled_total');
    this.logger.info({ rideId }, 'Ride cancelled');

    return this.repo.save(ride);
  }

  async getAllRides(): Promise<Ride[]> {
    return this.repo.findAll();
  }
}
