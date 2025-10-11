import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { MetricsService } from './metrics.service';
import { Request, Response } from 'express';

@Injectable()
export class MetricsInterceptor implements NestInterceptor {
  constructor(private readonly metrics: MetricsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const ctx = context.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    // Some transports might not be HTTP
    if (!request || !response) {
      return next.handle();
    }

    // Skip metrics endpoint to avoid self-scraping
    const url: string = request.originalUrl || request.url || '';
    if (url.includes('/metrics')) {
      return next.handle();
    }

    const method = (request.method || 'GET').toUpperCase();
    const route = request.path || url || 'unknown';

    // Start timer for response time tracking
    const startTime = Date.now();

    return next.handle().pipe(
      tap({
        next: () => {
          const durationSeconds = (Date.now() - startTime) / 1000;
          this.metrics.recordRequest(
            method,
            route,
            response.statusCode,
            durationSeconds,
          );
        },
        error: () => {
          const durationSeconds = (Date.now() - startTime) / 1000;
          this.metrics.recordRequest(
            method,
            route,
            response.statusCode || 500,
            durationSeconds,
          );
        },
      }),
    );
  }
}
