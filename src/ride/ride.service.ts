import { Injectable } from '@nestjs/common';
import { InMemoryRideRepository } from './ride.repo';
import { randomUUID } from 'crypto';
import { nextStatus, Ride } from './ride.domain';

@Injectable()
export class RideService {
  constructor(private repo: InMemoryRideRepository) {}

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
    return this.repo.save(ride);
  }

  async acceptRide(rideId: string, driverId: string): Promise<Ride> {
    const ride = await this.repo.findById(rideId);
    if (!ride) {
      throw new Error('Ride not found');
    }
    if (ride.status !== 'REQUESTED') {
      throw new Error('Ride already taken');
    }
    ride.driverId = driverId;
    ride.status = nextStatus(ride.status, 'accept');
    ride.updatedAt = new Date();

    return this.repo.save(ride);
  }

  async completeRide(rideId: string): Promise<Ride> {
    const ride = await this.repo.findById(rideId);
    if (!ride) {
      throw new Error('Ride not found');
    }
    if (ride.status !== 'DROPOFF') {
      throw new Error('Ride not in DROPOFF status');
    }
    ride.status = nextStatus(ride.status, 'complete');
    ride.updatedAt = new Date();

    return this.repo.save(ride);
  }
}
