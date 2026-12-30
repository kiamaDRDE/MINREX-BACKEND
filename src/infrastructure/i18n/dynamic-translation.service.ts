import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';

import { RedisService } from '../cache/redis.service.js';
import { PrismaService } from '../database/prisma.service.js';
import {
  getRequestLocale,
  shouldSkipDynamicTranslation,
} from './i18n-context.js';
import {
  DEFAULT_LOCALE,
  getEnabledLocaleCodes,
  normalizeLocale,
} from './supported-locales.js';

export type TranslationCacheScope = 'SHARED' | 'EPHEMERAL';

export interface DynamicTranslateOptions {
  targetLang?: string | null;
  sourceLang?: string | null;
  scope?: TranslationCacheScope;
  /** Ignore X-Skip-Translation / raw request context (used by explicit on-demand translate or warmup). */
  force?: boolean;
}

export interface DynamicTranslationStatus {
  enabled: boolean;
  provider: 'libretranslate';
  circuitOpen: boolean;
  consecutiveFailures: number;
}

const CODE_OR_IDENTIFIER_REGEX = /^[A-Z0-9_./:#+-]{2,60}$/;
const URL_OR_EMAIL_REGEX =
  /^(?:https?:\/\/\S+|www\.\S+|[^\s@]+@[^\s@]+\.[^\s@]+)$/i;
const NUMERIC_OR_PUNCT_REGEX = /^[\d\s.,;:!?()[\]{}<>/\\\-+%$€£#*'"]+$/;
const FRENCH_DIACRITIC_REGEX = /[éèêëàâäçîïôöùûüœæÉÈÊËÀÂÄÇÎÏÔÖÙÛÜŒÆ]/;

const FRENCH_SIGNAL_WORDS = new Set([
  'le',
  'la',
  'les',
  'des',
  'une',
  'pour',
  'avec',
  'dans',
  'sur',
  'par',
  'votre',
  'notre',
  'vous',
  'nous',
  'est',
  'sont',
  'être',
  'avoir',
  'consulaire',
  'ambassade',
  'ministère',
  'cameroun',
  'camerounais',
  'camerounaise',
  'dossier',
  'demande',
  'recensement',
  'assistance',
  'association',
  'poste',
  'veuillez',
]);

const ENGLISH_SIGNAL_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'that',
  'this',
  'your',
  'our',
  'have',
  'has',
  'will',
  'are',
  'was',
  'were',
  'been',
  'embassy',
  'consulate',
  'consular',
  'ministry',
  'cameroon',
  'cameroonian',
  'request',
  'application',
  'census',
  'please',
  'support',
  'diaspora',
]);

const CIRCUIT_FAILURE_THRESHOLD = 3;
const CIRCUIT_OPEN_MS = 60_000;
const MAX_TRANSLATABLE_TEXT_LENGTH = 8_000;

@Injectable()
export class DynamicTranslationService {
  private readonly logger = new Logger(DynamicTranslationService.name);
  private readonly enabled: boolean;
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly timeoutMs: number;
  private readonly sharedRedisTtlSeconds: number;
  private readonly ephemeralRedisTtlSeconds: number;
  private readonly maxConcurrency: number;
  private readonly maxSyncMisses: number;

  private consecutiveFailures = 0;
  private circuitOpenUntil = 0;
  private readonly inFlightWarmups = new Set<string>();

