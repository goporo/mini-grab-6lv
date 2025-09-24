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

@Controller('rides')
export class RideController {
  constructor(private rideService: RideService) {}

  @Get()
  async getAllRides() {
    return this.rideService.getAllRides();
  }

  @Post()
  @UseInterceptors(IdempotencyInterceptor)
  async createRide(@Body() body: any) {
    return this.rideService.createRide(body.riderId, body.pickup, body.dropoff);
  }

  @Post(':id/accept')
  async acceptRide(@Param('id') id: string, @Body() body: any) {
    return this.rideService.acceptRide(id, body.driverId);
  }

  @Post(':id/start')
  async startRide(@Param('id') id: string) {
    return this.rideService.startRide(id);
  }

  @Post(':id/dropoff')
  async dropoffRide(@Param('id') id: string) {
    return this.rideService.dropoffRide(id);
  }

  @Post(':id/complete')
  async completeRide(@Param('id') id: string) {
    return this.rideService.completeRide(id);
  }

  @Post(':id/cancel')
  async cancelRide(@Param('id') id: string) {
    return this.rideService.cancelRide(id);
  }
}
