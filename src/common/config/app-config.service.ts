import { Injectable } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import { requiredEnv } from './env';

@Injectable()
export class AppConfigService {
  get jwtAccessSecret(): jwt.Secret {
    return requiredEnv('JWT_ACCESS_SECRET');
  }

  get jwtRefreshSecret(): jwt.Secret {
    return requiredEnv('JWT_REFRESH_SECRET');
  }

  get jwtAccessExpiresIn(): jwt.SignOptions['expiresIn'] {
    return (process.env.JWT_ACCESS_EXPIRES_IN ??
      '15m') as jwt.SignOptions['expiresIn'];
  }

  get jwtRefreshExpiresIn(): jwt.SignOptions['expiresIn'] {
    return (process.env.JWT_REFRESH_EXPIRES_IN ??
      '7d') as jwt.SignOptions['expiresIn'];
  }
}
