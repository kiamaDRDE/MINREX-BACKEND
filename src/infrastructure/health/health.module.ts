import { Module } from '@nestjs/common';

import { AuthModule } from '../../modules/identity/auth/auth.module.js';
import { AuthorizationModule } from '../../modules/identity/authorization/authorization.module.js';
import { HealthController } from './health.controller.js';

@Module({
  imports: [AuthModule, AuthorizationModule],
  controllers: [HealthController],
})
export class HealthModule {}
