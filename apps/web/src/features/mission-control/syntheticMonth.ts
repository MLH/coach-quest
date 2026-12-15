/**
 * A synthetic month for the Mission Control demo.
 *
 * Hand-shaped so a single run produces one of every state an admin has to deal
 * with: a clean solo mission, a fully staffed pair, a training pairing, a
 * same-priority tie, an event whose only candidates are at the monthly cap, and
 * an event nobody eligible can take. No real people, no Zoho, no network.
 */
import type { AllocationCoach, MlhEvent } from "@coach-quest/shared";

export const DEMO_MONTH = "2027-01";

/** Sample HCMS league notes shown on hover over a small card icon. */
export const DEMO_LEAGUE_NOTES: Record<string, string> = {
  "m-1": "Hardware-centric coaCh preferred — hardware lab track running all weekend.",
  "m-3": "Do not book as training event — large partner showcase needs experienced staff.",
  "m-10": "Do not book travel — confirm organizer funding before ticketing.",
  "m-11": "Do not book travel yet — local or commuter coaCh preferred.",
  "m-6": "Hardware-centric coaCh preferred — robotics hardware prizes on site.",
  "m-12": "Do not book travel — local Tokyo coaCh available.",
};

const availability = (weekends: string[], days: ("fri" | "sat" | "sun")[] = ["fri", "sat", "sun"]) =>
  weekends.map((weekendStart) => ({
    weekendStart,
    days,
    homeBy: { mode: "flexible" as const },
    note: "",
    submittedAt: "2026-12-08T00:00:00Z",
  }));

interface DemoCoach {
  id: string;
  name: string;
  airport: string;
  home: { city: string; region: string; country: string };
  staffType: string;
  active: boolean;
  assignments: number;
  monthsSinceLast: number | null;
  stage: "none" | "cohort" | "paired" | "debut" | "first_solo" | null;
  canTrain: boolean;
  wantsToTrain: boolean;
  languages: string[];
  skills: string[];
  stamina: number;
  experience: number;
  weekends: string[];
  days?: ("fri" | "sat" | "sun")[];
  active2?: never;
}

