import { Injectable } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import { User } from './entities/user.entity';
import { AppConfigService } from '../../common/config/app-config.service';

@Injectable()
export class TokensService {
  constructor(private readonly cfg: AppConfigService) {}

  signAccess(payload: object) {
    return jwt.sign(payload, this.cfg.jwtAccessSecret, {
      expiresIn: this.cfg.jwtAccessExpiresIn,
      algorithm: 'HS256', // symmetric signing
    });
  }

  signRefresh(payload: object) {
    return jwt.sign(payload, this.cfg.jwtRefreshSecret, {
      expiresIn: this.cfg.jwtRefreshExpiresIn,
      algorithm: 'HS256',
    });
  }

  verifyAccess(token: string) {
    return jwt.verify(token, this.cfg.jwtAccessSecret, {
      algorithms: ['HS256'],
    });
  }

  verifyRefresh(token: string) {
    return jwt.verify(token, this.cfg.jwtRefreshSecret, {
      algorithms: ['HS256'],
    });
  }

  issueTokens(user: User) {
    const base = { sub: user.id, role: user.role, v: user.tokenVersion };
    return {
      access_token: this.signAccess(base),
      refresh_token: this.signRefresh(base),
    };
  }
}
