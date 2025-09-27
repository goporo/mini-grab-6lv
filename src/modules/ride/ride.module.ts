import { Module } from '@nestjs/common';
import { RideController } from './ride.controller';
import { RideService } from './ride.service';
import { MetricsModule } from 'src/common/metrics/metrics.module';
import { DriverLocation } from '../driver/entities/driver-location.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Ride } from './entities/ride.entity';
import { Driver } from '../driver/entities/driver.entity';
import { User } from '../auth/entities/user.entity';
import { DriverLocationCache } from '../driver/driver-location-cache.service';

@Module({
  imports: [
    MetricsModule,
    TypeOrmModule.forFeature([Ride, Driver, User, DriverLocation]),
  ],
  controllers: [RideController],
  providers: [RideService, DriverLocationCache],
})
export class RideModule {}
