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

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(private store: IdempotencyStore) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest();
    const res = context.switchToHttp().getResponse();

    if (req.method !== 'POST') {
      return next.handle();
    }

    // Generate key from URL and body content
    const key = crypto
      .createHash('sha256')
      .update(req.url + JSON.stringify(req.body))
      .digest('hex');

    const existing = this.store.get(key);
    if (existing) {
      res.status(existing.statusCode);
      res.setHeader('Idempotency-Cached', 'true');
      return of(existing.response);
    }

    return next.handle().pipe(
      tap((responseBody) => {
        const statusCode = res.statusCode ?? 200;
        this.store.set(key, '', responseBody, statusCode);
      }),
    );
  }
}