  constructor(
    @Optional() private readonly configService?: ConfigService,
    @Optional() private readonly redisService?: RedisService,
    @Optional() private readonly prisma?: PrismaService,
  ) {
    const flagEnabled =
      this.configService?.get<boolean>('DYNAMIC_TRANSLATION_ENABLED') ?? false;
    const rawUrl =
      this.configService?.get<string>('LIBRETRANSLATE_URL')?.trim() ?? '';

    this.baseUrl = rawUrl.replace(/\/+$/, '');
    this.enabled = Boolean(flagEnabled && this.baseUrl);
    this.apiKey =
      this.configService?.get<string>('LIBRETRANSLATE_API_KEY')?.trim() ||
      undefined;
    this.timeoutMs =
      this.configService?.get<number>('LIBRETRANSLATE_TIMEOUT_MS') ?? 2500;
    this.sharedRedisTtlSeconds =
      this.configService?.get<number>('TRANSLATION_REDIS_TTL_SECONDS') ??
      2_592_000;
    this.ephemeralRedisTtlSeconds =
      this.configService?.get<number>('TRANSLATION_EPHEMERAL_TTL_SECONDS') ??
      604_800;
    this.maxConcurrency =
      this.configService?.get<number>('TRANSLATION_MAX_CONCURRENCY') ?? 4;
    this.maxSyncMisses =
      this.configService?.get<number>('TRANSLATION_MAX_SYNC_MISSES') ?? 20;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  getStatus(): DynamicTranslationStatus {
    return {
      enabled: this.enabled,
      provider: 'libretranslate',
      circuitOpen: Date.now() < this.circuitOpenUntil,
      consecutiveFailures: this.consecutiveFailures,
    };
  }

  /**
   * Computes a deterministic SHA-256 hash over normalized text for L1/L2 deduplication.
   */
  hashSourceText(text: string): string {
    return createHash('sha256').update(text.trim()).digest('hex');
  }

  /**
   * Zero-cost heuristic to detect whether a text is clearly already French or English.
   * Returns null when uncertain so LibreTranslate can auto-detect.
   */
  detectLikelyLocale(text: string): 'fr' | 'en' | null {
    const cleaned = text.trim();
    if (cleaned.length < 3) return null;

    if (FRENCH_DIACRITIC_REGEX.test(cleaned)) {
      return 'fr';
    }

    const words = cleaned
      .toLowerCase()
      .split(/[^a-zàâäçéèêëîïôöùûüœæ]+/)
      .filter((w) => w.length >= 2);

    if (words.length === 0) return null;

    let frScore = 0;
    let enScore = 0;

    for (const word of words) {
      if (FRENCH_SIGNAL_WORDS.has(word)) frScore += 1;
      if (ENGLISH_SIGNAL_WORDS.has(word)) enScore += 1;
    }

    if (frScore >= 2 && frScore >= enScore * 2) return 'fr';
    if (enScore >= 2 && enScore >= frScore * 2) return 'en';
    return null;
  }

  isTranslatableText(value: unknown): value is string {
    if (typeof value !== 'string') return false;
    const trimmed = value.trim();
    if (trimmed.length < 3 || trimmed.length > MAX_TRANSLATABLE_TEXT_LENGTH) {
      return false;
    }
    if (URL_OR_EMAIL_REGEX.test(trimmed)) return false;
    if (NUMERIC_OR_PUNCT_REGEX.test(trimmed)) return false;
    if (CODE_OR_IDENTIFIER_REGEX.test(trimmed) && !trimmed.includes(' ')) {
      return false;
    }
    return true;
  }

  async translateText(
    text: string,
    options?: DynamicTranslateOptions,
  ): Promise<string> {
    if (!this.isTranslatableText(text)) {
      return text;
    }
    const [translated] = await this.translateBatch([text], options);
    return translated ?? text;
  }

  /**
   * Translates an ordered list of texts in a single deduplicated pass:
   * 1. Zero-cost skip (disabled, edit-mode X-Skip-Translation, non-translatable, already in targetLang)
   * 2. Single Redis MGET (L1)
   * 3. Single PostgreSQL findMany for SHARED scope (L2)
   * 4. Bounded concurrent LibreTranslate calls for remaining misses (overflow warms asynchronously)
   */
  async translateBatch(
    texts: ReadonlyArray<string>,
    options?: DynamicTranslateOptions,
  ): Promise<string[]> {
    if (texts.length === 0) {
      return [];
    }

    if (!this.enabled) {
      return [...texts];
    }

    if (!options?.force && shouldSkipDynamicTranslation()) {
      return [...texts];
    }

    const targetLang = normalizeLocale(options?.targetLang) ?? getRequestLocale();
    const explicitSource =
      options?.sourceLang && options.sourceLang !== 'auto'
        ? normalizeLocale(options.sourceLang)
        : null;
    const scope: TranslationCacheScope = options?.scope ?? 'SHARED';

    if (explicitSource && explicitSource === targetLang) {
      return [...texts];
    }

    const results = [...texts];
    const hashToIndices = new Map<string, number[]>();
    const hashToText = new Map<string, string>();
    const hashToSourceHint = new Map<string, string>();

    for (let idx = 0; idx < texts.length; idx++) {
      const raw = texts[idx];
      if (!this.isTranslatableText(raw)) {
        continue;
      }

      const trimmed = raw.trim();
      const detected = explicitSource ?? this.detectLikelyLocale(trimmed);
      if (detected && detected === targetLang) {
        continue;
      }
      // Prevent parasitic FR->FR translation when source language is ambiguous (e.g. "TEST RECETTE", "modifie")
      if (!explicitSource && targetLang === 'fr' && detected !== 'en') {
        continue;
      }

      const hash = this.hashSourceText(trimmed);
      const list = hashToIndices.get(hash);
      if (list) {
        list.push(idx);
      } else {
        hashToIndices.set(hash, [idx]);
        hashToText.set(hash, trimmed);
        hashToSourceHint.set(hash, detected ?? 'auto');
      }
    }

    const uniqueHashes = Array.from(hashToText.keys());
    if (uniqueHashes.length === 0) {
      return results;
    }

    const resolvedMap = new Map<string, string>();

    // ── L1: Redis MGET (single round-trip) ──
    const redisMissingHashes = await this.readFromRedisL1(
      targetLang,
      uniqueHashes,
      resolvedMap,
    );

    // ── L2: PostgreSQL TranslationCache (SHARED scope only -> zero bloat for 1-to-1 private data) ──
    let providerMissingHashes = redisMissingHashes;
    if (scope === 'SHARED' && redisMissingHashes.length > 0) {
      providerMissingHashes = await this.readFromPostgresL2(
        targetLang,
        redisMissingHashes,
        resolvedMap,
      );
    }

    // ── Provider: LibreTranslate with strict concurrency, sync budget & circuit-breaker ──
    if (providerMissingHashes.length > 0 && !this.isCircuitOpen()) {
      const syncHashes = providerMissingHashes.slice(0, this.maxSyncMisses);
      const overflowHashes = providerMissingHashes.slice(this.maxSyncMisses);

      await this.translateHashesViaProvider(
        syncHashes,
        hashToText,
        hashToSourceHint,
        targetLang,
        scope,
        resolvedMap,
      );

      if (overflowHashes.length > 0) {
        this.enqueueAsyncHashWarmup(
          overflowHashes,
          hashToText,
          hashToSourceHint,
          targetLang,
          scope,
        );
      }
    }

    for (const [hash, indices] of hashToIndices.entries()) {
      const translated = resolvedMap.get(hash);
      if (!translated) continue;
      for (const idx of indices) {
        results[idx] = translated;
      }
    }

    return results;
  }

  /**
   * Translates selected string or string[] fields across an array of objects
   * in a single deduplicated batch without mutating the original objects.
   */
  async translateObjects<T extends object>(
    items: ReadonlyArray<T>,
    fields: ReadonlyArray<keyof T>,
    options?: DynamicTranslateOptions,
  ): Promise<T[]> {
    if (items.length === 0 || fields.length === 0 || !this.enabled) {
      return [...items];
    }

    if (!options?.force && shouldSkipDynamicTranslation()) {
      return [...items];
    }

    const slots: Array<{
      itemIdx: number;
      field: keyof T;
      arrayIdx?: number;
      text: string;
    }> = [];

    for (let itemIdx = 0; itemIdx < items.length; itemIdx++) {
      const item = items[itemIdx];
      if (!item) continue;
      for (const field of fields) {
        const val = item[field];
        if (typeof val === 'string' && this.isTranslatableText(val)) {
          slots.push({ itemIdx, field, text: val });
        } else if (Array.isArray(val)) {
          for (let arrayIdx = 0; arrayIdx < val.length; arrayIdx++) {
            const elem: unknown = val[arrayIdx];
            if (typeof elem === 'string' && this.isTranslatableText(elem)) {
              slots.push({ itemIdx, field, arrayIdx, text: elem });
            }
          }
        }
      }
    }

    if (slots.length === 0) {
      return [...items];
    }

    const translatedTexts = await this.translateBatch(
      slots.map((s) => s.text),
      options,
    );

    const cloned: Array<Record<string, unknown>> = items.map((item) => ({
      ...(item as Record<string, unknown>),
    }));

    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      const nextText = translatedTexts[i];
      if (!slot || nextText === undefined || nextText === slot.text) continue;

      const targetObj = cloned[slot.itemIdx];
      if (!targetObj) continue;

      const key = String(slot.field);
      if (slot.arrayIdx !== undefined) {
        const currentArr = targetObj[key];
        if (Array.isArray(currentArr)) {
          const copy = [...(currentArr as unknown[])];
          copy[slot.arrayIdx] = nextText;
          targetObj[key] = copy;
        }
      } else {
        targetObj[key] = nextText;
      }
    }

    return cloned as T[];
  }

