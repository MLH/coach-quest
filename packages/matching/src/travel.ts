// Travel estimates. MOCK for the MVP (RULES.md 1.10): great-circle distance
// between airports → flight time. Swap in real data by implementing
// TravelEstimator and passing it in AllocationDeps.

export interface TravelEstimate {
  flightHours: number;
  /** Airport-to-venue ground transfer, minutes. */
  groundTransferMinutes: number;
  /** IANA zone of the origin airport (for "after 5 PM" departures). */
  originTimeZone: string;
}

export interface TravelEstimator {
  /** null when the route can't be estimated. */
  estimate(fromAirport: string, toAirport: string): TravelEstimate | null;
}

type Airport = [lat: number, lng: number, timeZone: string];

// Small static table; extend as needed. Mock data only.
const AIRPORTS: Record<string, Airport> = {
  ATL: [33.64, -84.43, "America/New_York"],
  AUS: [30.19, -97.67, "America/Chicago"],
  BNA: [36.12, -86.68, "America/Chicago"],
  BOS: [42.36, -71.01, "America/New_York"],
  BWI: [39.18, -76.67, "America/New_York"],
  CLT: [35.21, -80.94, "America/New_York"],
  DCA: [38.85, -77.04, "America/New_York"],
  DEN: [39.86, -104.67, "America/Denver"],
  DFW: [32.9, -97.04, "America/Chicago"],
  DTW: [42.21, -83.35, "America/Detroit"],
  EWR: [40.69, -74.17, "America/New_York"],
  IAD: [38.95, -77.46, "America/New_York"],
  IAH: [29.98, -95.34, "America/Chicago"],
  JFK: [40.64, -73.78, "America/New_York"],
  LAX: [33.94, -118.41, "America/Los_Angeles"],
  LGA: [40.78, -73.87, "America/New_York"],
  MCO: [28.43, -81.31, "America/New_York"],
  MIA: [25.79, -80.29, "America/New_York"],
  MSP: [44.88, -93.22, "America/Chicago"],
  ORD: [41.98, -87.9, "America/Chicago"],
  PDX: [45.59, -122.6, "America/Los_Angeles"],
  PHL: [39.87, -75.24, "America/New_York"],
  PHX: [33.43, -112.01, "America/Phoenix"],
  PIT: [40.49, -80.23, "America/New_York"],
  RDU: [35.88, -78.79, "America/New_York"],
  SAN: [32.73, -117.19, "America/Los_Angeles"],
  SEA: [47.45, -122.31, "America/Los_Angeles"],
  SFO: [37.62, -122.38, "America/Los_Angeles"],
  SLC: [40.79, -111.98, "America/Denver"],
  YQB: [46.79, -71.39, "America/Toronto"],
  YUL: [45.47, -73.74, "America/Toronto"],
  YVR: [49.19, -123.18, "America/Vancouver"],
  YYZ: [43.68, -79.63, "America/Toronto"],
  MEX: [19.44, -99.07, "America/Mexico_City"],
  GRU: [-23.43, -46.47, "America/Sao_Paulo"],
  AMS: [52.31, 4.77, "Europe/Amsterdam"],
  BCN: [41.3, 2.08, "Europe/Madrid"],
  BER: [52.37, 13.5, "Europe/Berlin"],
  CDG: [49.01, 2.55, "Europe/Paris"],
  DUB: [53.42, -6.27, "Europe/Dublin"],
  LHR: [51.47, -0.45, "Europe/London"],
  LIS: [38.77, -9.13, "Europe/Lisbon"],
  MAD: [40.47, -3.56, "Europe/Madrid"],
  WAW: [52.17, 20.97, "Europe/Warsaw"],
};

function distanceKm(a: Airport, b: Airport): number {
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b[0] - a[0]);
  const dLng = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export const mockTravelEstimator: TravelEstimator = {
  estimate(fromAirport, toAirport) {
    const from = AIRPORTS[fromAirport?.toUpperCase()];
    const to = AIRPORTS[toAirport?.toUpperCase()];
    if (!from || !to) return null;
    const km = distanceKm(from, to);
    // ~800 km/h cruise + 1h taxi/boarding; same airport = no flight.
    const flightHours = km < 50 ? 0 : km / 800 + 1;
    return { flightHours, groundTransferMinutes: 45, originTimeZone: from[2] };
  },
};
