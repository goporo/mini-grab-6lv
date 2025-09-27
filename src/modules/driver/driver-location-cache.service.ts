import { Injectable, Inject } from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class DriverLocationCache {
  private readonly key = 'drivers:online';

  constructor(@Inject('REDIS_CLIENT') private readonly redis: Redis) {}

  async setLocation(driverId: string, lat: number, lng: number): Promise<void> {
    await this.redis.geoadd(this.key, lng, lat, driverId);
  }

  async remove(driverId: string): Promise<void> {
    await this.redis.zrem(this.key, driverId);
  }

  /**
   * Get nearest drivers to a pickup point.
   * Default radius: 5km, returns top 5.
   */
  async nearby(
    lat: number,
    lng: number,
    radiusMeters = 5000,
    limit = 5,
  ): Promise<string[]> {
    return (await this.redis.geosearch(
      this.key,
      'FROMLONLAT',
      lng,
      lat,
      'BYRADIUS',
      radiusMeters,
      'm',
      'ASC',
      'COUNT',
      limit,
    )) as string[];
  }

  async distance(driverA: string, driverB: string): Promise<number | null> {
    const dist = await this.redis.geodist(this.key, driverA, driverB);
    return dist ? parseFloat(dist) : null;
  }
}
