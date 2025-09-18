import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { DriverModule } from './driver/driver.module';
import { RideModule } from './ride/ride.module';
import { HealthModule } from './health/health.module';
import { PinoLoggerModule } from './common/logging/pino-logger';
import { CorrelationIdMiddleware } from './common/middleware/correlation-id.middleware';
import { IdempotencyInterceptor } from './common/idempotency/idempotency.interceptor';
import { IdempotencyModule } from './common/idempotency/idempotency.module';
import { MetricsModule } from './common/metrics/metrics.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DatabaseModule } from './database/database.module';

@Module({
  imports: [
    PinoLoggerModule,
    DriverModule,
    RideModule,
    HealthModule,
    IdempotencyModule,
    MetricsModule,
    DatabaseModule,
  ],
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: IdempotencyInterceptor,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(CorrelationIdMiddleware).forRoutes('*');
  }
}
