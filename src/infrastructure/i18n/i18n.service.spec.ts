import type { OpenAPIObject } from '@nestjs/swagger';
import { I18nService } from './i18n.service.js';
import {
  DEFAULT_LOCALE,
  isSupportedLocale,
  normalizeLocale,
  resolveLocaleFromHeader,
} from './supported-locales.js';
import {
  isSwaggerLanguage,
  translateSwaggerDocument,
} from '../swagger/swagger-i18n.js';

describe('I18nService & Locale Registry', () => {
  let service: I18nService;

  beforeEach(() => {
    service = new I18nService();
  });

  it('normalizes locale codes case-insensitively and handles regional tags', () => {
    expect(normalizeLocale('FR')).toBe('fr');
    expect(normalizeLocale('fr-FR')).toBe('fr');
    expect(normalizeLocale('en_US')).toBe('en');
    expect(normalizeLocale('EN')).toBe('en');
    expect(normalizeLocale('de')).toBeNull();
    expect(normalizeLocale('')).toBeNull();
    expect(isSupportedLocale('fr')).toBe(true);
    expect(isSupportedLocale('en')).toBe(true);
    expect(isSupportedLocale('zz')).toBe(false);
  });

  it('resolves locale from Accept-Language header honoring q-weights and query override', () => {
    expect(resolveLocaleFromHeader('en-US,en;q=0.9,fr;q=0.8')).toBe('en');
    expect(resolveLocaleFromHeader('de-DE,de;q=0.9,fr;q=0.8,en;q=0.5')).toBe(
      'fr',
    );
    expect(resolveLocaleFromHeader('de-DE,es;q=0.8')).toBe(DEFAULT_LOCALE);
    expect(resolveLocaleFromHeader('fr-FR', 'en')).toBe('en');
  });

  it('translates roles, permissions, post types, and ISO countries in FR and EN', () => {
    expect(
      service.translateRoleName('DIASPORA_MEMBER', 'Diaspora Member', 'fr'),
    ).toBe('Membre de la Diaspora');
    expect(
      service.translateRoleName('DIASPORA_MEMBER', 'Diaspora Member', 'en'),
    ).toBe('Diaspora Member');

    expect(
      service.translatePermissionName(
        'identity.users.read',
        'Read users',
        'fr',
      ),
    ).toBe('Consulter les utilisateurs');
    expect(
      service.translatePermissionName(
        'identity.users.read',
        'Read users',
        'en',
      ),
    ).toBe('Read users');

    expect(service.translatePostTypeName('AMBASSADE', 'Ambassade', 'en')).toBe(
      'Embassy',
    );
    expect(service.translatePostTypeName('AMBASSADE', 'Ambassade', 'fr')).toBe(
      'Ambassade',
    );

    expect(service.translateCountryName('DE', 'Allemagne', 'en')).toBe(
      'Germany',
    );
    expect(service.translateCountryName('DE', 'Germany', 'fr')).toBe(
      'Allemagne',
    );
  });

  it('restricts Swagger UI languages strictly to en and fr and translates OpenAPI docs', () => {
    expect(isSwaggerLanguage('en')).toBe(true);
    expect(isSwaggerLanguage('fr')).toBe(true);
    expect(isSwaggerLanguage('es')).toBe(false);

    const sampleDoc: OpenAPIObject = {
      openapi: '3.0.0',
      info: {
        title: 'MINREX API',
        description: 'API documentation for the MINREX platform',
        version: '1.0',
      },
      paths: {
        '/api/v1/associations': {
          post: {
            tags: ['Associations'],
            summary: 'Create a new diaspora association draft',
            responses: {
              '201': { description: 'Association draft created.' },
            },
          },
        },
      },
    };

    const frDoc = translateSwaggerDocument(sampleDoc, 'fr');
    expect(frDoc.info.title).toBe('API MINREX');
    expect(frDoc.paths['/api/v1/associations']?.post?.tags).toEqual([
      'Associations de la diaspora',
    ]);
    expect(frDoc.paths['/api/v1/associations']?.post?.summary).toBe(
      'Créer un nouveau brouillon d’association de la diaspora',
    );

    // Original canonical English document remains untouched
    expect(sampleDoc.info.title).toBe('MINREX API');
    expect(sampleDoc.paths['/api/v1/associations']?.post?.tags).toEqual([
      'Associations',
    ]);
  });
});
