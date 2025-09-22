import {
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsPhoneNumber,
  MinLength,
} from 'class-validator';
import { UserRole } from './entities/user.entity';

export class RegisterDto {
  name?: string;

  @IsPhoneNumber()
  phone: string;

  @MinLength(6)
  password: string;

  @IsEnum(UserRole)
  role: UserRole;
}

export class LoginDto {
  @IsPhoneNumber()
  phone: string;

  @MinLength(6)
  password: string;
}

export class RefreshTokenDto {
  @IsNotEmpty()
  refreshToken: string;
}