const COACHES: DemoCoach[] = [
  {
    id: "c-mira",
    name: "Mira",
    airport: "AUS",
    home: { city: "Austin", region: "TX", country: "USA" },
    staffType: "Coach",
    active: true,
    assignments: 18,
    monthsSinceLast: 2,
    stage: "first_solo",
    canTrain: true,
    wantsToTrain: true,
    languages: ["en"],
    skills: ["hardware", "web"],
    stamina: 72,
    experience: 2400,
    weekends: ["2027-01-08", "2027-01-15", "2027-01-22", "2027-01-29"],
  },
  {
    id: "c-priya",
    name: "Priya",
    airport: "BOS",
    home: { city: "Boston", region: "MA", country: "USA" },
    staffType: "Coach",
    active: true,
    assignments: 26,
    monthsSinceLast: 1,
    stage: "first_solo",
    canTrain: true,
    wantsToTrain: false,
    languages: ["en", "te"],
    skills: ["ml", "data"],
    stamina: 55,
    experience: 3400,
    weekends: ["2027-01-08", "2027-01-15", "2027-01-29"],
  },
  {
    id: "c-dima",
    name: "Dima",
    airport: "YYZ",
    home: { city: "Toronto", region: "ON", country: "Canada" },
    staffType: "Coach",
    active: true,
    assignments: 12,
    monthsSinceLast: 3,
    stage: "first_solo",
    canTrain: false,
    wantsToTrain: true,
    languages: ["en", "fr"],
    skills: ["web"],
    stamina: 88,
    experience: 1600,
    weekends: ["2027-01-15", "2027-01-22"],
  },
  {
    id: "c-aisha",
    name: "Aisha",
    airport: "GLA",
    home: { city: "Glasgow", region: "SCT", country: "UK" },
    staffType: "Coach",
    active: true,
    assignments: 9,
    monthsSinceLast: 2,
    stage: "debut",
    canTrain: false,
    wantsToTrain: true,
    languages: ["en"],
    skills: ["design"],
    stamina: 64,
    experience: 1200,
    weekends: ["2027-01-15", "2027-01-22", "2027-01-29"],
  },
  {
    id: "c-jonah",
    name: "Jonah",
    airport: "SEA",
    home: { city: "Seattle", region: "WA", country: "USA" },
    staffType: "Coach",
    active: true,
    assignments: 4,
    monthsSinceLast: 1,
    stage: "paired",
    canTrain: false,
    wantsToTrain: true,
    languages: ["en"],
    skills: ["game-dev"],
    stamina: 95,
    experience: 600,
    weekends: ["2027-01-08", "2027-01-15", "2027-01-22"],
  },
  {
    id: "c-theo",
    name: "Theo",
    airport: "BER",
    home: { city: "Berlin", region: "BE", country: "Germany" },
    staffType: "Coach",
    active: true,
    assignments: 1,
    monthsSinceLast: null,
    stage: "cohort",
    canTrain: false,
    wantsToTrain: false,
    languages: ["de", "en"],
    skills: ["cloud"],
    stamina: 100,
    experience: 150,
    weekends: ["2027-01-08", "2027-01-15"],
  },
  {
    id: "c-noor",
    name: "Noor",
    airport: "LHR",
    home: { city: "London", region: "ENG", country: "UK" },
    staffType: "Coach",
    active: true,
    assignments: 0,
    monthsSinceLast: null,
    stage: "none",
    canTrain: false,
    wantsToTrain: true,
    languages: ["en", "ar"],
    skills: ["ai"],
    stamina: 100,
    experience: 0,
    weekends: ["2027-01-08", "2027-01-15", "2027-01-22", "2027-01-29"],
  },
  {
    id: "s-rosa",
    name: "Rosa",
    airport: "MAD",
    home: { city: "Madrid", region: "MD", country: "Spain" },
    staffType: "Event Staff",
    active: true,
    assignments: 34,
    monthsSinceLast: 1,
    stage: "first_solo",
    canTrain: false,
    wantsToTrain: false,
    languages: ["es", "en"],
    skills: ["data"],
    stamina: 70,
    experience: 4200,
    weekends: ["2027-01-08", "2027-01-15", "2027-01-22", "2027-01-29"],
  },
  {
    id: "c-owen",
    name: "Owen",
    airport: "ORD",
    home: { city: "Chicago", region: "IL", country: "USA" },
    staffType: "Coach",
    active: false,
    assignments: 20,
    monthsSinceLast: 8,
    stage: "first_solo",
    canTrain: true,
    wantsToTrain: false,
    languages: ["en"],
    skills: ["hardware"],
    stamina: 40,
    experience: 2900,
    weekends: ["2027-01-08", "2027-01-15"],
  },
  {
    id: "c-kenji",
    name: "Kenji",
    airport: "HND",
    home: { city: "Tokyo", region: "13", country: "Japan" },
    staffType: "Coach",
    active: true,
    assignments: 7,
    monthsSinceLast: 2,
    stage: "first_solo",
    canTrain: false,
    wantsToTrain: false,
    languages: ["en", "ja"],
    skills: ["hardware"],
    stamina: 95,
    experience: 1400,
    weekends: ["2027-01-15"],
  },
];

export const demoCoaches: AllocationCoach[] = COACHES.map((coach) => ({
  profile: {
    id: coach.id,
    zoho: {
      recordId: coach.id,
      displayName: coach.name,
      firstName: coach.name,
      lastName: "",
      preferredName: coach.name,
      staffType: coach.staffType,
      league: "NA",
      active: coach.active,
      age: null,
      location: coach.home,
      preferredAirport: coach.airport,
      startingLocation: "",
      calendlySlug: "",
      firstEvent: "",
      metrics: {
        assignments: coach.assignments,
        lastAssignmentDate: null,
        monthsSinceLastAssignment: coach.monthsSinceLast,
      },
      staffingHistory: [],
      art: { cartoon: null, reference: null },
      syncedAt: "2026-12-08T00:00:00Z",
    },
    app: {
      skills: coach.skills as never,
      customSkills: [],
      eventPreferences: [],
      hasDriversLicense: null,
      trainingProgress: null,
      workshopTrained: coach.stage === "none" || coach.stage === "cohort" ? false : true,
      coachOnCallTrained: coach.assignments > 5,
      availability: availability(coach.weekends, coach.days),
      photo: null,
      experience: coach.experience,
      stamina: coach.stamina,
      achievements: [],
      updatedAt: "2026-12-08T00:00:00Z",
    },
  },
  allocation: {
    completedTrainingStage: coach.stage,
    canTrain: coach.canTrain,
    wantsToTrain: coach.wantsToTrain,
    languages: coach.languages,
    requestedEventIds: [],
  },
}));

