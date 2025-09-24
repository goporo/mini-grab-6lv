import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { TokensService } from './tokens.service';
import { Driver } from '../driver/entities/driver.entity';

@Module({
  imports: [TypeOrmModule.forFeature([User, Driver])],
  providers: [AuthService, TokensService],
  controllers: [AuthController],
  exports: [TokensService, TypeOrmModule],
})
export class AuthModule {}