  /**
   * Non-blocking background pre-translation (ideal when publishing articles,
   * approving associations, saving protocols or custom roles).
   */
  warmupTexts(
    texts: ReadonlyArray<string | null | undefined>,
    targetLocales?: ReadonlyArray<string>,
    scope: TranslationCacheScope = 'SHARED',
  ): void {
    if (!this.enabled || this.isCircuitOpen()) {
      return;
    }

    const validTexts = texts.filter((v): v is string =>
      this.isTranslatableText(v),
    );
    if (validTexts.length === 0) {
      return;
    }

    const targets = (
      targetLocales && targetLocales.length > 0
        ? targetLocales
        : getEnabledLocaleCodes().filter((code) => code !== DEFAULT_LOCALE)
    )
      .map((code) => normalizeLocale(code))
      .filter((code): code is string => Boolean(code));

    for (const targetLang of targets) {
      const batchKey = `${targetLang}:${this.hashSourceText(validTexts.join('|'))}`;
      if (this.inFlightWarmups.has(batchKey)) {
        continue;
      }
      this.inFlightWarmups.add(batchKey);
      void this.translateBatch(validTexts, {
        targetLang,
        scope,
        force: true,
      })
        .catch((err: unknown) => {
          this.logger.debug(
            `Background translation warmup skipped (${targetLang}): ${
              err instanceof Error ? err.message : String(err)
            }`,
          );
        })
        .finally(() => {
          this.inFlightWarmups.delete(batchKey);
        });
    }
  }

