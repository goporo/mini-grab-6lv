import { Injectable } from '@nestjs/common';

interface StoreResponse {
  payloadHash: string;
  response: any;
  statusCode: number;
  createdAt: Date;
}

@Injectable()
export class IdempotencyStore {
  private store = new Map<string, StoreResponse>();

  set(key: string, payloadHash: string, response: any, statusCode: number) {
    this.store.set(key, {
      payloadHash,
      response,
      statusCode,
      createdAt: new Date(),
    });
  }

  get(key: string) {
    return this.store.get(key);
  }
}
