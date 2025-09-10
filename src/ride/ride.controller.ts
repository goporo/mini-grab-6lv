import { Body, Controller, Param, Post } from '@nestjs/common';
import { RideService } from './ride.service';

@Controller('rides')
export class RideController {
  constructor(private rideService: RideService) {}

  @Post()
  async createRide(@Body() body: any) {
    return this.rideService.createRide(body.riderId, body.pickup, body.dropoff);
  }
  @Post(':id/accept')
  async acceptRide(@Param('id') id: string, @Body() body: any) {
    return this.rideService.acceptRide(id, body.driverId);
  }

  @Post(':id/complete')
  async completeRide(@Param('id') id: string) {
    return this.rideService.completeRide(id);
  }
}
