import { describe, expect, it, jest } from '@jest/globals';

import type { PrismaService } from '../../infrastructure/database/prisma.service.js';
import type { DynamicTranslationService } from '../../infrastructure/i18n/dynamic-translation.service.js';
import { i18nRequestStorage } from '../../infrastructure/i18n/i18n-context.js';
import type { MailService } from '../../infrastructure/mail/mail.service.js';
import { NotificationService } from './notification.service.js';
import {
  translateNotificationContentToEn,
  translateNotificationTitleToEn,
} from './notification-i18n.util.js';

describe('notification-i18n.util', () => {
  it('translates standard system notification titles and messages to English regardless of curly/straight apostrophes', () => {
    expect(translateNotificationTitleToEn('Demande d’assistance soumise')).toEqual({
      text: 'Assistance request submitted',
      matched: true,
    });
    expect(translateNotificationTitleToEn("Demande d'homologation soumise")).toEqual({
      text: 'Association approval request submitted',
      matched: true,
    });
    expect(
      translateNotificationContentToEn(
        'Votre dossier de recensement a été soumis au poste consulaire.',
      ),
    ).toEqual({
      text: 'Your census registration has been submitted to the consular post.',
      matched: true,
    });
  });

  it('translates parameterized system messages while preserving dynamic values', () => {
    expect(
      translateNotificationTitleToEn('Escalade critique : AST-2026-0042'),
    ).toEqual({
      text: 'Critical escalation: AST-2026-0042',
      matched: true,
    });

    expect(
      translateNotificationContentToEn(
        'Votre inscription consulaire a été validée avec succès. Identifiant consulaire : CMR-PAR-00012.',
      ),
    ).toEqual({
      text: 'Your consular registration has been successfully approved. Consular ID: CMR-PAR-00012.',
      matched: true,
    });

    expect(
      translateNotificationContentToEn(
        'Votre demande d’homologation pour "Diaspora Tech Berlin" a été soumise.',
      ),
    ).toEqual({
      text: 'Your approval request for "Diaspora Tech Berlin" has been submitted.',
      matched: true,
    });
  });

  it('marks unknown custom free-text notifications as unmatched so dynamic translation can handle them', () => {
    expect(
      translateNotificationContentToEn('Message personnalisé rédigé par un agent.'),
    ).toEqual({
      text: 'Message personnalisé rédigé par un agent.',
      matched: false,
    });
  });

  it('localizes notifications in NotificationService.getMyNotifications even without LibreTranslate and delegates custom texts to dynamicTranslation', async () => {
    const prismaMock = {
      notification: {
        count: jest
          .fn<() => Promise<number>>()
          .mockResolvedValueOnce(2)
          .mockResolvedValueOnce(1),
        findMany: jest.fn<() => Promise<unknown[]>>().mockResolvedValue([
          {
            id: 'notif-1',
            title: 'Recensement validé',
            content:
              'Votre inscription consulaire a été validée avec succès. Identifiant consulaire : CMR-PAR-00012.',
          },
          {
            id: 'notif-2',
            title: 'Progression de votre dossier d’assistance',
            content: 'Rendez-vous consulaire fixé à lundi 10h.',
          },
        ]),
      },
    } as unknown as PrismaService;

    const translateBatchMock = jest
      .fn<() => Promise<string[]>>()
      .mockResolvedValue(['Consular appointment scheduled for Monday 10 AM.']);
    const dynamicTranslationMock = {
      translateBatch: translateBatchMock,
    } as unknown as DynamicTranslationService;

    const service = new NotificationService(
      prismaMock,
      {} as MailService,
      dynamicTranslationMock,
    );

    const res = await i18nRequestStorage.run(
      { locale: 'en', skipTranslation: false },
      () => service.getMyNotifications('user-1', { page: 1, limit: 15 }),
    );

    expect(res.items[0]).toMatchObject({
      title: 'Consular registration approved',
      content:
        'Your consular registration has been successfully approved. Consular ID: CMR-PAR-00012.',
    });
    expect(res.items[1]).toMatchObject({
      title: 'Update on your assistance case',
      content: 'Consular appointment scheduled for Monday 10 AM.',
    });
    expect(translateBatchMock).toHaveBeenCalledTimes(1);
    expect(translateBatchMock).toHaveBeenCalledWith(
      ['Rendez-vous consulaire fixé à lundi 10h.'],
      { targetLang: 'en', scope: 'SHARED' },
    );
  });
});
