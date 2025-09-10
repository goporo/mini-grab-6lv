import { Ride } from './ride.domain';

export interface RideRepository {
  save(ride: Ride): Promise<Ride>;
  findById(id: string): Promise<Ride | undefined>;
  findAll(): Promise<Ride[]>;
}

export class InMemoryRideRepository implements RideRepository {
  private rides: Map<string, Ride> = new Map();

  async save(ride: Ride): Promise<Ride> {
    this.rides.set(ride.id, ride);
    return ride;
  }

  async findById(id: string): Promise<Ride | undefined> {
    return this.rides.get(id);
  }

  async findAll(): Promise<Ride[]> {
    return Array.from(this.rides.values());
  }
}
