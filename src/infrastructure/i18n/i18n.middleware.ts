import { Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { i18nRequestStorage } from './i18n-context.js';
import { resolveLocaleFromHeader } from './supported-locales.js';

function parseSkipTranslationFlag(request: Request): boolean {
  const rawHeader = request.headers['x-skip-translation'];
  const headerVal = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
  if (
    typeof headerVal === 'string' &&
    ['1', 'true', 'yes'].includes(headerVal.trim().toLowerCase())
  ) {
    return true;
  }

  const rawQuery = request.query?.['raw'];
  if (
    typeof rawQuery === 'string' &&
    ['1', 'true'].includes(rawQuery.trim().toLowerCase())
  ) {
    return true;
  }

  const translateQuery = request.query?.['translate'];
  if (
    typeof translateQuery === 'string' &&
    ['0', 'false'].includes(translateQuery.trim().toLowerCase())
  ) {
    return true;
  }

  return false;
}

@Injectable()
export class I18nMiddleware implements NestMiddleware {
  use(request: Request, response: Response, next: NextFunction): void {
    const queryLang =
      typeof request.query?.['lang'] === 'string'
        ? request.query['lang']
        : undefined;

    const acceptLanguage =
      typeof request.headers['accept-language'] === 'string'
        ? request.headers['accept-language']
        : undefined;

    const locale = resolveLocaleFromHeader(acceptLanguage, queryLang);
    const skipTranslation = parseSkipTranslationFlag(request);

    response.setHeader('Content-Language', locale);

    i18nRequestStorage.run({ locale, skipTranslation }, () => {
      next();
    });
  }
}
