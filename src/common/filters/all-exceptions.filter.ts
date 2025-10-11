import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Response, Request } from 'express';
import { MetricsService } from 'src/modules/metrics/metrics.service';

@Catch()
@Injectable()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(private readonly metrics: MetricsService) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let code = 'INTERNAL_ERROR';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      message = (exception.getResponse() as any).message ?? exception.message;
      code = exception.name;
    } else if (exception instanceof Error) {
      message = exception.message;
    }

    // Catch Guard errors errors for metrics
    const method = (req.method || 'GET').toUpperCase();
    const route = req.path || req.url || 'unknown';
    if (!route.includes('/metrics')) {
      this.metrics.recordRequest(method, route, status, undefined);
    }

    res.status(status).json({
      statusCode: status,
      code,
      message,
      method: req.method,
      path: req.url,
      correlationId: (req as any).correlationId,
      timestamp: new Date().toISOString(),
    });
  }
}
