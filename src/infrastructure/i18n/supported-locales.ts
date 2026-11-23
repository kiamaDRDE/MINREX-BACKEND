export interface LocaleDefinition {
  code: string;
  isoCode: string;
  name: string;
  nativeName: string;
  direction: 'ltr' | 'rtl';
  isDefault: boolean;
  enabled: boolean;
}

/**
 * Extensible platform locale registry.
 * To add a new platform language (e.g., Spanish 'es' or Arabic 'ar'):
 * 1. Add its LocaleDefinition entry below.
 * 2. Create `src/infrastructure/i18n/locales/<code>.json` and register it in `I18nService`.
 * No SQL migration is required.
 */
export const SUPPORTED_LOCALES: readonly LocaleDefinition[] = [
  {
    code: 'fr',
    isoCode: 'fr-FR',
    name: 'French',
    nativeName: 'Français',
    direction: 'ltr',
    isDefault: true,
    enabled: true,
  },
  {
    code: 'en',
    isoCode: 'en-US',
    name: 'English',
    nativeName: 'English',
    direction: 'ltr',
    isDefault: false,
    enabled: true,
  },
] as const;

export const DEFAULT_LOCALE =
  SUPPORTED_LOCALES.find((l) => l.isDefault && l.enabled)?.code ?? 'fr';

export function getEnabledLocales(): LocaleDefinition[] {
  return SUPPORTED_LOCALES.filter((l) => l.enabled);
}

export function getEnabledLocaleCodes(): string[] {
  return getEnabledLocales().map((l) => l.code);
}

/**
 * Normalizes any locale tag (e.g. 'FR', 'fr-FR', 'en_US', 'EN') to a supported
 * lowercase base locale code ('fr', 'en', ...), or returns null if unsupported.
 */
export function normalizeLocale(input?: string | null): string | null {
  if (!input || typeof input !== 'string') {
    return null;
  }

  const cleaned = input.trim().toLowerCase().replace(/_/g, '-');
  if (!cleaned) {
    return null;
  }

  const enabledCodes = getEnabledLocaleCodes();

  if (enabledCodes.includes(cleaned)) {
    return cleaned;
  }

  const baseCode = cleaned.split('-')[0];
  if (baseCode && enabledCodes.includes(baseCode)) {
    return baseCode;
  }

  return null;
}

export function isSupportedLocale(input?: string | null): boolean {
  return normalizeLocale(input) !== null;
}

/**
 * Resolves the best supported locale from an optional explicit query parameter
 * and an HTTP `Accept-Language` header (honoring q-weights).
 */
export function resolveLocaleFromHeader(
  acceptLanguage?: string | null,
  queryLang?: string | null,
): string {
  const fromQuery = normalizeLocale(queryLang);
  if (fromQuery) {
    return fromQuery;
  }

  if (!acceptLanguage || typeof acceptLanguage !== 'string') {
    return DEFAULT_LOCALE;
  }

  const candidates = acceptLanguage
    .split(',')
    .map((part) => {
      const [rawTag, ...params] = part.trim().split(';');
      const qParam = params.find((p) => p.trim().startsWith('q='));
      const weight = qParam ? Number.parseFloat(qParam.trim().slice(2)) : 1;
      return {
        tag: rawTag?.trim() ?? '',
        weight: Number.isFinite(weight) ? weight : 0,
      };
    })
    .filter((entry) => entry.tag.length > 0 && entry.weight > 0)
    .sort((a, b) => b.weight - a.weight);

  for (const candidate of candidates) {
    const resolved = normalizeLocale(candidate.tag);
    if (resolved) {
      return resolved;
    }
  }

  return DEFAULT_LOCALE;
}
