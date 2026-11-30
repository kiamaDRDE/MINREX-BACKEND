import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { ConflictException, ForbiddenException } from '@nestjs/common';

import { AssociationStatus } from '../../generated/prisma/enums.js';
import type { PrismaService } from '../../infrastructure/database/prisma.service.js';
import type { AuthorizationService } from '../identity/authorization/authorization.service.js';
import type { NotificationEventBusService } from '../notifications/services/notification-event-bus.service.js';
import { AssociationsService } from './associations.service.js';
import {
  AssociationDocumentStorageService,
  type UploadedAssociationFile,
} from './documents/association-document-storage.service.js';

const ASSOC_ID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const USER_ID = '11111111-2222-4333-8444-555555555555';
const STRANGER_ID = '99999999-2222-4333-8444-555555555555';
const DOC_ID = 'dddddddd-1111-4222-8333-444444444444';
const PDF_FILE: UploadedAssociationFile = {
  originalname: 'statuts.pdf',
  mimetype: 'application/pdf',
  size: 29,
  buffer: Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n'),
};

describe('AssociationsService — binary document lifecycle', () => {
  const storage = new AssociationDocumentStorageService();
  const createdKeys: string[] = [];

  afterEach(async () => {
    for (const key of createdKeys.splice(0, createdKeys.length)) {
      await storage.remove(key);
    }
    jest.restoreAllMocks();
  });

  function createService(overrides?: {
    prisma?: Record<string, unknown>;
    hasAllPermissions?: boolean;
  }) {
    const prismaMock = {
      association: {
        findUnique: jest.fn(),
      },
      associationDocument: {
        create: jest.fn(),
        findFirst: jest.fn(),
        delete: jest.fn(),
      },
      ...overrides?.prisma,
    } as unknown as PrismaService;

    const notificationsMock = {} as unknown as NotificationEventBusService;
    const authorizationMock = {
      hasAllPermissions: jest
        .fn<() => Promise<boolean>>()
        .mockResolvedValue(overrides?.hasAllPermissions ?? false),
    } as unknown as AuthorizationService;

    return {
      service: new AssociationsService(
        prismaMock,
        notificationsMock,
        authorizationMock,
        storage,
      ),
      prismaMock: prismaMock as unknown as {
        association: { findUnique: jest.Mock<(...args: unknown[]) => Promise<unknown>> };
        associationDocument: {
          create: jest.Mock<(...args: unknown[]) => Promise<unknown>>;
          findFirst: jest.Mock<(...args: unknown[]) => Promise<unknown>>;
          delete: jest.Mock<(...args: unknown[]) => Promise<unknown>>;
        };
      },
    };
  }

  it('stores binary file on disk and records server-computed metadata', async () => {
    const { service, prismaMock } = createService();
    prismaMock.association.findUnique.mockResolvedValue({
      id: ASSOC_ID,
      creatorId: USER_ID,
      status: AssociationStatus.DRAFT,
      memberships: [],
    });
    prismaMock.associationDocument.create.mockImplementation(async (arg: unknown) => {
      const data = (arg as { data: Record<string, unknown> }).data;
      createdKeys.push(String(data.fileKey));
      return {
        id: data.id,
        associationId: data.associationId,
        type: data.type,
        title: data.title,
        fileUrl: data.fileUrl,
        fileSize: data.fileSize,
        mimeType: data.mimeType,
        createdAt: new Date(),
      };
    });

    const created = await service.uploadDocument(
      ASSOC_ID,
      USER_ID,
      { type: 'STATUTES', title: 'Statuts signés' },
      PDF_FILE,
    );

    expect(created.mimeType).toBe('application/pdf');
    expect(created.fileSize).toBe(PDF_FILE.buffer.length);
    expect(created.fileUrl).toMatch(
      new RegExp(`^/api/v1/associations/${ASSOC_ID}/documents/[0-9a-f-]+/file$`),
    );
    expect(createdKeys).toHaveLength(1);
    const storedBytes = await storage.read(createdKeys[0]!);
    expect(storedBytes.equals(PDF_FILE.buffer)).toBe(true);
  });

  it('removes the stored file if Prisma persistence fails (rollback)', async () => {
    const { service, prismaMock } = createService();
    const removeSpy = jest.spyOn(storage, 'remove');

    prismaMock.association.findUnique.mockResolvedValue({
      id: ASSOC_ID,
      creatorId: USER_ID,
      status: AssociationStatus.DRAFT,
      memberships: [],
    });
    prismaMock.associationDocument.create.mockRejectedValue(
      new Error('DB write error'),
    );

    await expect(
      service.uploadDocument(
        ASSOC_ID,
        USER_ID,
        { type: 'STATUTES', title: 'Statuts' },
        PDF_FILE,
      ),
    ).rejects.toThrow('DB write error');

    expect(removeSpy).toHaveBeenCalledTimes(1);
  });

  it('rejects uploads when association is already SUBMITTED', async () => {
    const { service, prismaMock } = createService();
    prismaMock.association.findUnique.mockResolvedValue({
      id: ASSOC_ID,
      creatorId: USER_ID,
      status: AssociationStatus.SUBMITTED,
      memberships: [],
    });

    await expect(
      service.uploadDocument(
        ASSOC_ID,
        USER_ID,
        { type: 'STATUTES', title: 'Statuts' },
        PDF_FILE,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('forbids document download to unrelated users while allowing staff/owner', async () => {
    const stored = await storage.store(ASSOC_ID, PDF_FILE);
    createdKeys.push(stored.storageKey);

    const { service: strangerSvc, prismaMock: strangerPrisma } = createService({
      hasAllPermissions: false,
    });
    strangerPrisma.association.findUnique.mockResolvedValue({
      id: ASSOC_ID,
      creatorId: USER_ID,
      diplomaticPostId: 'post-1',
      memberships: [],
    });

    await expect(
      strangerSvc.getDocumentFile(ASSOC_ID, DOC_ID, STRANGER_ID),
    ).rejects.toThrow(ForbiddenException);

    const { service: staffSvc, prismaMock: staffPrisma } = createService({
      hasAllPermissions: true,
    });
    staffPrisma.association.findUnique.mockResolvedValue({
      id: ASSOC_ID,
      creatorId: USER_ID,
      diplomaticPostId: 'post-1',
      memberships: [],
    });
    staffPrisma.associationDocument.findFirst.mockResolvedValue({
      id: DOC_ID,
      title: 'Statuts signés',
      type: 'STATUTES',
      fileKey: stored.storageKey,
      mimeType: 'application/pdf',
      fileSize: stored.fileSize,
    });

    const result = await staffSvc.getDocumentFile(ASSOC_ID, DOC_ID, STRANGER_ID);
    expect(result.buffer.equals(PDF_FILE.buffer)).toBe(true);
  });
});