  private buildRedisKey(targetLang: string, hash: string): string {
    return `minrex:tr:v1:${targetLang}:${hash}`;
  }

  private isCircuitOpen(): boolean {
    return Date.now() < this.circuitOpenUntil;
  }

  private recordProviderSuccess(): void {
    this.consecutiveFailures = 0;
    this.circuitOpenUntil = 0;
  }

  private recordProviderFailure(reason: string): void {
    this.consecutiveFailures += 1;
    if (this.consecutiveFailures >= CIRCUIT_FAILURE_THRESHOLD) {
      this.circuitOpenUntil = Date.now() + CIRCUIT_OPEN_MS;
      this.logger.warn(
        `LibreTranslate circuit breaker opened for ${CIRCUIT_OPEN_MS / 1000}s after ${this.consecutiveFailures} failures (${reason}). Falling back to source text.`,
      );
    }
  }

  private async readFromRedisL1(
    targetLang: string,
    hashes: string[],
    resolvedMap: Map<string, string>,
  ): Promise<string[]> {
    const client = this.redisService?.getClient();
    if (!client || client.status !== 'ready') {
      return hashes;
    }

    try {
      const keys = hashes.map((h) => this.buildRedisKey(targetLang, h));
      const values = await client.mget(...keys);
      const missing: string[] = [];

      for (let i = 0; i < hashes.length; i++) {
        const hash = hashes[i];
        const cached = values[i];
        if (!hash) continue;
        if (typeof cached === 'string' && cached.length > 0) {
          resolvedMap.set(hash, cached);
        } else {
          missing.push(hash);
        }
      }
      return missing;
    } catch {
      return hashes;
    }
  }

