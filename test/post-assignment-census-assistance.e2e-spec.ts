import {
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { BadRequestException } from '@nestjs/common';

import { AssignmentStatus, DiplomaticPostStatus, RoleScope } from '../src/generated/prisma/enums.js';
import type { PrismaService } from '../src/infrastructure/database/prisma.service.js';
import { CensusDocumentStorageService } from '../src/modules/census/documents/census-document-storage.service.js';
import { AccessService } from '../src/modules/identity/access/access.service.js';
import type { NotificationEventBusService } from '../src/modules/notifications/services/notification-event-bus.service.js';

describe('Phase 1 — Post Assignment Sync & Census Magic Bytes (e2e-lite)', () => {
  it('T5.4/T14.5: CensusDocumentStorageService rejects fake PDFs (HTML/EXE renamed .pdf)', async () => {
    const storage = new CensusDocumentStorageService();
    const recordId = '11111111-1111-4111-8111-111111111111';

    await expect(
      storage.store(recordId, {
        originalname: 'fake.pdf',
        buffer: Buffer.from('<html><script>alert(1)</script></html>', 'utf-8'),
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      storage.store(recordId, {
        originalname: 'malware.pdf',
        buffer: Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]),
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      storage.store(recordId, {
        originalname: 'mismatch.pdf',
        buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('T13.4/T5.2/T15.3: AccessService.reactivateAssignment restores both role and post assignment', async () => {
    const tx = {
      userRoleAssignment: {
        update: jest.fn().mockResolvedValue({ id: 'ra-1', isActive: true }),
      },
      userPostAssignment: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'pa-1',
          status: AssignmentStatus.INACTIVE,
        }),
        update: jest.fn().mockResolvedValue({
          id: 'pa-1',
          status: AssignmentStatus.ACTIVE,
        }),
        create: jest.fn(),
      },
    };

    const prisma = {
      userRoleAssignment: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'ra-1',
          userId: 'user-1',
          roleId: 'role-1',
          postId: 'post-1',
          serviceId: null,
          isActive: false,
          role: {
            code: 'CONSULAR_AGENT',
            name: 'Agent Consulaire',
            scope: RoleScope.POST,
            isActive: true,
          },
          post: {
            id: 'post-1',
            status: DiplomaticPostStatus.ACTIVE,
          },
        }),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest.fn(async (cb: (client: typeof tx) => unknown) => cb(tx)),
    };

    const notifications = {
      emitToUser: jest.fn().mockResolvedValue(undefined),
    };

    const accessService = new AccessService(
      prisma as unknown as PrismaService,
      notifications as unknown as NotificationEventBusService,
    );

    const res = await accessService.reactivateAssignment('ra-1');

    expect(res).toEqual({ assignmentId: 'ra-1', isActive: true });
    expect(tx.userRoleAssignment.update).toHaveBeenCalledWith({
      where: { id: 'ra-1' },
      data: { isActive: true, expiresAt: null },
    });
    expect(tx.userPostAssignment.update).toHaveBeenCalledWith({
      where: { id: 'pa-1' },
      data: { status: AssignmentStatus.ACTIVE, endedAt: null },
    });
    expect(notifications.emitToUser).toHaveBeenCalledTimes(1);
  });
});
