import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseInterceptors,
  Req,
  UseGuards,
} from '@nestjs/common';
import { RideService } from './ride.service';
import { IdempotencyInterceptor } from 'src/common/idempotency/idempotency.interceptor';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { Roles } from 'src/common/decorators/roles.decorator';
import { UserRole } from '../auth/entities/user.entity';

@Controller('rides')
export class RideController {
  constructor(private rideService: RideService) {}

  @Get()
  async getAllRides() {
    return this.rideService.getAllRides();
  }

  @Post()
  @UseInterceptors(IdempotencyInterceptor)
  @UseGuards(RolesGuard)
  @Roles(UserRole.RIDER)
  async createRide(@Body() body: any, @Req() req: any) {
    return this.rideService.createRide(req.user.id, body.pickup, body.dropoff);
  }

  @Post(':id/accept')
  @UseGuards(RolesGuard)
  @Roles(UserRole.DRIVER)
  async acceptRide(@Param('id') id: string, @Req() req: any) {
    return this.rideService.acceptRide(id, req.user.id);
  }

  @Post(':id/start')
  @UseGuards(RolesGuard)
  @Roles(UserRole.DRIVER)
  async startRide(@Param('id') id: string) {
    return this.rideService.startRide(id);
  }

  @Post(':id/dropoff')
  @UseGuards(RolesGuard)
  @Roles(UserRole.DRIVER)
  async dropoffRide(@Param('id') id: string) {
    return this.rideService.dropoffRide(id);
  }

  @Post(':id/complete')
  @UseGuards(RolesGuard)
  @Roles(UserRole.DRIVER)
  async completeRide(@Param('id') id: string) {
    return this.rideService.completeRide(id);
  }

  @Post(':id/cancel')
  @UseGuards(RolesGuard)
  @Roles(UserRole.RIDER, UserRole.DRIVER)
  async cancelRide(@Param('id') id: string) {
    return this.rideService.cancelRide(id);
  }
}