const eventBase = {
  league: "Major League Hacking",
  assignmentCategory: "member" as const,
  drivingRequired: false,
  travelCostTier: 3 as const,
  travelEase: 3 as const,
  language: "en",
  requests: {},
};

export const demoEvents: MlhEvent[] = [
  {
    ...eventBase,
    id: "m-1",
    name: "HackMIT",
    leaguePriority: 1,
    city: "Boston",
    country: "USA",
    airport: "BOS",
    lat: 42.36,
    lng: -71.06,
    startDate: "2027-01-15",
    endDate: "2027-01-17",
    timezone: "America/New_York",
    startsAt: "2027-01-15T18:00:00-05:00",
    endsAt: "2027-01-17T15:00:00-05:00",
    organizerArrivalAt: "2027-01-15T14:00:00-05:00",
    attendees: 900,
    staffRequired: 2,
    requests: { hardwareExpertise: true },
  },
  {
    ...eventBase,
    id: "m-2",
    name: "Quebec Code Jam",
    leaguePriority: 2,
    city: "Montreal",
    country: "Canada",
    airport: "YUL",
    lat: 45.47,
    lng: -73.74,
    startDate: "2027-01-15",
    endDate: "2027-01-17",
    timezone: "America/Toronto",
    startsAt: "2027-01-15T17:00:00-05:00",
    endsAt: "2027-01-17T14:00:00-05:00",
    organizerArrivalAt: "2027-01-15T11:00:00-05:00",
    attendees: 320,
    staffRequired: 2,
    trainingType: "paired",
    language: "fr",
  },
  {
    ...eventBase,
    id: "m-3",
    name: "Hack the North",
    leaguePriority: 1,
    city: "Waterloo",
    country: "Canada",
    airport: "YYZ",
    lat: 43.47,
    lng: -80.54,
    startDate: "2027-01-22",
    endDate: "2027-01-24",
    timezone: "America/Toronto",
    startsAt: "2027-01-22T18:00:00-05:00",
    endsAt: "2027-01-24T15:00:00-05:00",
    organizerArrivalAt: "2027-01-22T12:00:00-05:00",
    attendees: 1000,
    staffRequired: 2,
  },
  {
    ...eventBase,
    id: "m-4",
    name: "Glasgow Hack",
    leaguePriority: 3,
    city: "Glasgow",
    country: "UK",
    airport: "GLA",
    lat: 55.87,
    lng: -4.25,
    startDate: "2027-01-22",
    endDate: "2027-01-24",
    timezone: "Europe/London",
    startsAt: "2027-01-22T17:00:00+00:00",
    endsAt: "2027-01-24T14:00:00+00:00",
    organizerArrivalAt: "2027-01-22T11:00:00+00:00",
    attendees: 280,
    staffRequired: 2,
    trainingType: "debut",
  },
  {
    ...eventBase,
    id: "m-10",
    name: "Dublin Dash",
    leaguePriority: 3,
    city: "Dublin",
    country: "Ireland",
    airport: "DUB",
    lat: 53.42,
    lng: -6.27,
    startDate: "2027-01-22",
    endDate: "2027-01-24",
    timezone: "Europe/Dublin",
    startsAt: "2027-01-22T17:00:00+00:00",
    endsAt: "2027-01-24T14:00:00+00:00",
    organizerArrivalAt: "2027-01-22T11:00:00+00:00",
    attendees: 850,
    staffRequired: 1,
  },
  {
    ...eventBase,
    id: "m-5",
    name: "Cohort 12 Training",
    leaguePriority: 4,
    city: "Madrid",
    country: "Spain",
    airport: "MAD",
    lat: 40.47,
    lng: -3.56,
    startDate: "2027-01-09",
    endDate: "2027-01-10",
    timezone: "Europe/Madrid",
    startsAt: "2027-01-09T17:00:00+01:00",
    endsAt: "2027-01-10T14:00:00+01:00",
    organizerArrivalAt: "2027-01-09T11:00:00+01:00",
    attendees: 210,
    staffRequired: 1,
    trainingType: "cohort",
  },
  {
    ...eventBase,
    id: "m-6",
    name: "Austin Throwdown",
    leaguePriority: 4,
    city: "Austin",
    country: "USA",
    airport: "AUS",
    lat: 30.19,
    lng: -97.67,
    startDate: "2027-01-08",
    endDate: "2027-01-10",
    timezone: "America/Chicago",
    startsAt: "2027-01-08T18:00:00-06:00",
    endsAt: "2027-01-10T15:00:00-06:00",
    organizerArrivalAt: "2027-01-08T12:00:00-06:00",
    attendees: 240,
    staffRequired: 1,
  },
  {
    ...eventBase,
    id: "m-11",
    name: "Belfast Blitz",
    leaguePriority: 2,
    city: "Belfast",
    country: "UK",
    airport: "DUB",
    lat: 54.6,
    lng: -5.93,
    startDate: "2027-01-29",
    endDate: "2027-01-31",
    timezone: "Europe/London",
    startsAt: "2027-01-29T17:00:00+00:00",
    endsAt: "2027-01-31T14:00:00+00:00",
    organizerArrivalAt: "2027-01-29T11:00:00+00:00",
    attendees: 900,
    staffRequired: 1,
  },
  {
    ...eventBase,
    id: "m-7",
    name: "Seattle Startup Jam",
    leaguePriority: 3,
    city: "Seattle",
    country: "USA",
    airport: "SEA",
    lat: 47.45,
    lng: -122.31,
    startDate: "2027-01-29",
    endDate: "2027-01-31",
    timezone: "America/Los_Angeles",
    startsAt: "2027-01-29T18:00:00-08:00",
    endsAt: "2027-01-31T15:00:00-08:00",
    organizerArrivalAt: "2027-01-29T12:00:00-08:00",
    attendees: 400,
    staffRequired: 1,
  },
  {
    ...eventBase,
    id: "m-8",
    name: "Titanic Hack",
    leaguePriority: 2,
    city: "Belfast",
    country: "UK",
    airport: "DUB",
    lat: 54.6,
    lng: -5.93,
    startDate: "2027-01-29",
    endDate: "2027-01-31",
    timezone: "Europe/London",
    startsAt: "2027-01-29T17:00:00+00:00",
    endsAt: "2027-01-31T14:00:00+00:00",
    organizerArrivalAt: "2027-01-29T11:00:00+00:00",
    attendees: 850,
    staffRequired: 2,
  },
  {
    ...eventBase,
    id: "m-9",
    name: "Berlin Bits",
    leaguePriority: 5,
    city: "Berlin",
    country: "Germany",
    airport: "BER",
    lat: 52.52,
    lng: 13.4,
    startDate: "2027-01-29",
    endDate: "2027-01-31",
    timezone: "Europe/Berlin",
    startsAt: "2027-01-29T17:00:00+01:00",
    endsAt: "2027-01-31T14:00:00+01:00",
    organizerArrivalAt: "2027-01-29T11:00:00+01:00",
    attendees: 180,
    staffRequired: 1,
  },
  {
    ...eventBase,
    id: "m-12",
    name: "Tokyo Hackfest",
    leaguePriority: 2,
    city: "Tokyo",
    country: "Japan",
    airport: "HND",
    lat: 35.68,
    lng: 139.77,
    startDate: "2027-01-15",
    endDate: "2027-01-17",
    timezone: "Asia/Tokyo",
    startsAt: "2027-01-15T17:00:00+09:00",
    endsAt: "2027-01-17T14:00:00+09:00",
    organizerArrivalAt: "2027-01-15T11:00:00+09:00",
    attendees: 280,
    staffRequired: 1,
  },
];

