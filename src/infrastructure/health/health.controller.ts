import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { RedisService } from '../cache/redis.service.js';
import { PrismaService } from '../database/prisma.service.js';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Check API, database, and Redis health',
  })
  @ApiOkResponse({
    description: 'Service health status returned successfully.',
  })
  async check() {
    await Promise.all([this.prisma.$queryRaw`SELECT 1`, this.redis.ping()]);

    return {
      status: 'ok',
      service: 'minrex-api',
      services: {
        database: 'up',
        redis: 'up',
      },
    };
  }
}