  private async readFromPostgresL2(
    targetLang: string,
    hashes: string[],
    resolvedMap: Map<string, string>,
  ): Promise<string[]> {
    if (!this.prisma?.translationCache) {
      return hashes;
    }

    try {
      const rows = await this.prisma.translationCache.findMany({
        where: {
          targetLang,
          sourceHash: { in: hashes },
        },
        select: {
          id: true,
          sourceHash: true,
          translatedText: true,
        },
      });

      if (rows.length === 0) {
        return hashes;
      }

      const hitIds: string[] = [];
      const toCacheInRedis: Array<{ hash: string; text: string }> = [];

      for (const row of rows) {
        if (!resolvedMap.has(row.sourceHash) && row.translatedText) {
          resolvedMap.set(row.sourceHash, row.translatedText);
          hitIds.push(row.id);
          toCacheInRedis.push({
            hash: row.sourceHash,
            text: row.translatedText,
          });
        }
      }

      // Backfill Redis L1 & update hit counts without blocking the HTTP response
      if (toCacheInRedis.length > 0) {
        void this.writeToRedisL1(
          targetLang,
          toCacheInRedis,
          this.sharedRedisTtlSeconds,
        );
      }
      if (hitIds.length > 0) {
        void this.prisma.translationCache
          .updateMany({
            where: { id: { in: hitIds } },
            data: { hitCount: { increment: 1 } },
          })
          .catch(() => undefined);
      }

      return hashes.filter((h) => !resolvedMap.has(h));
    } catch (err) {
      this.logger.debug(
        `L2 translation_cache lookup skipped: ${err instanceof Error ? err.message : String(err)}`,
      );
      return hashes;
    }
  }

  private async writeToRedisL1(
    targetLang: string,
    entries: Array<{ hash: string; text: string }>,
    ttlSeconds: number,
  ): Promise<void> {
    const client = this.redisService?.getClient();
    if (!client || client.status !== 'ready' || entries.length === 0) {
      return;
    }

    try {
      await Promise.all(
        entries.map((entry) =>
          client.set(
            this.buildRedisKey(targetLang, entry.hash),
            entry.text,
            'EX',
            ttlSeconds,
          ),
        ),
      );
    } catch {
      // Non-critical cache write failure
    }
  }

