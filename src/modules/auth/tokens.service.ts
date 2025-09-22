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
    });
  }

  signRefresh(payload: object) {
    return jwt.sign(payload, this.cfg.jwtRefreshSecret, {
      expiresIn: this.cfg.jwtRefreshExpiresIn,
    });
  }

  verifyAccess(token: string) {
    return jwt.verify(token, this.cfg.jwtAccessSecret);
  }

  verifyRefresh(token: string) {
    return jwt.verify(token, this.cfg.jwtRefreshSecret);
  }

  issueTokens(user: User) {
    const base = { sub: user.id, role: user.role, v: user.tokenVersion };
    return {
      access_token: this.signAccess(base),
      refresh_token: this.signRefresh(base),
    };
  }
}
