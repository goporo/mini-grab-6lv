import { Injectable } from '@nestjs/common';
import * as client from 'prom-client';

@Injectable()
export class MetricsService {
  readonly httpRequestsTotal = new client.Counter({
    name: 'http_requests_total',
    help: 'Total number of HTTP requests',
    labelNames: ['method', 'route', 'status'] as const,
  });

  readonly httpRequestDuration = new client.Histogram({
    name: 'http_request_duration_seconds',
    help: 'HTTP request duration in seconds',
    labelNames: ['method', 'route'] as const,
    buckets: [0.1, 0.3, 0.5, 1, 2, 5],
  });

  readonly httpErrorsTotal = new client.Counter({
    name: 'http_errors_total',
    help: 'Total number of HTTP errors',
    labelNames: ['method', 'route', 'status_code'] as const,
  });

  recordRequest(
    method: string,
    route: string,
    status: number,
    durationSeconds?: number,
  ) {
    this.httpRequestsTotal.inc({
      method,
      route,
      status: String(status),
    });

    if (durationSeconds !== undefined) {
      this.httpRequestDuration.observe({ method, route }, durationSeconds);
    }

    if (status >= 400) {
      this.httpErrorsTotal.inc({
        method,
        route,
        status_code: String(status),
      });
    }
  }
}