/**
 * The same coaChes, with their availability moved onto another month's weekends.
 * Their January pattern (who can do which weekend) is what makes the demo show
 * every state, so another month keeps the pattern by weekend order instead of
 * ending up with nobody available at all.
 */
export function coachesForMonth(month: string): AllocationCoach[] {
  if (month === DEMO_MONTH) return demoCoaches;
  const fridays = weekendsOf(month);
  if (!fridays.length) return demoCoaches;
  const januaryFridays = weekendsOf(DEMO_MONTH);
  return demoCoaches.map((coach) => ({
    ...coach,
    profile: {
      ...coach.profile,
      app: {
        ...coach.profile.app,
        availability: coach.profile.app.availability.map((submission) => {
          const ordinal = januaryFridays.indexOf(submission.weekendStart);
          const target = fridays[Math.min(Math.max(ordinal, 0), fridays.length - 1)];
          return { ...submission, weekendStart: target };
        }),
      },
    },
  }));
}

/** Names and places for months other than the curated January demo. */
const EXTRA_VENUES: [string, string, string, string, number][] = [
  ["Lagos Build Weekend", "Lagos", "Nigeria", "LOS", 260],
  ["Oslo Student Hack", "Oslo", "Norway", "OSL", 190],
  ["Lisbon Launch", "Lisbon", "Portugal", "LIS", 320],
  ["Toronto Trailmix", "Toronto", "Canada", "YYZ", 700],
  ["Austin Byte Bash", "Austin", "USA", "AUS", 240],
  ["Nairobi Night Hack", "Nairobi", "Kenya", "NBO", 210],
  ["Warsaw Winter Jam", "Warsaw", "Poland", "WAW", 380],
  ["Seattle Swarm", "Seattle", "USA", "SEA", 460],
  ["Madrid Makers", "Madrid", "Spain", "MAD", 300],
  ["Dublin Debug Days", "Dublin", "Ireland", "DUB", 280],
];

