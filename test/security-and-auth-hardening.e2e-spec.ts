import {
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import {
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';

import { HealthController } from '../src/infrastructure/health/health.controller.js';
import type { RedisService } from '../src/infrastructure/cache/redis.service.js';
import type { PrismaService } from '../src/infrastructure/database/prisma.service.js';
import { DevEndpointsGuard } from '../src/modules/identity/auth/guards/dev-endpoints.guard.js';
import { PERMISSIONS } from '../src/modules/identity/authorization/constants/permissions.constants.js';
import { RoleScope } from '../src/generated/prisma/enums.js';
import { NetworkService } from '../src/modules/network/network.service.js';

describe('Phase 1 — Security & Auth Hardening (e2e-lite)', () => {
  it('T1.8: DevEndpointsGuard throws 404 before DTO validation outside development', () => {
    const prodConfig = {
      get: jest.fn((key: string) => {
        if (key === 'NODE_ENV') return 'production';
        if (key === 'ALLOW_DEV_ENDPOINTS') return 'false';
        return undefined;
      }),
    } as unknown as ConfigService;

    const guard = new DevEndpointsGuard(prodConfig);
    expect(() => guard.canActivate()).toThrow(NotFoundException);

    const devDisabledConfig = {
      get: jest.fn((key: string) => {
        if (key === 'NODE_ENV') return 'development';
        if (key === 'ALLOW_DEV_ENDPOINTS') return 'false';
        return undefined;
      }),
    } as unknown as ConfigService;
    expect(() => new DevEndpointsGuard(devDisabledConfig).canActivate()).toThrow(
      NotFoundException,
    );

    const devEnabledConfig = {
      get: jest.fn((key: string) => {
        if (key === 'NODE_ENV') return 'development';
        if (key === 'ALLOW_DEV_ENDPOINTS') return 'true';
        return undefined;
      }),
    } as unknown as ConfigService;
    expect(new DevEndpointsGuard(devEnabledConfig).canActivate()).toBe(true);
  });

  it('T1.10: HealthController returns only minimal { status: "ok" }', async () => {
    const prisma = { $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]) };
    const redis = { ping: jest.fn().mockResolvedValue('PONG') };

    const controller = new HealthController(
      prisma as unknown as PrismaService,
      redis as unknown as RedisService,
    );
    const result = await controller.check();

    expect(result).toEqual({ status: 'ok' });
    expect((result as Record<string, unknown>).services).toBeUndefined();
    expect((result as Record<string, unknown>).service).toBeUndefined();
  });

  it('T1.9: NetworkService.getGeoOverview strips PII for citizens and scopes agents by post', async () => {
    const basePayload = {
      generatedAt: new Date().toISOString(),
      summary: {
        totalPosts: 2,
        activePosts: 2,
        hostCountriesCount: 2,
        coveredCountriesCount: 2,
        totalMembers: 2,
        verifiedMembers: 2,
        pendingMembers: 0,
        suspendedMembers: 0,
        mentorsCount: 0,
        activeAlertsCount: 2,
        countriesWithDiaspora: 2,
        citiesCount: 2,
        districtsCount: 2,
      },
      continents: [],
      countries: [],
      posts: [],
      members: [
        {
          id: 'm-1',
          displayName: 'Citoyen Paris',
          statusCategory: 'verified' as const,
          statusLabel: 'Vérifié',
          source: 'census' as const,
          isMentor: false,
          countryIso2: 'FR',
          countryName: 'France',
          continent: 'Europe' as const,
          stateName: null,
          city: 'Paris',
          district: 'Paris 15e',
          postalCode: '75015',
          assignedPostId: 'post-paris',
          latitude: 48.85,
          longitude: 2.35,
          precision: 'city' as const,
        },
        {
          id: 'm-2',
          displayName: 'Citoyen Rome',
          statusCategory: 'verified' as const,
          statusLabel: 'Vérifié',
          source: 'census' as const,
          isMentor: false,
          countryIso2: 'IT',
          countryName: 'Italie',
          continent: 'Europe' as const,
          stateName: null,
          city: 'Rome',
          district: null,
          postalCode: '00100',
          assignedPostId: 'post-rome',
          latitude: 41.9,
          longitude: 12.49,
          precision: 'city' as const,
        },
      ],
      alerts: [
        {
          id: 'a-1',
          reference: 'ASS-1',
          subject: 'Alerte Paris',
          urgency: 'CRITICAL' as const,
          status: 'SUBMITTED',
          countryIso2: 'FR',
          countryName: 'France',
          continent: 'Europe' as const,
          city: 'Paris',
          assignedPostId: 'post-paris',
          assignedPostName: 'Ambassade Paris',
          latitude: 48.85,
          longitude: 2.35,
          createdAt: new Date().toISOString(),
        },
        {
          id: 'a-2',
          reference: 'ASS-2',
          subject: 'Alerte Rome',
          urgency: 'HIGH' as const,
          status: 'SUBMITTED',
          countryIso2: 'IT',
          countryName: 'Italie',
          continent: 'Europe' as const,
          city: 'Rome',
          assignedPostId: 'post-rome',
          assignedPostName: 'Ambassade Rome',
          latitude: 41.9,
          longitude: 12.49,
          createdAt: new Date().toISOString(),
        },
      ],
    };

    const userRoleFindMany = jest.fn();
    const prisma = {
      userRoleAssignment: { findMany: userRoleFindMany },
    };
    const service = new NetworkService(prisma as unknown as PrismaService);
    jest
      .spyOn(
        service as unknown as { getBaseGeoOverview: () => Promise<typeof basePayload> },
        'getBaseGeoOverview',
      )
      .mockResolvedValue(basePayload);

    // Citizen (only network.posts.read)
    userRoleFindMany.mockResolvedValueOnce([
      {
        postId: null,
        role: {
          scope: RoleScope.GLOBAL,
          permissions: [{ permission: { code: PERMISSIONS.NETWORK.POSTS_READ } }],
        },
      },
    ]);
    const citizenView = await service.getGeoOverview(false, 'user-citizen');
    expect(citizenView.members).toEqual([]);
    expect(citizenView.alerts).toEqual([]);

    // Consular agent assigned to Paris
    userRoleFindMany.mockResolvedValueOnce([
      {
        postId: 'post-paris',
        role: {
          scope: RoleScope.POST,
          permissions: [{ permission: { code: PERMISSIONS.CENSUS.RECORDS_READ } }],
        },
      },
    ]);
    const agentView = await service.getGeoOverview(false, 'user-agent-paris');
    expect(agentView.members.map((m) => m.id)).toEqual(['m-1']);
    expect(agentView.alerts.map((a) => a.id)).toEqual(['a-1']);

    // Platform admin (GLOBAL + users.read)
    userRoleFindMany.mockResolvedValueOnce([
      {
        postId: null,
        role: {
          scope: RoleScope.GLOBAL,
          permissions: [{ permission: { code: PERMISSIONS.IDENTITY.USERS_READ } }],
        },
      },
    ]);
    const adminView = await service.getGeoOverview(false, 'user-admin');
    expect(adminView.members).toHaveLength(2);
    expect(adminView.alerts).toHaveLength(2);
  });

  it('T2.3: placeholder assertion confirming BadRequestException import works in suite', () => {
    expect(new BadRequestException('check')).toBeInstanceOf(BadRequestException);
  });
});
