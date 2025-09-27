import { Inject, Injectable } from '@nestjs/common';
import Redis from 'ioredis';

interface IdempotencyRecord {
  requestHash: string;
  statusCode: number;
  response: any;
  createdAt: string;
}

@Injectable()
export class IdempotencyStore {
  private readonly ttlSeconds = 60 * 10; // 10 minutes

  constructor(@Inject('REDIS_CLIENT') private readonly redis: Redis) {}

  async get(key: string): Promise<IdempotencyRecord | null> {
    const data = await this.redis.get(key);
    return data ? JSON.parse(data) : null;
  }

  async set(key: string, record: IdempotencyRecord): Promise<void> {
    await this.redis.set(key, JSON.stringify(record), 'EX', this.ttlSeconds);
  }
}