function weekendsOf(month: string): string[] {
  const [year, index] = month.split("-").map(Number);
  const fridays: string[] = [];
  const cursor = new Date(Date.UTC(year, index - 1, 1));
  while (cursor.getUTCMonth() === index - 1) {
    if (cursor.getUTCDay() === 5) fridays.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return fridays;
}

function plusDays(date: string, days: number): string {
  const at = new Date(`${date}T00:00:00Z`);
  at.setUTCDate(at.getUTCDate() + days);
  return at.toISOString().slice(0, 10);
}

/**
 * A month of events for the demo. January is the hand-shaped set that shows every
 * state; any other month gets a deterministic set with the same spread, so the
 * timeframe picker always has something to bring in.
 */
export function eventsForMonth(month: string): MlhEvent[] {
  if (month === DEMO_MONTH) return demoEvents;
  const fridays = weekendsOf(month);
  if (!fridays.length) return [];

  const seed = [...month].reduce((total, char) => total + char.charCodeAt(0), 0);
  const events: MlhEvent[] = [];

  fridays.forEach((friday, weekend) => {
    const perWeekend = weekend === 0 ? 3 : 2;
    for (let slot = 0; slot < perWeekend; slot += 1) {
      const index = (seed + weekend * 3 + slot) % EXTRA_VENUES.length;
      const [name, city, country, airport, attendees] = EXTRA_VENUES[index];
      const startDate = friday;
      const endDate = plusDays(friday, 2);
      events.push({
        ...eventBase,
        id: `${month}-e${weekend}-${slot}`,
        name,
        leaguePriority: ((index + weekend + slot) % 5) + 1 === 1 ? 1 : (((index + weekend + slot) % 5) + 1) as 1 | 2 | 3 | 4 | 5,
        city,
        country,
        airport,
        lat: 0,
        lng: 0,
        startDate,
        endDate,
        timezone: "UTC",
        startsAt: `${startDate}T17:00:00+00:00`,
        endsAt: `${endDate}T14:00:00+00:00`,
        organizerArrivalAt: `${startDate}T11:00:00+00:00`,
        attendees,
        staffRequired: attendees >= 750 ? 2 : 1,
        ...(weekend === 1 && slot === 0 ? { trainingType: "paired" as const } : {}),
      });
    }
  });

  return events;
}
