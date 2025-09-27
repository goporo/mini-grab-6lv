import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { DriverService } from './driver.service';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { Roles } from 'src/common/decorators/roles.decorator';
import { UserRole } from '../auth/entities/user.entity';
import { UpdateLocationDto } from './dtos';
import { DriverLocationCache } from './driver-location-cache.service';

@UseGuards(RolesGuard)
@Roles(UserRole.DRIVER)
@Controller('me/driver')
export class DriverController {
  constructor(
    private driverService: DriverService,
    private driverLocationCache: DriverLocationCache,
  ) {}

  @Get()
  async getProfile(req: any) {
    return this.driverService.getProfile(req.user.id);
  }

  @Post('online')
  async setOnline(@Req() req: any) {
    return this.driverService.setOnline(req.user.id);
  }

  @Post('offline')
  async setOffline(@Req() req: any) {
    await this.driverService.setOffline(req.user.id);
    await this.driverLocationCache.remove(req.user.id);
    return { driverId: req.user.id, status: 'offline' };
  }

  @Post('location')
  async updateLocation(@Body() dto: UpdateLocationDto, @Req() req: any) {
    const { latitude, longitude } = dto;
    const driverId = req.user.id;

    const location = await this.driverService.updateLocation(
      driverId,
      latitude,
      longitude,
    );

    await this.driverLocationCache.setLocation(
      location.driverId,
      latitude,
      longitude,
    );

    return {
      driverId: location.driverId,
      latitude: location.latitude,
      longitude: location.longitude,
      updatedAt: location.updatedAt,
    };
  }
}
