import { Injectable } from '@nestjs/common';
import i18next, { type i18n as I18nInstance } from 'i18next';
import { readFileSync } from 'node:fs';
import { getRequestLocale } from './i18n-context.js';
import {
  DEFAULT_LOCALE,
  getEnabledLocaleCodes,
  normalizeLocale,
} from './supported-locales.js';

type TranslationBundle = Record<string, unknown>;

function loadLocaleJson(filename: string): TranslationBundle {
  const fileUrl = new URL(`./locales/${filename}`, import.meta.url);
  return JSON.parse(readFileSync(fileUrl, 'utf8')) as TranslationBundle;
}

@Injectable()
export class I18nService {
  private readonly instance: I18nInstance;
  private readonly regionDisplayNames = new Map<string, Intl.DisplayNames>();

  constructor() {
    this.instance = i18next.createInstance();

    const resources: Record<string, { translation: TranslationBundle }> = {
      en: { translation: loadLocaleJson('en.json') },
      fr: { translation: loadLocaleJson('fr.json') },
    };

    void this.instance.init({
      initAsync: false,
      lng: DEFAULT_LOCALE,
      fallbackLng: 'en',
      supportedLngs: getEnabledLocaleCodes(),
      resources,
      interpolation: {
        escapeValue: false,
      },
      returnEmptyString: false,
      returnNull: false,
    });
  }

  getCurrentLocale(): string {
    return getRequestLocale();
  }

  resolveLocale(locale?: string | null): string {
    return normalizeLocale(locale) ?? this.getCurrentLocale();
  }

  t(
    key: string,
    options?: Record<string, unknown>,
    locale?: string | null,
  ): string {
    const lng = this.resolveLocale(locale);
    return this.instance.t(key, {
      ...options,
      lng,
    });
  }

  hasRoleTranslation(roleCode: string, locale?: string | null): boolean {
    const lng = this.resolveLocale(locale);
    return this.instance.exists(`roles.${roleCode}.name`, { lng });
  }

  hasRoleDescriptionTranslation(
    roleCode: string,
    locale?: string | null,
  ): boolean {
    const lng = this.resolveLocale(locale);
    return this.instance.exists(`roles.${roleCode}.description`, { lng });
  }

  hasPermissionTranslation(
    permissionCode: string,
    locale?: string | null,
  ): boolean {
    const lng = this.resolveLocale(locale);
    const normalizedCode = permissionCode.replace(/\./g, '_');
    return this.instance.exists(`permissions.${normalizedCode}.name`, { lng });
  }

  hasPermissionDescriptionTranslation(
    permissionCode: string,
    locale?: string | null,
  ): boolean {
    const lng = this.resolveLocale(locale);
    const normalizedCode = permissionCode.replace(/\./g, '_');
    return this.instance.exists(`permissions.${normalizedCode}.description`, {
      lng,
    });
  }

  translateRoleName(
    roleCode: string,
    fallback: string,
    locale?: string | null,
  ): string {
    const lng = this.resolveLocale(locale);
    const key = `roles.${roleCode}.name`;
    if (!this.instance.exists(key, { lng })) {
      return fallback;
    }
    return this.instance.t(key, { lng });
  }

  translateRoleDescription(
    roleCode: string,
    fallback: string | null,
    locale?: string | null,
  ): string | null {
    const lng = this.resolveLocale(locale);
    const key = `roles.${roleCode}.description`;
    if (!this.instance.exists(key, { lng })) {
      return fallback;
    }
    return this.instance.t(key, { lng });
  }

  translatePermissionName(
    permissionCode: string,
    fallback: string,
    locale?: string | null,
  ): string {
    const lng = this.resolveLocale(locale);
    const normalizedCode = permissionCode.replace(/\./g, '_');
    const key = `permissions.${normalizedCode}.name`;
    if (!this.instance.exists(key, { lng })) {
      return fallback;
    }
    return this.instance.t(key, { lng });
  }

  translatePermissionDescription(
    permissionCode: string,
    fallback: string | null,
    locale?: string | null,
  ): string | null {
    const lng = this.resolveLocale(locale);
    const normalizedCode = permissionCode.replace(/\./g, '_');
    const key = `permissions.${normalizedCode}.description`;
    if (!this.instance.exists(key, { lng })) {
      return fallback;
    }
    return this.instance.t(key, { lng });
  }

  translatePostTypeName(
    postTypeCode: string,
    fallback: string,
    locale?: string | null,
  ): string {
    const lng = this.resolveLocale(locale);
    const key = `postTypes.${postTypeCode}.name`;
    if (!this.instance.exists(key, { lng })) {
      return fallback;
    }
    return this.instance.t(key, { lng });
  }

  translatePostTypeDescription(
    postTypeCode: string,
    fallback: string | null,
    locale?: string | null,
  ): string | null {
    const lng = this.resolveLocale(locale);
    const key = `postTypes.${postTypeCode}.description`;
    if (!this.instance.exists(key, { lng })) {
      return fallback;
    }
    return this.instance.t(key, { lng });
  }

  translateCountryName(
    iso2Code: string | null | undefined,
    fallback: string,
    locale?: string | null,
  ): string {
    const normalizedIso = iso2Code?.trim().toUpperCase();
    if (!normalizedIso || normalizedIso.length !== 2) {
      return fallback;
    }

    const lng = this.resolveLocale(locale);
    try {
      let formatter = this.regionDisplayNames.get(lng);
      if (!formatter) {
        formatter = new Intl.DisplayNames([lng], { type: 'region' });
        this.regionDisplayNames.set(lng, formatter);
      }
      return formatter.of(normalizedIso) ?? fallback;
    } catch {
      return fallback;
    }
  }
}
