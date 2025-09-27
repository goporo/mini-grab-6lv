import {
  ConflictException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { User, UserRole } from './entities/user.entity';
import { TokensService } from './tokens.service';
import { Repository } from 'typeorm';
import { LoginDto, RegisterDto } from './dtos';
import * as bcrypt from 'bcryptjs';
import { JwtPayload } from 'jsonwebtoken';
import { Driver } from '../driver/entities/driver.entity';
import { DriverStatus } from '../driver/driver-status.enum';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private usersRepo: Repository<User>,
    @InjectRepository(Driver) private driverRepo: Repository<Driver>,
    private readonly tokens: TokensService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.usersRepo.findOneBy({ phone: dto.phone });
    if (existing) {
      throw new ConflictException('Phone already exists');
    }

    const user = this.usersRepo.create({
      name: dto.name || 'Unnamed',
      phone: dto.phone,
      password: await bcrypt.hash(dto.password, 10),
      role: dto.role,
    });
    await this.usersRepo.save(user);

    if (dto.role === UserRole.DRIVER) {
      const driver = this.driverRepo.create({
        user,
        status: DriverStatus.OFFLINE,
      });
      await this.driverRepo.save(driver);
    }

    return this.tokens.issueTokens(user);
  }

  async login(dto: LoginDto) {
    const user = await this.usersRepo.findOneBy({ phone: dto.phone });
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return this.tokens.issueTokens(user);
  }

  async logout(refreshToken: string) {
    const payload = this.tokens.verifyRefresh(refreshToken) as JwtPayload;
    const user = await this.usersRepo.findOneBy({ id: payload.sub });
    if (!user || user.tokenVersion !== payload.v) {
      throw new UnauthorizedException('Invalid credentials');
    }
    user.tokenVersion += 1;
    await this.usersRepo.save(user);
    return { success: true, message: 'Logged out successfully' };
  }

  async refreshToken(refreshToken: string) {
    const payload = this.tokens.verifyRefresh(refreshToken) as JwtPayload;
    const user = await this.usersRepo.findOneBy({ id: payload.sub });
    if (!user || user.tokenVersion !== payload.v) {
      throw new UnauthorizedException('Invalid credentials');
    }
    user.tokenVersion += 1;
    await this.usersRepo.save(user);
    return this.tokens.issueTokens(user);
  }
}
