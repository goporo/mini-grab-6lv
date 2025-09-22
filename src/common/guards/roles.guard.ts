import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ForbiddenException,
} from '@nestjs/common';
import { UserRole } from 'src/modules/auth/entities/user.entity';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly roles: UserRole[]) {}
  canActivate(ctx: ExecutionContext): boolean {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user;
    if (!user || !this.roles.includes(user.role))
      throw new ForbiddenException('Access denied');
    return true;
  }
}

export const Roles = (...roles: UserRole[]) => new RolesGuard(roles);
