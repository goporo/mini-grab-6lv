import { Controller, Param, Post } from '@nestjs/common';
import { DriverService } from './driver.service';

@Controller('drivers')
export class DriverController {
  constructor(private driverService: DriverService) {}

  @Post(':id/online')
  async setOnline(@Param('id') id: string) {
    return this.driverService.setOnline(id);
  }

  @Post(':id/offline')
  async setOffline(@Param('id') id: string) {
    return this.driverService.setOffline(id);
  }
}
