import { Module } from '@nestjs/common';
import { DriverService } from './driver.service';
import { DriverController } from './driver.controller';
import { InMemoryDriverRepository } from './driver.repo';

@Module({
  controllers: [DriverController],
  providers: [DriverService, InMemoryDriverRepository],
})
export class DriverModule {}
