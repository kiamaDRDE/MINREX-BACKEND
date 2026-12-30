import {
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { ConflictException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';

import type { PrismaService } from '../src/infrastructure/database/prisma.service.js';
import { DynamicTranslationService } from '../src/infrastructure/i18n/dynamic-translation.service.js';
import { NetworkService } from '../src/modules/network/network.service.js';
import { localizeNotification } from '../src/modules/notifications/notification-i18n.util.js';

describe('Phase 3 — i18n, Notifications & Coverage Uniqueness (e2e-lite)', () => {
  it('T3.3: DynamicTranslationService skips parasitic FR->FR translation for ambiguous French texts', async () => {
    const config = {
      get: jest.fn((key: string) => {
        if (key === 'DYNAMIC_TRANSLATION_ENABLED') return true;
        if (key === 'LIBRETRANSLATE_URL') return 'http://127.0.0.1:5050';
        return undefined;
      }),
    } as unknown as ConfigService;

    const service = new DynamicTranslationService(config);
    const out = await service.translateBatch(['TEST RECETTE', 'modifie'], {
      targetLang: 'fr',
      force: true,
    });

    expect(out).toEqual(['TEST RECETTE', 'modifie']);
  });

  it('T3.5: localizeNotification translates password updated/reset titles to English', () => {
    const res1 = localizeNotification(
      {
        title: 'Mot de passe modifié',
        content:
          'Le mot de passe de votre compte MINREX a été modifié avec succès.',
      },
      'en',
    );
    expect(res1.title).toBe('Password updated');
    expect(res1.content).toBe(
      'Your MINREX account password has been updated successfully.',
    );

    const res2 = localizeNotification(
      {
        title: 'Mot de passe réinitialisé',
        content:
          'Le mot de passe de votre compte MINREX a été réinitialisé avec succès.',
      },
      'en',
    );
    expect(res2.title).toBe('Password reset');
  });

  it('T13.3: NetworkService.createCoverage rejects overlapping active coverage from another post', async () => {
    const prisma = {
      diplomaticPost: {
        findUnique: jest.fn().mockResolvedValue({ id: 'post-2', status: 'ACTIVE' }),
      },
      country: {
        findUnique: jest.fn().mockResolvedValue({ id: 'country-fr', name: 'France', isActive: true }),
      },
      postCoverage: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'cov-1',
          postId: 'post-1',
          post: { name: 'Ambassade Paris' },
        }),
      },
    };

    const service = new NetworkService(prisma as unknown as PrismaService);

    await expect(
      service.createCoverage('post-2', {
        countryId: 'country-fr',
      }),
    ).rejects.toThrow(ConflictException);
  });
});
