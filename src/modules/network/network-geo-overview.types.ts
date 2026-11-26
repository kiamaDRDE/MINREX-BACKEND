export type GeoContinentCode =
  | 'Africa'
  | 'Europe'
  | 'Americas'
  | 'Asia'
  | 'Oceania';

export type GeoMemberStatusCategory =
  | 'verified'
  | 'pending'
  | 'suspended';

export type GeoCoordinatePrecision =
  | 'gps'
  | 'district'
  | 'city'
  | 'country';

export type GeoCoverageType =
  | 'HOST'
  | 'COVERED'
  | 'UNCOVERED';

export interface GeoDistrictBreakdown {
  name: string;
  postsCount: number;
  membersTotal: number;
  verifiedCount: number;
  pendingCount: number;
  suspendedCount: number;
  mentorsCount: number;
  latitude: number | null;
  longitude: number | null;
}

export interface GeoCityBreakdown {
  name: string;
  stateName: string | null;
  countryIso2: string;
  latitude: number | null;
  longitude: number | null;
  postsCount: number;
  membersTotal: number;
  verifiedCount: number;
  pendingCount: number;
  suspendedCount: number;
  mentorsCount: number;
  alertsCount: number;
  districts: GeoDistrictBreakdown[];
}

export interface GeoStateBreakdown {
  name: string;
  code: string | null;
  countryIso2: string;
  latitude: number | null;
  longitude: number | null;
  postsCount: number;
  membersTotal: number;
  verifiedCount: number;
  pendingCount: number;
  suspendedCount: number;
  mentorsCount: number;
  alertsCount: number;
  cities: GeoCityBreakdown[];
}

export interface GeoCountryBreakdown {
  iso2: string;
  iso3: string | null;
  name: string;
  continent: GeoContinentCode;
  latitude: number;
  longitude: number;
  coverageType: GeoCoverageType;
  hostPostIds: string[];
  coveringPostIds: string[];
  postsCount: number;
  membersTotal: number;
  verifiedCount: number;
  pendingCount: number;
  suspendedCount: number;
  mentorsCount: number;
  alertsCount: number;
  states: GeoStateBreakdown[];
  cities: GeoCityBreakdown[];
}

export interface GeoContinentBreakdown {
  code: GeoContinentCode;
  label: string;
  postsCount: number;
  countriesWithPresence: number;
  countriesCovered: number;
  membersTotal: number;
  verifiedCount: number;
  pendingCount: number;
  suspendedCount: number;
  mentorsCount: number;
  alertsCount: number;
  center: [number, number];
  zoom: number;
}

export interface GeoPostCoverageLink {
  countryIso2: string;
  countryIso3: string | null;
  countryName: string;
  competenceNature: string | null;
  latitude: number;
  longitude: number;
}

export interface GeoPostItem {
  id: string;
  code: string;
  name: string;
  typeCode: string;
  typeName: string;
  status: string;
  hostCountryIso2: string | null;
  hostCountryName: string;
  continent: GeoContinentCode;
  stateName: string | null;
  city: string | null;
  address: string | null;
  district: string | null;
  latitude: number;
  longitude: number;
  servicesCount: number;
  censusCount: number;
  assistanceCount: number;
  associationsCount: number;
  coverages: GeoPostCoverageLink[];
}

export interface GeoMemberItem {
  id: string;
  displayName: string;
  statusCategory: GeoMemberStatusCategory;
  statusLabel: string;
  source: 'census' | 'user';
  isMentor: boolean;
  countryIso2: string;
  countryName: string;
  continent: GeoContinentCode;
  stateName: string | null;
  city: string | null;
  district: string | null;
  postalCode: string | null;
  assignedPostId: string | null;
  latitude: number;
  longitude: number;
  precision: GeoCoordinatePrecision;
}

export interface GeoAlertItem {
  id: string;
  reference: string;
  subject: string;
  urgency: 'HIGH' | 'CRITICAL';
  status: string;
  countryIso2: string;
  countryName: string;
  continent: GeoContinentCode;
  city: string | null;
  assignedPostId: string;
  assignedPostName: string;
  latitude: number;
  longitude: number;
  createdAt: string;
}

export interface GeoOverviewSummary {
  totalPosts: number;
  activePosts: number;
  hostCountriesCount: number;
  coveredCountriesCount: number;
  totalMembers: number;
  verifiedMembers: number;
  pendingMembers: number;
  suspendedMembers: number;
  mentorsCount: number;
  activeAlertsCount: number;
  countriesWithDiaspora: number;
  citiesCount: number;
  districtsCount: number;
}

export interface GeoOverviewResponse {
  generatedAt: string;
  summary: GeoOverviewSummary;
  continents: GeoContinentBreakdown[];
  countries: GeoCountryBreakdown[];
  posts: GeoPostItem[];
  members: GeoMemberItem[];
  alerts: GeoAlertItem[];
}
