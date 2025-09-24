import { Module } from '@nestjs/common';
import { DriverService } from './driver.service';
import { DriverController } from './driver.controller';
import { AuthModule } from '../auth/auth.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Driver } from './entities/driver.entity';
import { DriverLocation } from './entities/driver-location.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([Driver, DriverLocation])],
  controllers: [DriverController],
  providers: [DriverService],
})
export class DriverModule {}
