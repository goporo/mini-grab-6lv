import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { TokensService } from './tokens.service';

@Module({
  imports: [TypeOrmModule.forFeature([User])],
  providers: [AuthService, TokensService],
  controllers: [AuthController],
  exports: [TokensService],
})
export class AuthModule {}
