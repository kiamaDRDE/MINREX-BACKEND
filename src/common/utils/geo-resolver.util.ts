import {
  City,
  Country,
  State,
} from 'country-state-city';

import {
  parsePhoneNumberFromString,
} from 'libphonenumber-js';

export type GeoContinentCode =
  | 'Africa'
  | 'Europe'
  | 'Americas'
  | 'Asia'
  | 'Oceania';

export interface ResolvedGeoLocation {
  latitude: number;
  longitude: number;
  city: string | null;
  stateCode?: string | null;
  stateName?: string | null;
  country: string;
  iso2Code: string;
  continent: GeoContinentCode;
}

const EUROPE_ISO2 = new Set([
  'AD', 'AL', 'AT', 'AX', 'BA', 'BE', 'BG', 'BY', 'CH', 'CZ', 'DE', 'DK',
  'EE', 'ES', 'FI', 'FO', 'FR', 'GB', 'GG', 'GI', 'GR', 'HR', 'HU', 'IE',
  'IM', 'IS', 'IT', 'JE', 'LI', 'LT', 'LU', 'LV', 'MC', 'MD', 'ME', 'MK',
  'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'RS', 'RU', 'SE', 'SI', 'SJ', 'SK',
  'SM', 'UA', 'VA', 'XK',
]);

const AFRICA_ISO2 = new Set([
  'AO', 'BF', 'BI', 'BJ', 'BW', 'CD', 'CF', 'CG', 'CI', 'CM', 'CV', 'DJ',
  'DZ', 'EG', 'EH', 'ER', 'ET', 'GA', 'GH', 'GM', 'GN', 'GQ', 'GW', 'KE',
  'KM', 'LR', 'LS', 'LY', 'MA', 'MG', 'ML', 'MR', 'MU', 'MW', 'MZ', 'NA',
  'NE', 'NG', 'RE', 'RW', 'SC', 'SD', 'SH', 'SL', 'SN', 'SO', 'SS', 'ST',
  'SZ', 'TD', 'TG', 'TN', 'TZ', 'UG', 'YT', 'ZA', 'ZM', 'ZW',
]);

const AMERICAS_ISO2 = new Set([
  'AG', 'AI', 'AR', 'AW', 'BB', 'BL', 'BM', 'BO', 'BQ', 'BR', 'BS', 'BZ',
  'CA', 'CL', 'CO', 'CR', 'CU', 'CW', 'DM', 'DO', 'EC', 'FK', 'GD', 'GF',
  'GL', 'GP', 'GT', 'GY', 'HN', 'HT', 'JM', 'KN', 'KY', 'LC', 'MF', 'MQ',
  'MS', 'MX', 'NI', 'PA', 'PE', 'PM', 'PR', 'PY', 'SR', 'SV', 'SX', 'TC',
  'TT', 'US', 'UY', 'VC', 'VE', 'VG', 'VI',
]);

const OCEANIA_ISO2 = new Set([
  'AS', 'AU', 'CK', 'FJ', 'FM', 'GU', 'KI', 'MH', 'MP', 'NC', 'NF', 'NR',
  'NU', 'NZ', 'PF', 'PG', 'PN', 'PW', 'SB', 'TK', 'TO', 'TV', 'UM', 'VU',
  'WF', 'WS',
]);

export function resolveContinentFromIso2(
  iso2Code?: string | null,
  lat?: number | null,
  lon?: number | null,
): GeoContinentCode {
  const code = iso2Code?.trim().toUpperCase();
  if (code) {
    if (AFRICA_ISO2.has(code)) return 'Africa';
    if (EUROPE_ISO2.has(code)) return 'Europe';
    if (AMERICAS_ISO2.has(code)) return 'Americas';
    if (OCEANIA_ISO2.has(code)) return 'Oceania';
  }
  if (typeof lon === 'number' && Number.isFinite(lon)) {
    if (lon < -30) return 'Americas';
    if (typeof lat === 'number' && Number.isFinite(lat)) {
      if (lat < -10 && lon > 110) return 'Oceania';
      if (lat > 35 && lon >= -25 && lon <= 45) return 'Europe';
      if (lat <= 35 && lon >= -25 && lon <= 52) return 'Africa';
    }
  }
  return 'Asia';
}

export function extractDistrictLabel(params: {
  postalCode?: string | null | undefined;
  address?: string | null | undefined;
  city?: string | null | undefined;
}): string | null {
  const postal = params.postalCode?.trim() || '';
  const rawAddress = params.address?.trim() || '';
  const cityNorm = params.city ? normalizeGeoToken(params.city) : '';

  if (rawAddress) {
    const parts = rawAddress
      .split(/[,;\n/|]+/)
      .map((segment) => segment.trim())
      .filter((segment) => segment.length >= 2);

    const candidate = parts.find((segment) => {
      const segNorm = normalizeGeoToken(segment);
      if (cityNorm && segNorm === cityNorm) return false;
      if (/^\d{1,5}\s*(rue|avenue|av|bd|boulevard|street|st|road|rd|allee|impasse|place|square|chem|chemin)/i.test(segment)) {
        return false;
      }
      return (
        /(quartier|arrondissement|arr\.?|secteur|district|borough|zone|commune|cedex|\d+(?:e|er|eme|ème))/i.test(
          segment,
        ) || (parts.length >= 2 && segment !== parts[0])
      );
    });

    if (candidate) {
      const cleaned = candidate.replace(/\s+/g, ' ').slice(0, 60);
      if (postal && !cleaned.includes(postal)) {
        return `${postal} · ${cleaned}`;
      }
      return cleaned;
    }
  }

  if (postal) {
    return `Secteur ${postal}`;
  }

  return null;
}

