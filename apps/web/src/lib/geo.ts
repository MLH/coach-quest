/**
 * The overworld map's geography, kept as data so the art stays a background layer
 * and the nodes stay DOM elements (the style guide's rule).
 *
 * The projection is equirectangular and the map is drawn at a low internal
 * resolution (400 × 240) so the continents read as 16-bit tiles, as the reference
 * art does. Everything here works in those map units, not CSS pixels.
 */
export const MAP_WIDTH = 1000;
export const MAP_HEIGHT = 500;

/** Equirectangular, so a unit is the same number of degrees either way. */
export function project(lat: number, lon: number): { x: number; y: number } {
  return {
    x: ((lon + 180) / 360) * MAP_WIDTH,
    y: ((90 - lat) / 180) * MAP_HEIGHT,
  };
}

export type RegionKey = "world" | "north-america" | "europe" | "apac";

interface RegionBounds {
  key: RegionKey;
  label: string;
  /** Degrees, not map units. */
  south: number;
  north: number;
  west: number;
  east: number;
}

/** The three regions the map zooms into, plus the whole world. */
export const REGIONS: RegionBounds[] = [
  { key: "world", label: "World", south: -60, north: 84, west: -170, east: 180 },
  { key: "north-america", label: "North America", south: 6, north: 72, west: -168, east: -52 },
  { key: "europe", label: "Europe", south: 34, north: 71, west: -25, east: 45 },
  { key: "apac", label: "APAC", south: -48, north: 56, west: 60, east: 180 },
];

/**
 * Where a region pin belongs: which zoomed region a country sits in. Anything
 * unlisted falls back to the world view rather than being guessed at.
 */
/** Zoho holds country names as often as ISO codes, so accept both. */
const COUNTRY_ALIASES: Record<string, string> = {
  "UNITED STATES": "US", "UNITED STATES OF AMERICA": "US", USA: "US", "U.S.": "US", "U.S.A.": "US",
  CANADA: "CA", MEXICO: "MX", MÉXICO: "MX",
  "UNITED KINGDOM": "GB", UK: "GB", "GREAT BRITAIN": "GB", ENGLAND: "GB", SCOTLAND: "GB", WALES: "GB",
  "NORTHERN IRELAND": "GB", IRELAND: "IE", GERMANY: "DE", DEUTSCHLAND: "DE", FRANCE: "FR", SPAIN: "ES",
  ESPAÑA: "ES", ITALY: "IT", ITALIA: "IT", NETHERLANDS: "NL", "THE NETHERLANDS": "NL", BELGIUM: "BE",
  PORTUGAL: "PT", SWITZERLAND: "CH", AUSTRIA: "AT", SWEDEN: "SE", NORWAY: "NO", DENMARK: "DK",
  FINLAND: "FI", POLAND: "PL", CZECHIA: "CZ", "CZECH REPUBLIC": "CZ", ROMANIA: "RO", GREECE: "GR",
  TURKEY: "TR", TÜRKIYE: "TR", UKRAINE: "UA", INDIA: "IN", PAKISTAN: "PK", BANGLADESH: "BD",
  "SRI LANKA": "LK", NEPAL: "NP", CHINA: "CN", "HONG KONG": "HK", TAIWAN: "TW", JAPAN: "JP",
  "SOUTH KOREA": "KR", "KOREA, REPUBLIC OF": "KR", SINGAPORE: "SG", MALAYSIA: "MY", INDONESIA: "ID",
  PHILIPPINES: "PH", THAILAND: "TH", VIETNAM: "VN", "VIET NAM": "VN", CAMBODIA: "KH", MYANMAR: "MM",
  MONGOLIA: "MN", AUSTRALIA: "AU", "NEW ZEALAND": "NZ", FIJI: "FJ", "PAPUA NEW GUINEA": "PG",
  "UNITED ARAB EMIRATES": "AE", UAE: "AE", ISRAEL: "IL", "SAUDI ARABIA": "SA", QATAR: "QA",
  KUWAIT: "KW", BAHRAIN: "BH", OMAN: "OM", JORDAN: "JO", LEBANON: "LB", EGYPT: "EG",
  "SOUTH AFRICA": "ZA", NIGERIA: "NG", KENYA: "KE", GHANA: "GH",
};

