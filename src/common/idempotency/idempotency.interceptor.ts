import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { IdempotencyStore } from './idempotency.store';
import { Observable, of } from 'rxjs';
import { tap } from 'rxjs/operators';
import * as crypto from 'crypto';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(
    private store: IdempotencyStore,
    @InjectPinoLogger(IdempotencyInterceptor.name) private logger: PinoLogger,
  ) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<any>> {
    const req = context.switchToHttp().getRequest();
    const res = context.switchToHttp().getResponse();

    if (req.method !== 'POST') {
      return next.handle();
    }
    const requestHash = crypto
      .createHash('sha256')
      .update(JSON.stringify(req.body))
      .digest('hex');

    const userId = req.user?.id || 'anon';
    const endpoint = req.url.split('?')[0];
    const key = `idempotency:${userId}:${endpoint}`;

    const existing = await this.store.get(key);

    if (existing) {
      if (existing.requestHash !== requestHash) {
        this.logger.warn(`Payload changed for ${key}, processing new request`);
      } else {
        res.status(existing.statusCode);
        res.setHeader('Idempotency-Cached', 'true');
        return of(existing.response);
      }
    }

    return next.handle().pipe(
      tap((responseBody) => {
        const statusCode = res.statusCode ?? 200;

        // Fire and forget - don't wait for the store operation
        void this.store.set(key, {
          requestHash: requestHash,
          statusCode,
          response: responseBody,
          createdAt: new Date().toISOString(),
        });
      }),
    );
  }
}
