import { Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { i18nRequestStorage } from './i18n-context.js';
import { resolveLocaleFromHeader } from './supported-locales.js';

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

    response.setHeader('Content-Language', locale);

    i18nRequestStorage.run({ locale }, () => {
      next();
    });
  }
}