/** Fold a country name or code onto the ISO-3166 alpha-2 key the tables use. */
export function normalizeCountry(country: string): string {
  const raw = country.trim();
  const upper = raw.toUpperCase();
  if (COUNTRY_POINTS[upper]) return upper;
  return COUNTRY_ALIASES[upper] ?? upper;
}

export function regionForCountry(countryCode: string): RegionKey {
  const code = normalizeCountry(countryCode);
  if (NORTH_AMERICA.has(code)) return "north-america";
  if (EUROPE.has(code)) return "europe";
  if (APAC.has(code)) return "apac";
  return "world";
}

const NORTH_AMERICA = new Set(["US", "CA", "MX", "GT", "CR", "PR", "DO", "JM", "PA", "SV", "HN", "NI", "BZ", "CU", "TT", "BB"]);
const EUROPE = new Set([
  "GB", "IE", "FR", "DE", "NL", "BE", "ES", "PT", "IT", "CH", "AT", "SE", "NO", "DK", "FI", "IS", "PL", "CZ", "SK",
  "HU", "RO", "BG", "GR", "HR", "SI", "RS", "UA", "EE", "LV", "LT", "LU", "MT", "CY", "TR",
]);
const APAC = new Set([
  "IN", "PK", "BD", "LK", "NP", "BT", "CN", "HK", "TW", "JP", "KR", "SG", "MY", "ID", "PH", "TH", "VN", "KH", "MM",
  "LA", "MN", "AU", "NZ", "FJ", "PG", "AE", "IL", "SA", "QA", "KW", "BH", "OM", "JO", "LB", "EG", "ZA", "NG", "KE", "GH",
]);

/** Approximate centroids, good to a few hundred kilometres — enough for a pin. */
export const COUNTRY_POINTS: Record<string, [number, number]> = {
  US: [39.5, -98.4], CA: [56.1, -106.3], MX: [23.6, -102.6], GT: [15.8, -90.2], CR: [9.7, -84], PA: [8.5, -80],
  DO: [18.7, -70.2], JM: [18.1, -77.3], PR: [18.2, -66.4], SV: [13.8, -88.9], HN: [15.2, -86.2], NI: [12.9, -85.2],
  BZ: [17.2, -88.5], CU: [21.5, -77.8], TT: [10.7, -61.2], BB: [13.2, -59.5],
  GB: [54.2, -2.9], IE: [53.4, -8.2], FR: [46.6, 2.4], DE: [51.1, 10.4], NL: [52.2, 5.3], BE: [50.6, 4.6],
  ES: [40.2, -3.7], PT: [39.6, -8.0], IT: [42.8, 12.6], CH: [46.8, 8.2], AT: [47.6, 14.1], SE: [62.2, 15.6],
  NO: [64.6, 11.5], DK: [56.1, 10.0], FI: [64.5, 26.3], IS: [64.9, -18.6], PL: [52.1, 19.4], CZ: [49.8, 15.5],
  SK: [48.7, 19.7], HU: [47.1, 19.5], RO: [45.9, 25.0], BG: [42.7, 25.5], GR: [39.1, 21.8], HR: [45.1, 15.2],
  SI: [46.2, 15.0], RS: [44.0, 21.0], UA: [48.4, 31.2], EE: [58.6, 25.0], LV: [56.9, 24.6], LT: [55.2, 23.9],
  LU: [49.8, 6.1], MT: [35.9, 14.4], CY: [35.1, 33.4], TR: [39.0, 35.2],
  IN: [22.4, 79.0], PK: [30.4, 69.4], BD: [23.7, 90.3], LK: [7.6, 80.7], NP: [28.4, 84.1], BT: [27.5, 90.4],
  CN: [35.0, 103.8], HK: [22.3, 114.2], TW: [23.7, 121.0], JP: [36.2, 138.3], KR: [36.5, 127.9], SG: [1.35, 103.8],
  MY: [4.2, 101.9], ID: [-2.5, 118.0], PH: [12.9, 121.8], TH: [15.1, 101.0], VN: [16.0, 107.8], KH: [12.6, 104.9],
  MM: [21.9, 95.9], LA: [19.9, 102.5], MN: [46.9, 103.8], AU: [-25.3, 133.8], NZ: [-41.8, 172.8], FJ: [-17.7, 178.1],
  PG: [-6.3, 143.9], AE: [23.9, 54.0], IL: [31.0, 34.9], SA: [23.9, 45.1], QA: [25.3, 51.2], KW: [29.3, 47.5],
  BH: [26.0, 50.5], OM: [21.0, 57.0], JO: [31.2, 36.8], LB: [33.9, 35.9], EG: [26.8, 30.8], ZA: [-29.0, 24.0],
  NG: [9.1, 8.7], KE: [-0.2, 37.9], GH: [7.9, -1.0],
};

