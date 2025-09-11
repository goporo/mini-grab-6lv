import { Module } from '@nestjs/common';
import { RideController } from './ride.controller';
import { RideService } from './ride.service';
import { InMemoryRideRepository } from './ride.repo';
import { MetricsModule } from 'src/common/metrics/metrics.module';

@Module({
  imports: [MetricsModule],
  controllers: [RideController],
  providers: [RideService, InMemoryRideRepository],
})
export class RideModule {}