function normalizeGeoToken(value: string): string {
  return value
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`-]/g, ' ')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

let countryLookupCache: Map<string, string> | null = null;
let frenchRegionNames: Intl.DisplayNames | null = null;

function getFrenchCountryLabel(
  iso2Code: string,
  fallbackName: string,
): string {
  try {
    if (!frenchRegionNames) {
      frenchRegionNames = new Intl.DisplayNames(['fr'], {
        type: 'region',
      });
    }
    return frenchRegionNames.of(iso2Code.toUpperCase()) ?? fallbackName;
  } catch {
    return fallbackName;
  }
}

function getCountryIso2Index(): Map<string, string> {
  if (countryLookupCache) {
    return countryLookupCache;
  }

  const index = new Map<string, string>();
  const enNames = new Intl.DisplayNames(['en'], { type: 'region' });
  const frNames = new Intl.DisplayNames(['fr'], { type: 'region' });

  for (const country of Country.getAllCountries()) {
    const iso2 = country.isoCode.toUpperCase();
    index.set(normalizeGeoToken(iso2), iso2);
    index.set(normalizeGeoToken(country.name), iso2);

    const frLabel = frNames.of(iso2);
    if (frLabel) {
      index.set(normalizeGeoToken(frLabel), iso2);
    }

    const enLabel = enNames.of(iso2);
    if (enLabel) {
      index.set(normalizeGeoToken(enLabel), iso2);
    }
  }

  countryLookupCache = index;
  return index;
}

export function resolveIso2CountryCode(
  iso2OrCountryName?: string | null,
): string | null {
  if (!iso2OrCountryName) {
    return null;
  }

  const trimmed = iso2OrCountryName.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.length === 2) {
    const direct = Country.getCountryByCode(trimmed.toUpperCase());
    if (direct) {
      return direct.isoCode.toUpperCase();
    }
  }

  const index = getCountryIso2Index();
  const normalized = normalizeGeoToken(trimmed);
  const exact = index.get(normalized);
  if (exact) {
    return exact;
  }

  for (const [token, iso2] of index.entries()) {
    if (token.length >= 4 && normalized.includes(token)) {
      return iso2;
    }
  }

  return null;
}

export function resolveGeoFromCityAndCountry(params: {
  city?: string | null | undefined;
  iso2Code?: string | null | undefined;
  countryName?: string | null | undefined;
  fallbackText?: string | null | undefined;
}): ResolvedGeoLocation | null {
  const iso2 =
    resolveIso2CountryCode(params.iso2Code) ??
    resolveIso2CountryCode(params.countryName) ??
    resolveIso2CountryCode(params.fallbackText);

  if (!iso2) {
    return null;
  }

  const countryRecord = Country.getCountryByCode(iso2);
  if (!countryRecord) {
    return null;
  }

  const countryFr = getFrenchCountryLabel(iso2, countryRecord.name);
  const countryLat = Number(countryRecord.latitude);
  const countryLon = Number(countryRecord.longitude);
  const continent = resolveContinentFromIso2(
    iso2,
    Number.isFinite(countryLat) ? countryLat : null,
    Number.isFinite(countryLon) ? countryLon : null,
  );

  if (params.city && params.city.trim()) {
    const targetCityNorm = normalizeGeoToken(params.city);
    const cities = City.getCitiesOfCountry(iso2) ?? [];

    const exactCity =
      cities.find((c) => normalizeGeoToken(c.name) === targetCityNorm) ??
      (targetCityNorm.length >= 5
        ? cities.find((c) =>
            normalizeGeoToken(c.name).startsWith(
              targetCityNorm.slice(0, targetCityNorm.length - 1),
            ),
          )
        : undefined);

    if (exactCity?.latitude && exactCity.longitude) {
      const lat = Number(exactCity.latitude);
      const lon = Number(exactCity.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        const matchedState = exactCity.stateCode
          ? State.getStateByCodeAndCountry(exactCity.stateCode, iso2)
          : undefined;
        return {
          latitude: lat,
          longitude: lon,
          city: params.city.trim(),
          stateCode: exactCity.stateCode ?? null,
          stateName: matchedState?.name ?? null,
          country: countryFr,
          iso2Code: iso2,
          continent,
        };
      }
    }
  }

  if (Number.isFinite(countryLat) && Number.isFinite(countryLon)) {
    return {
      latitude: countryLat,
      longitude: countryLon,
      city: params.city?.trim() || null,
      stateCode: null,
      stateName: null,
      country: countryFr,
      iso2Code: iso2,
      continent,
    };
  }

  return null;
}

export function resolveGeoFromPhoneNumber(
  phone?: string | null,
): ResolvedGeoLocation | null {
  if (!phone) {
    return null;
  }

  const cleaned = phone.trim();
  if (!cleaned) {
    return null;
  }

  const normalizedPhone = cleaned.startsWith('00')
    ? `+${cleaned.slice(2)}`
    : cleaned.startsWith('+')
      ? cleaned
      : `+${cleaned}`;

  const parsed = parsePhoneNumberFromString(normalizedPhone);
  if (!parsed?.country) {
    return null;
  }

  return resolveGeoFromCityAndCountry({
    iso2Code: parsed.country,
  });
}

