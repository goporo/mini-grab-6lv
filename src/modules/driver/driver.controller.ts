import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { DriverService } from './driver.service';
import { AuthGuard } from 'src/common/guards/auth.guard';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { Roles } from 'src/common/decorators/roles.decorator';
import { UserRole } from '../auth/entities/user.entity';
import { UpdateLocationDto } from './dtos';

@UseGuards(RolesGuard)
@Roles(UserRole.DRIVER)
@Controller('me/driver')
export class DriverController {
  constructor(private driverService: DriverService) {}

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
    return this.driverService.setOffline(req.user.id);
  }

  @Post('location')
  async updateLocation(@Body() dto: UpdateLocationDto, @Req() req: any) {
    return this.driverService.updateLocation(
      req.user.id,
      dto.latitude,
      dto.longitude,
    );
  }
}
