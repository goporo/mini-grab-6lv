import { Module } from '@nestjs/common';
import { RideController } from './ride.controller';
import { RideService } from './ride.service';
import { InMemoryRideRepository } from './ride.repo';

@Module({
  controllers: [RideController],
  providers: [RideService, InMemoryRideRepository],
})
export class RideModule {}
