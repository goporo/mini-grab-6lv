import { IsNumber } from 'class-validator';

export class CreateRideDto {
  @IsNumber() pickupLat: number;
  @IsNumber() pickupLng: number;
  @IsNumber() dropoffLat: number;
  @IsNumber() dropoffLng: number;
  // flat price for L2
  @IsNumber() price: number;
}
