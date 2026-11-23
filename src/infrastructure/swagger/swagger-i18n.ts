import type { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  DocumentBuilder,
  SwaggerModule,
  type OpenAPIObject,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { SWAGGER_FR_DICTIONARY } from './swagger-fr.dictionary.js';

/**
 * Swagger UI strictly supports English (EN) and French (FR) only.
 */
export const SWAGGER_LANGUAGES = ['en', 'fr'] as const;
export type SwaggerLanguage = (typeof SWAGGER_LANGUAGES)[number];

export function isSwaggerLanguage(lang: string): lang is SwaggerLanguage {
  return (SWAGGER_LANGUAGES as readonly string[]).includes(lang.toLowerCase());
}

export function createCanonicalSwaggerDocument(
  app: INestApplication,
): OpenAPIObject {
  const swaggerConfig = new DocumentBuilder()
    .setTitle('MINREX API')
    .setDescription('API documentation for the MINREX platform')
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
      'access-token',
    )
    .build();

  return SwaggerModule.createDocument(app, swaggerConfig);
}

const HTTP_METHODS = [
  'get',
  'post',
  'put',
  'patch',
  'delete',
  'options',
  'head',
  'trace',
] as const;

export function translateSwaggerDocument(
  canonicalDocument: OpenAPIObject,
  lang: SwaggerLanguage,
): OpenAPIObject {
  const cloned = structuredClone(canonicalDocument);

  if (lang === 'en') {
    return cloned;
  }

  cloned.info = {
    ...cloned.info,
    title: SWAGGER_FR_DICTIONARY.info.title,
    description: SWAGGER_FR_DICTIONARY.info.description,
  };

  if (Array.isArray(cloned.tags)) {
    cloned.tags = cloned.tags.map((tag) => ({
      ...tag,
      name: SWAGGER_FR_DICTIONARY.tags[tag.name] ?? tag.name,
    }));
  }

  const paths = cloned.paths ?? {};
  for (const pathItem of Object.values(paths)) {
    if (!pathItem || typeof pathItem !== 'object') continue;

    for (const method of HTTP_METHODS) {
      const operation = pathItem[method];
      if (!operation || typeof operation !== 'object') continue;

      if (Array.isArray(operation.tags)) {
        operation.tags = operation.tags.map(
          (tag) => SWAGGER_FR_DICTIONARY.tags[tag] ?? tag,
        );
      }

      if (typeof operation.summary === 'string') {
        operation.summary =
          SWAGGER_FR_DICTIONARY.summaries[operation.summary] ??
          operation.summary;
      }

      if (typeof operation.description === 'string') {
        operation.description =
          SWAGGER_FR_DICTIONARY.descriptions[operation.description] ??
          operation.description;
      }

      if (operation.responses && typeof operation.responses === 'object') {
        for (const responseObj of Object.values(operation.responses)) {
          if (
            responseObj &&
            typeof responseObj === 'object' &&
            'description' in responseObj &&
            typeof responseObj.description === 'string'
          ) {
            responseObj.description =
              SWAGGER_FR_DICTIONARY.responses[responseObj.description] ??
              responseObj.description;
          }
        }
      }
    }
  }

  return cloned;
}

/**
 * Sets up bilingual Swagger UI (strictly EN & FR) on `/<apiPrefix>/docs`
 * and exposes localized OpenAPI JSON specs on `/<apiPrefix>/docs-json/en` and `/<apiPrefix>/docs-json/fr`.
 */
export function setupBilingualSwagger(
  app: NestExpressApplication | INestApplication,
  apiPrefix: string,
): { en: OpenAPIObject; fr: OpenAPIObject } {
  const canonicalEn = createCanonicalSwaggerDocument(app);
  const translatedFr = translateSwaggerDocument(canonicalEn, 'fr');

  const documents: Record<SwaggerLanguage, OpenAPIObject> = {
    en: canonicalEn,
    fr: translatedFr,
  };

  const httpAdapter = app.getHttpAdapter();

  httpAdapter.get(
    `/${apiPrefix}/docs-json/:lang`,
    (req: Request, res: Response) => {
      const requested = String(req.params['lang'] ?? '').toLowerCase();
      if (!isSwaggerLanguage(requested)) {
        res.status(404).json({
          statusCode: 404,
          message: `Unsupported Swagger language '${requested}'. Supported languages are: ${SWAGGER_LANGUAGES.join(', ')}.`,
        });
        return;
      }

      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Language', requested);
      res.status(200).send(documents[requested]);
    },
  );

  SwaggerModule.setup(`${apiPrefix}/docs`, app, canonicalEn, {
    explorer: true,
    swaggerOptions: {
      persistAuthorization: true,
      urls: [
        { name: 'English (EN)', url: `/${apiPrefix}/docs-json/en` },
        { name: 'Français (FR)', url: `/${apiPrefix}/docs-json/fr` },
      ],
      'urls.primaryName': 'English (EN)',
    },
  });

  return documents;
}
