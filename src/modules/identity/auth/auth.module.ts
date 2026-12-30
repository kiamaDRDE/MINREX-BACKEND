import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';

import { MailModule } from '../../../infrastructure/mail/mail.module.js';
import { SmsModule } from '../../../infrastructure/sms/sms.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';

import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { ConsularIdentityService } from './consular-identity.service.js';
import { AccessTokenGuard } from './guards/access-token.guard.js';
import { AuthCookieGuard } from './guards/auth-cookie.guard.js';
import { AuthRateLimitGuard } from './guards/auth-rate-limit.guard.js';
import { DevEndpointsGuard } from './guards/dev-endpoints.guard.js';

@Module({
  imports: [
    ConfigModule,

    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
        signOptions: {
          algorithm: 'HS256',
          issuer: 'minrex-api',
          audience: 'minrex-api:access',
        },
        verifyOptions: {
          algorithms: ['HS256'],
          issuer: 'minrex-api',
          audience: 'minrex-api:access',
          ignoreExpiration: false,
        },
      }),
    }),

    MailModule,
    SmsModule,
    AuthorizationModule,
  ],

  controllers: [AuthController],

  providers: [
    AuthService,
    ConsularIdentityService,
    AccessTokenGuard,
    AuthRateLimitGuard,
    AuthCookieGuard,
    DevEndpointsGuard,
  ],

  exports: [AuthService, ConsularIdentityService, JwtModule, AccessTokenGuard],
})
export class AuthModule {}
