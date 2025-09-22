import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { User } from 'src/modules/auth/entities/user.entity';
import { TokensService } from 'src/modules/auth/tokens.service';
import { Repository } from 'typeorm';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly tokens: TokensService,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}
  async canActivate(ctx: ExecutionContext) {
    const request = ctx.switchToHttp().getRequest();
    const authHeader = request.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) throw new UnauthorizedException('Missing token');

    try {
      const payload = this.tokens.verifyAccess(token) as any;
      const user = await this.users.findOneBy({ id: payload.sub });
      if (!user || user.tokenVersion !== payload.v)
        throw new UnauthorizedException('Invalid token');
      request.user = { id: payload.sub, role: payload.role, v: payload.v };
      return true;
    } catch {
      throw new UnauthorizedException('Invalid token');
    }
  }
}