/** US state and Canadian province centroids, for a pin inside the right country. */
export const SUBDIVISION_POINTS: Record<string, [number, number]> = {
  AL: [32.8, -86.8], AK: [63.6, -152.0], AZ: [34.2, -111.7], AR: [34.9, -92.4], CA: [37.2, -119.5], CO: [39.0, -105.5],
  CT: [41.6, -72.7], DE: [39.0, -75.5], DC: [38.9, -77.0], FL: [28.6, -82.4], GA: [32.6, -83.4], HI: [20.8, -156.3],
  ID: [44.4, -114.6], IL: [40.0, -89.2], IN: [39.9, -86.3], IA: [42.1, -93.5], KS: [38.5, -98.4], KY: [37.5, -85.3],
  LA: [31.0, -92.0], ME: [45.4, -69.2], MD: [39.0, -76.8], MA: [42.3, -71.8], MI: [44.3, -85.4], MN: [46.3, -94.3],
  MS: [32.7, -89.7], MO: [38.4, -92.5], MT: [47.0, -109.6], NE: [41.5, -99.8], NV: [39.3, -116.6], NH: [43.7, -71.6],
  NJ: [40.2, -74.7], NM: [34.4, -106.1], NY: [42.9, -75.5], NC: [35.5, -79.0], ND: [47.4, -100.5], OH: [40.3, -82.8],
  OK: [35.6, -97.5], OR: [43.9, -120.6], PA: [40.9, -77.8], RI: [41.7, -71.5], SC: [33.9, -80.9], SD: [44.4, -100.2],
  TN: [35.8, -86.4], TX: [31.5, -99.3], UT: [39.3, -111.7], VT: [44.1, -72.7], VA: [37.5, -78.9], WA: [47.4, -120.5],
  WV: [38.6, -80.6], WI: [44.6, -89.7], WY: [43.0, -107.5],
  ON: [50.0, -85.0], QC: [52.0, -72.0], BC: [53.7, -127.6], AB: [53.9, -116.5], MB: [53.8, -98.8], SK: [52.9, -106.0],
  NS: [45.0, -63.0], NB: [46.6, -66.4], NL: [53.0, -57.7], PE: [46.3, -63.1], YT: [64.0, -135.0], NT: [64.0, -120.0],
  NU: [70.0, -90.0],
};

/** The pin for a coaCh, falling back from their state/province to their country. */
export function pointFor(countryCode: string, subdivision: string): { lat: number; lon: number } | null {
  const code = normalizeCountry(countryCode);
  const sub = subdivision.trim().toUpperCase();
  const detailed = SUBDIVISION_POINTS[sub];
  if (detailed && (code === "US" || code === "CA")) return { lat: detailed[0], lon: detailed[1] };
  const country = COUNTRY_POINTS[code];
  return country ? { lat: country[0], lon: country[1] } : null;
}
