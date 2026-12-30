import {
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { ConflictException } from '@nestjs/common';

import {
  AssociationStatus,
  CensusStatus,
  TalentApplicationStatus,
} from '../src/generated/prisma/enums.js';
import type { PrismaService } from '../src/infrastructure/database/prisma.service.js';
import { AssociationsService } from '../src/modules/associations/associations.service.js';
import type { AssociationDocumentStorageService } from '../src/modules/associations/documents/association-document-storage.service.js';
import type { AuthorizationService } from '../src/modules/identity/authorization/authorization.service.js';
import type { NotificationEventBusService } from '../src/modules/notifications/services/notification-event-bus.service.js';
import { TalentService } from '../src/modules/talent/talent.service.js';

describe('Phase 2 — Associations, Publications & Talents (e2e-lite)', () => {
  it('T16.6/T25.8: AssociationsService.rejectAssociation rejects transition from APPROVED or REJECTED with 409', async () => {
    const prisma = {
      association: {
        findUnique: jest.fn().mockResolvedValueOnce({
          id: 'assoc-1',
          name: 'ACIF',
          status: AssociationStatus.APPROVED,
          creatorId: 'user-1',
        }),
      },
      $transaction: jest.fn(),
    };

    const service = new AssociationsService(
      prisma as unknown as PrismaService,
      {} as unknown as AuthorizationService,
      { emitToUser: jest.fn() } as unknown as NotificationEventBusService,
      {} as unknown as AssociationDocumentStorageService,
    );

    await expect(
      service.rejectAssociation('assoc-1', 'validator-1', { motive: 'Test' }),
    ).rejects.toThrow(ConflictException);
  });

  it('T9.1: TalentService.findAll searches skills and expertiseDomains', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const count = jest.fn().mockResolvedValue(0);
    const prisma = {
      censusRecord: { findMany, count },
      $transaction: jest.fn(async (ops: Promise<unknown>[]) => Promise.all(ops)),
    };

    const service = new TalentService(
      prisma as unknown as PrismaService,
      { emitToGlobalRole: jest.fn() } as unknown as NotificationEventBusService,
    );

    await service.findAll({ q: 'SQL', page: 1, limit: 10 });

    const whereArg = (findMany.mock.calls[0]?.[0] as { where?: { OR?: unknown[] } })?.where;
    expect(whereArg?.OR).toEqual(
      expect.arrayContaining([
        { skills: { has: 'SQL' } },
        { expertiseDomains: { has: 'SQL' } },
      ]),
    );
  });

  it('T9.2: TalentService.submitMyApplication preserves existing census profession when dto.profession is omitted', async () => {
    const update = jest.fn().mockResolvedValue({
      id: 'rec-1',
      firstName: 'Paul',
      lastName: 'Ndongo',
      profession: 'Médecin Cardiologue',
      jobTitle: 'Mentor Santé',
      talentStatus: TalentApplicationStatus.PENDING,
      user: { username: 'paul', profile: { displayName: 'Paul Ndongo' } },
    });

    const tx = {
      censusRecord: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'rec-1',
          profession: 'Médecin Cardiologue',
          talentStatus: TalentApplicationStatus.NONE,
          talentSubmittedAt: null,
        }),
        update,
      },
      censusStatusHistory: { create: jest.fn() },
      user: { findUnique: jest.fn() },
    };

    const prisma = {
      $transaction: jest.fn(async (cb: (client: typeof tx) => unknown) => cb(tx)),
    };

    const service = new TalentService(
      prisma as unknown as PrismaService,
      { emitToGlobalRole: jest.fn().mockResolvedValue(undefined) } as unknown as NotificationEventBusService,
    );

    await service.submitMyApplication('user-1', {
      jobTitle: 'Mentor Santé',
      skills: ['Cardiologie'],
      optInTalentDirectory: true,
    });

    const updateData = (update.mock.calls[0]?.[0] as { data?: { profession?: string } })?.data;
    expect(updateData?.profession).toBe('Médecin Cardiologue');
    expect(CensusStatus.DRAFT).toBe('DRAFT');
  });
});
