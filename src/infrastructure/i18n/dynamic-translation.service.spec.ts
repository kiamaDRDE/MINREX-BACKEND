import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { ConfigService } from '@nestjs/config';

import type { RedisService } from '../cache/redis.service.js';
import type { PrismaService } from '../database/prisma.service.js';
import { DynamicTranslationService } from './dynamic-translation.service.js';
import { i18nRequestStorage } from './i18n-context.js';

describe('DynamicTranslationService (L1 Redis + L2 PostgreSQL + LibreTranslate)', () => {
  const redisStore = new Map<string, string>();
  const mgetMock = jest.fn(async (...keys: string[]) =>
    keys.map((k) => redisStore.get(k) ?? null),
  );
  const setMock = jest.fn(async (key: string, val: string) => {
    redisStore.set(key, val);
    return 'OK';
  });

  const redisClientMock = {
    status: 'ready',
    mget: mgetMock,
    set: setMock,
  };

  const redisMock = {
    getClient: jest.fn(() => redisClientMock),
  } as unknown as RedisService;

  const findManyMock = jest.fn<(...args: unknown[]) => Promise<unknown[]>>();
  const updateManyMock = jest.fn<(...args: unknown[]) => Promise<{ count: number }>>();
  const upsertMock = jest.fn<(...args: unknown[]) => Promise<unknown>>();

  const prismaMock = {
    translationCache: {
      findMany: findManyMock,
      updateMany: updateManyMock,
      upsert: upsertMock,
    },
  } as unknown as PrismaService;

  const envMap: Record<string, unknown> = {
    DYNAMIC_TRANSLATION_ENABLED: true,
    LIBRETRANSLATE_URL: 'http://127.0.0.1:5050',
    LIBRETRANSLATE_TIMEOUT_MS: 2000,
    TRANSLATION_REDIS_TTL_SECONDS: 2592000,
    TRANSLATION_EPHEMERAL_TTL_SECONDS: 604800,
    TRANSLATION_MAX_CONCURRENCY: 4,
    TRANSLATION_MAX_SYNC_MISSES: 20,
  };

  const configMock = {
    get: jest.fn((key: string) => envMap[key]),
  } as unknown as ConfigService;

  const originalFetch = globalThis.fetch;
  let fetchMock: jest.Mock<typeof fetch>;
  let service: DynamicTranslationService;

  beforeEach(() => {
    jest.clearAllMocks();
    redisStore.clear();
    envMap.DYNAMIC_TRANSLATION_ENABLED = true;
    findManyMock.mockResolvedValue([]);
    updateManyMock.mockResolvedValue({ count: 1 });
    upsertMock.mockResolvedValue({ id: 'tr-1' });

    fetchMock = jest.fn<typeof fetch>();
    globalThis.fetch = fetchMock;

    service = new DynamicTranslationService(configMock, redisMock, prismaMock);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('returns cached text directly from L1 Redis without touching PostgreSQL or LibreTranslate', async () => {
    const source = 'Programme de mobilisation de la diaspora';
    const hash = service.hashSourceText(source);
    redisStore.set(`minrex:tr:v1:en:${hash}`, 'Diaspora mobilization program');

    const result = await service.translateText(source, { targetLang: 'en' });

    expect(result).toBe('Diaspora mobilization program');
    expect(findManyMock).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('falls back to L2 PostgreSQL on L1 miss and backfills Redis for SHARED scope', async () => {
    const source = 'Assistance consulaire en cas de détresse';
    const hash = service.hashSourceText(source);
    findManyMock.mockResolvedValueOnce([
      {
        id: 'row-1',
        sourceHash: hash,
        translatedText: 'Consular assistance in case of distress',
      },
    ]);

    const result = await service.translateText(source, {
      targetLang: 'en',
      scope: 'SHARED',
    });

    expect(result).toBe('Consular assistance in case of distress');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(setMock).toHaveBeenCalledWith(
      `minrex:tr:v1:en:${hash}`,
      'Consular assistance in case of distress',
      'EX',
      2592000,
    );
  });

  it('calls LibreTranslate once for deduplicated batch misses and writes L2 only for SHARED scope', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ translatedText: 'Software Engineer' }),
    } as Response);

    const outShared = await service.translateBatch(
      ['Ingénieur informatique', 'Ingénieur informatique'],
      { targetLang: 'en', scope: 'SHARED' },
    );

    expect(outShared).toEqual(['Software Engineer', 'Software Engineer']);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(upsertMock).toHaveBeenCalledTimes(1);

    jest.clearAllMocks();
    redisStore.clear();
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ translatedText: 'I lost my passport yesterday' }),
    } as Response);

    const outEphemeral = await service.translateText(
      "J'ai perdu mon passeport hier à la gare",
      { targetLang: 'en', scope: 'EPHEMERAL' },
    );

    expect(outEphemeral).toBe('I lost my passport yesterday');
    expect(findManyMock).not.toHaveBeenCalled();
    expect(upsertMock).not.toHaveBeenCalled();
    expect(setMock).toHaveBeenCalledWith(
      expect.stringContaining('minrex:tr:v1:en:'),
      'I lost my passport yesterday',
      'EX',
      604800,
    );
  });

  it('bypasses translation when X-Skip-Translation context is active (protects edit forms)', async () => {
    const original = 'Déclaration consulaire officielle';
    const result = await i18nRequestStorage.run(
      { locale: 'en', skipTranslation: true },
      () => service.translateText(original, { targetLang: 'en' }),
    );

    expect(result).toBe(original);
    expect(mgetMock).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('skips non-translatable codes/URLs and texts already in the target language', async () => {
    const out = await service.translateBatch(
      [
        'CNS-2026-000412',
        'https://minrex.cm/portal',
        'Consular support for the Cameroonian diaspora community',
      ],
      { targetLang: 'en' },
    );

    expect(out).toEqual([
      'CNS-2026-000412',
      'https://minrex.cm/portal',
      'Consular support for the Cameroonian diaspora community',
    ]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('opens circuit breaker after consecutive failures and gracefully returns original text', async () => {
    fetchMock.mockRejectedValue(new Error('ECONNREFUSED'));

    for (let i = 0; i < 3; i++) {
      const text = `Texte de test consulaire numéro ${i}`;
      const res = await service.translateText(text, { targetLang: 'en' });
      expect(res).toBe(text);
    }

    expect(service.getStatus().circuitOpen).toBe(true);
    fetchMock.mockClear();

    const fallback = await service.translateText('Autre texte après coupure', {
      targetLang: 'en',
    });
    expect(fallback).toBe('Autre texte après coupure');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('translates string and string[] fields across entity arrays in a single batch', async () => {
    fetchMock.mockImplementation(async (_url, init) => {
      const rawBody = typeof init?.body === 'string' ? init.body : '{}';
      const body = JSON.parse(rawBody) as { q: string };
      return {
        ok: true,
        json: async () => ({ translatedText: `EN:${body.q}` }),
      } as Response;
    });

    const records = [
      {
        id: '1',
        code: 'AMB-PARIS',
        profession: 'Médecin spécialiste',
        skills: ['Chirurgie cardiaque', 'Recherche clinique'],
      },
    ];

    const localized = await service.translateObjects(
      records,
      ['profession', 'skills'],
      { targetLang: 'en', scope: 'SHARED' },
    );

    expect(localized[0]?.code).toBe('AMB-PARIS');
    expect(localized[0]?.profession).toBe('EN:Médecin spécialiste');
    expect(localized[0]?.skills).toEqual([
      'EN:Chirurgie cardiaque',
      'EN:Recherche clinique',
    ]);
    // Original object untouched
    expect(records[0]?.profession).toBe('Médecin spécialiste');
  });
});
