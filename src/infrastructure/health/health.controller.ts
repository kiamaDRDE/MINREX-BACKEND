import { Controller, Get, Optional, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { AccessTokenGuard } from '../../modules/identity/auth/guards/access-token.guard.js';
import { PERMISSIONS } from '../../modules/identity/authorization/constants/permissions.constants.js';
import { RequirePermissions } from '../../modules/identity/authorization/decorators/require-permissions.decorator.js';
import { PermissionsGuard } from '../../modules/identity/authorization/guards/permissions.guard.js';
import { RedisService } from '../cache/redis.service.js';
import { PrismaService } from '../database/prisma.service.js';
import { DynamicTranslationService } from '../i18n/dynamic-translation.service.js';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    @Optional()
    private readonly dynamicTranslation?: DynamicTranslationService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Check API liveness status',
  })
  @ApiOkResponse({
    description: 'Minimal public health status returned successfully.',
  })
  async check() {
    await Promise.all([this.prisma.$queryRaw`SELECT 1`, this.redis.ping()]);

    return {
      status: 'ok',
    };
  }

  @Get('details')
  @UseGuards(AccessTokenGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.IDENTITY.USERS_READ)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Detailed health status for administrators (DB, Redis, translation circuit-breaker)',
  })
  @ApiOkResponse({
    description: 'Detailed infrastructure health status returned successfully.',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  @ApiForbiddenResponse({ description: 'Administrator permission required.' })
  async details() {
    await Promise.all([this.prisma.$queryRaw`SELECT 1`, this.redis.ping()]);

    return {
      status: 'ok',
      service: 'minrex-api',
      services: {
        database: 'up',
        redis: 'up',
        ...(this.dynamicTranslation
          ? { translation: this.dynamicTranslation.getStatus() }
          : {}),
      },
    };
  }
}
