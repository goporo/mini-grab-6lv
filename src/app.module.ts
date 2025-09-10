import { Module } from '@nestjs/common';
import { DriverModule } from './driver/driver.module';
import { RideModule } from './ride/ride.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [DriverModule, RideModule, HealthModule],
})
export class AppModule {}
