import { AsyncLocalStorage } from 'node:async_hooks';
import { DEFAULT_LOCALE } from './supported-locales.js';

export interface I18nRequestContext {
  locale: string;
  skipTranslation?: boolean;
}

export const i18nRequestStorage = new AsyncLocalStorage<I18nRequestContext>();

export function getRequestLocale(): string {
  return i18nRequestStorage.getStore()?.locale ?? DEFAULT_LOCALE;
}

export function shouldSkipDynamicTranslation(): boolean {
  return i18nRequestStorage.getStore()?.skipTranslation === true;
}