  private async writeToPostgresL2(
    entries: Array<{
      sourceHash: string;
      sourceLang: string;
      targetLang: string;
      sourceText: string;
      translatedText: string;
    }>,
  ): Promise<void> {
    if (!this.prisma?.translationCache || entries.length === 0) {
      return;
    }

    try {
      await Promise.all(
        entries.map((entry) =>
          this.prisma!.translationCache.upsert({
            where: {
              sourceHash_sourceLang_targetLang: {
                sourceHash: entry.sourceHash,
                sourceLang: entry.sourceLang,
                targetLang: entry.targetLang,
              },
            },
            update: {
              translatedText: entry.translatedText,
              hitCount: { increment: 1 },
            },
            create: {
              sourceHash: entry.sourceHash,
              sourceLang: entry.sourceLang,
              targetLang: entry.targetLang,
              sourceText: entry.sourceText,
              translatedText: entry.translatedText,
              provider: 'libretranslate',
              hitCount: 1,
            },
          }),
        ),
      );
    } catch (err) {
      this.logger.debug(
        `L2 translation_cache write skipped: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  private async translateHashesViaProvider(
    hashes: string[],
    hashToText: Map<string, string>,
    hashToSourceHint: Map<string, string>,
    targetLang: string,
    scope: TranslationCacheScope,
    resolvedMap: Map<string, string>,
  ): Promise<void> {
    if (hashes.length === 0) return;

    const redisBatch: Array<{ hash: string; text: string }> = [];
    const pgBatch: Array<{
      sourceHash: string;
      sourceLang: string;
      targetLang: string;
      sourceText: string;
      translatedText: string;
    }> = [];

    let cursor = 0;
    const workerCount = Math.min(this.maxConcurrency, hashes.length);

    const workers = Array.from({ length: workerCount }, async () => {
      while (cursor < hashes.length) {
        if (this.isCircuitOpen()) break;
        const hash = hashes[cursor++];
        if (!hash) continue;

        const sourceText = hashToText.get(hash);
        if (!sourceText) continue;

        const sourceLang = hashToSourceHint.get(hash) ?? 'auto';
        const translated = await this.callLibreTranslate(
          sourceText,
          sourceLang,
          targetLang,
        );

        if (translated) {
          resolvedMap.set(hash, translated);
          redisBatch.push({ hash, text: translated });
          if (scope === 'SHARED') {
            pgBatch.push({
              sourceHash: hash,
              sourceLang,
              targetLang,
              sourceText,
              translatedText: translated,
            });
          }
        }
      }
    });

    await Promise.all(workers);

    const ttl =
      scope === 'SHARED'
        ? this.sharedRedisTtlSeconds
        : this.ephemeralRedisTtlSeconds;

    if (redisBatch.length > 0) {
      void this.writeToRedisL1(targetLang, redisBatch, ttl);
    }
    if (scope === 'SHARED' && pgBatch.length > 0) {
      void this.writeToPostgresL2(pgBatch);
    }
  }

  private enqueueAsyncHashWarmup(
    overflowHashes: string[],
    hashToText: Map<string, string>,
    hashToSourceHint: Map<string, string>,
    targetLang: string,
    scope: TranslationCacheScope,
  ): void {
    const key = `overflow:${targetLang}:${overflowHashes.slice(0, 3).join(',')}`;
    if (this.inFlightWarmups.has(key)) return;
    this.inFlightWarmups.add(key);

    const sink = new Map<string, string>();
    void this.translateHashesViaProvider(
      overflowHashes.slice(0, this.maxSyncMisses * 2),
      hashToText,
      hashToSourceHint,
      targetLang,
      scope,
      sink,
    )
      .catch(() => undefined)
      .finally(() => {
        this.inFlightWarmups.delete(key);
      });
  }

  private async callLibreTranslate(
    text: string,
    sourceLang: string,
    targetLang: string,
  ): Promise<string | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${this.baseUrl}/translate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          q: text,
          source: sourceLang,
          target: targetLang,
          format: 'text',
          ...(this.apiKey ? { api_key: this.apiKey } : {}),
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        this.recordProviderFailure(`HTTP ${response.status}`);
        return null;
      }

      const payload = (await response.json()) as {
        translatedText?: unknown;
      };

      if (
        typeof payload.translatedText === 'string' &&
        payload.translatedText.trim().length > 0
      ) {
        this.recordProviderSuccess();
        return payload.translatedText.trim();
      }

      return null;
    } catch (err) {
      this.recordProviderFailure(
        err instanceof Error ? err.message : String(err),
      );
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
}
