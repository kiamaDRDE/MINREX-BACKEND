import { createHash } from 'node:crypto';

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { BadRequestException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { JwtService } from '@nestjs/jwt';

import {
  UserStatus,
  VerificationTokenType,
} from '../../../generated/prisma/enums.js';
import type { RedisService } from '../../../infrastructure/cache/redis.service.js';
import type { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import type { MailService } from '../../../infrastructure/mail/mail.service.js';
import type { SmsService } from '../../../infrastructure/sms/sms.service.js';

import { AuthService } from './auth.service.js';
import type { ConsularIdentityService } from './consular-identity.service.js';

describe('AuthService — Forgot & Reset Password', () => {
  let service: AuthService;

  const userFindUniqueMock = jest.fn<(...args: unknown[]) => Promise<unknown>>();
  const userUpdateManyMock =
    jest.fn<(...args: unknown[]) => Promise<{ count: number }>>();
  const verificationTokenFindFirstMock =
    jest.fn<(...args: unknown[]) => Promise<unknown>>();
  const verificationTokenUpdateManyMock =
    jest.fn<(...args: unknown[]) => Promise<{ count: number }>>();
  const verificationTokenCreateMock =
    jest.fn<(...args: unknown[]) => Promise<unknown>>();
  const authSessionUpdateManyMock =
    jest.fn<(...args: unknown[]) => Promise<{ count: number }>>();
  const notificationCreateMock =
    jest.fn<(...args: unknown[]) => Promise<unknown>>();
  const transactionMock = jest.fn<(...args: unknown[]) => Promise<unknown>>();

  const prismaMock = {
    user: {
      findUnique: userFindUniqueMock,
      updateMany: userUpdateManyMock,
    },
    verificationToken: {
      findFirst: verificationTokenFindFirstMock,
      updateMany: verificationTokenUpdateManyMock,
      create: verificationTokenCreateMock,
    },
    authSession: {
      updateMany: authSessionUpdateManyMock,
    },
    notification: {
      create: notificationCreateMock,
    },
    $transaction: transactionMock,
  } as unknown as PrismaService;

  const enqueuePasswordResetEmailMock = jest.fn<
    (opts: {
      to: string;
      firstName?: string | null;
      token: string;
      expiresMinutes?: number;
    }) => void
  >();

  const mailMock = {
    enqueuePasswordResetEmail: enqueuePasswordResetEmailMock,
  } as unknown as MailService;

  const smsMock = {} as unknown as SmsService;
  const redisMock = {
    getClient: jest.fn(() => ({ status: 'ready' })),
  } as unknown as RedisService;
  const consularMock = {} as unknown as ConsularIdentityService;
  const jwtMock = {} as unknown as JwtService;
  const configMock = {
    get: jest.fn(),
    getOrThrow: jest.fn(),
  } as unknown as ConfigService;

  const activeUser = {
    id: 'b0000000-0000-4000-8000-000000000001',
    email: 'nadine.mbarga@example.com',
    status: UserStatus.ACTIVE,
    emailVerifiedAt: new Date('2026-01-10T10:00:00Z'),
    profile: {
      firstName: 'Nadine',
      preferredLanguage: 'fr',
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();

    transactionMock.mockImplementation(async (arg: unknown) => {
      if (typeof arg === 'function') {
        const callback = arg as (tx: unknown) => Promise<unknown>;
        return callback(prismaMock);
      }
      if (Array.isArray(arg)) {
        return Promise.all(arg);
      }
      return undefined;
    });

    verificationTokenUpdateManyMock.mockResolvedValue({ count: 1 });
    verificationTokenCreateMock.mockResolvedValue({ id: 'tok-1' });
    userUpdateManyMock.mockResolvedValue({ count: 1 });
    authSessionUpdateManyMock.mockResolvedValue({ count: 2 });
    notificationCreateMock.mockResolvedValue({ id: 'notif-1' });

    service = new AuthService(
      prismaMock,
      mailMock,
      smsMock,
      redisMock,
      consularMock,
      jwtMock,
      configMock,
    );
  });

  it('enqueues a hashed PASSWORD_RESET token for an active verified user', async () => {
    userFindUniqueMock.mockResolvedValue(activeUser);

    const result = await service.forgotPassword({
      email: '  Nadine.Mbarga@Example.com ',
    });

    expect(result.sent).toBe(true);
    expect(result.expiresInMinutes).toBe(30);
    expect(enqueuePasswordResetEmailMock).toHaveBeenCalledTimes(1);

    const mailCall = enqueuePasswordResetEmailMock.mock.calls[0]?.[0];
    expect(mailCall?.to).toBe(activeUser.email);
    expect(mailCall?.firstName).toBe('Nadine');
    expect(mailCall?.token).toMatch(/^[a-f0-9]{64}$/);

    const expectedHash = createHash('sha256')
      .update(mailCall?.token ?? '')
      .digest('hex');

    expect(verificationTokenCreateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: activeUser.id,
          type: VerificationTokenType.PASSWORD_RESET,
          tokenHash: expectedHash,
        }),
      }),
    );
  });

  it('returns the same generic response without sending mail for unknown or inactive accounts', async () => {
    userFindUniqueMock.mockResolvedValue(null);

    const resUnknown = await service.forgotPassword({
      email: 'inconnu@example.com',
    });
    expect(resUnknown.sent).toBe(true);
    expect(enqueuePasswordResetEmailMock).not.toHaveBeenCalled();

    userFindUniqueMock.mockResolvedValue({
      ...activeUser,
      status: UserStatus.SUSPENDED,
    });

    const resSuspended = await service.forgotPassword({
      email: activeUser.email,
    });
    expect(resSuspended.sent).toBe(true);
    expect(enqueuePasswordResetEmailMock).not.toHaveBeenCalled();
  });

  it('resets password with Argon2id, consumes token, revokes active sessions and notifies user', async () => {
    const rawToken = 'a'.repeat(64);
    verificationTokenFindFirstMock.mockResolvedValue({
      id: 'tok-reset-1',
      userId: activeUser.id,
      user: activeUser,
    });

    const result = await service.resetPassword({
      token: rawToken,
      newPassword: 'NewStrongPassword2026',
    });

    expect(result.reset).toBe(true);
    expect(userUpdateManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: activeUser.id,
          status: UserStatus.ACTIVE,
        }),
        data: expect.objectContaining({
          passwordHash: expect.stringMatching(/^\$argon2id\$/),
        }),
      }),
    );
    expect(authSessionUpdateManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: activeUser.id,
          revokedAt: null,
        },
      }),
    );
    expect(notificationCreateMock).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid or expired reset tokens', async () => {
    verificationTokenFindFirstMock.mockResolvedValue(null);

    await expect(
      service.resetPassword({
        token: 'b'.repeat(64),
        newPassword: 'NewStrongPassword2026',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(userUpdateManyMock).not.toHaveBeenCalled();
  });

  it('rejects concurrently consumed reset tokens', async () => {
    verificationTokenFindFirstMock.mockResolvedValue({
      id: 'tok-reset-2',
      userId: activeUser.id,
      user: activeUser,
    });
    verificationTokenUpdateManyMock.mockResolvedValueOnce({ count: 0 });

    await expect(
      service.resetPassword({
        token: 'c'.repeat(64),
        newPassword: 'NewStrongPassword2026',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(userUpdateManyMock).not.toHaveBeenCalled();
    expect(authSessionUpdateManyMock).not.toHaveBeenCalled();
  });
});
