import type { EventPackStatus } from "./journey";

/**
 * Coach profile contract.
 *
 * The profile carries exactly the Coach Profile variables from the programme doc —
 * age, driver's licence, event preferences, location, home airport, skill set,
 * Calendly link, stamina bar and experience meter — plus the Zoho-written staffing
 * history. Nothing else: allocation-side variables (training progress, seniority,
 * last allocation date) are shown only as far as they answer "who is this coaCh".
 *
 * Two halves, so a field's owner is visible in the type:
 * - `zoho` is a read-only mirror of the Hackathons app in Zoho Creator
 *   (workspace `mlhacks`). A sync rewrites it; nothing here may edit it.
 * - `app` is Coach Quest's: the matching inputs and the gamification state.
 */

export type CoachClass = "Rookie" | "Coach" | "Senior";

export type CoachSkill =
  | "hardware"
  | "web"
  | "ml"
  | "ai"
  | "mobile"
  | "data"
  | "design"
  | "game-dev"
  | "cloud";

export interface StaffingRecord {
  assignmentId: string;
  eventId: string;
  eventName: string;
  league: string;
  startDate: string;
  endDate: string;
  hackathonType: string;
  attendeeEstimate: number | null;
  /** Assignment Type, e.g. "Coach". */
  role: string;
  lead: boolean;
  /** Sponsor/prize categories staffed at that event. */
  partners: string[];
  /**
   * Where the event is, taken from the hotel Zoho booked for that assignment:
   * the closest thing to an event location the reports carry today.
   */
  eventLocation: { city: string; region: string; country: string };
  /** Real latitude/longitude from the allocation import, when it has them. */
  eventCoordinates: { lat: number; lon: number } | null;
  /** Zoho says this assignment's travel is arranged, so the journey starts past it. */
  travelBooked?: boolean;
  /**
   * Where the event pack for this event has got to. Equipment ships from the MLH
   * store to the venue on its own, so it is tracked here rather than on the
   * coaCh's checklist.
   */
  eventPack?: EventPackStatus;
  /** How much of the pack's road it has covered, 0 to 1, when the sync knows. */
  eventPackProgress?: number;
  /** The carrier, tracking numbers and ship date, for the person chasing the box. */
  eventPackTracking?: {
    carrier: string | null;
    tracking: string[];
    shippedAt: string | null;
    shipments: number;
    shipped: number;
  } | null;
}

/** Cartoon art for the card, copied from the Zoho file fields by the sync. */
export interface CoachArt {
  cartoon: string | null;
  reference: string | null;
}

export type AvailabilityDay = "fri" | "sat" | "sun" | "mon";

/**
 * How the weekend ends for a coaCh: either they must be home by a local time, or
 * they are flexible. Kept per weekend because it changes with flights.
 */
export type HomeBy =
  | { mode: "flexible" }
  | { mode: "time"; time: string; timeZone: string };

export interface AvailabilitySubmission {
  /** The Friday of that weekend, ISO date. */
  weekendStart: string;
  days: AvailabilityDay[];
  /**
   * Null until the coaCh answers it — neither "flexible" nor a return time is
   * assumed, because guessing "flexible" would promise an open weekend they did
   * not agree to.
   */
  homeBy: HomeBy | null;
  note: string;
  submittedAt: string;
}

export interface ZohoCoachProfile {
  /** Zoho Staff record ID, also the Coach Quest profile id. */
  recordId: string;
  displayName: string;
  firstName: string;
  lastName: string;
  preferredName: string;
  staffType: string;
  league: string;
  active: boolean;
  /** Derived from the Zoho date of birth at sync time; null when absent. */
  age: number | null;
  location: {
    city: string;
    region: string;
    country: string;
  };
  preferredAirport: string;
  startingLocation: string;
  calendlySlug: string;
  /** Zoho `Debut_Hackathon`. */
  firstEvent: string;
  metrics: {
    assignments: number;
    lastAssignmentDate: string | null;
    monthsSinceLastAssignment: number | null;
  };
  staffingHistory: StaffingRecord[];
  art: CoachArt;
  syncedAt: string;
}

export interface Achievement {
  key: string;
  label: string;
  earnedAt: string | null;
}

/**
 * Coach-owned state. Fields Zoho does not track start as null — "not recorded" —
 * rather than a fabricated false or 0, and the card renders them as unset.
 */
export interface CoachAppState {
  /* Matching inputs */
  skills: CoachSkill[];
  /**
   * Skills the coaCh typed themselves, at most `MAX_CUSTOM_SKILLS`, kept apart
   * from `skills` so the fixed vocabulary stays closed for matching.
   */
  customSkills: string[];
  eventPreferences: string[];
  hasDriversLicense: boolean | null;
  /* Progress shown on the card */
  trainingProgress: number | null; // 0-100
  workshopTrained: boolean | null;
  coachOnCallTrained: boolean | null;
  /* Availability the coaCh submits each month */
  availability: AvailabilitySubmission[];
  /**
   * A photo the coaCh uploaded, as a downscaled data URL. Only used when Zoho has
   * no cartoon, since the cartoon is the card's art.
   */
  photo: string | null;
  /* Gamification */
  experience: number;
  stamina: number;
  achievements: Achievement[];
  updatedAt: string;
}

/**
 * One row of the admin rail. Deliberately narrow: a Full Time MLHer may browse
 * coaChes they staff, and does not need everyone's phone number to do it.
 */
/**
 * A coaCh's age as the profile shows it. Exact birthdays are not needed to run an
 * event, so the card reads "Under 21" for anyone 20 or younger; everyone else has
 * cleared the threshold and is shown as "21+".
 */
export function ageBand(age: number | null): string | null {
  if (age === null) return null;
  return age < 21 ? "Under 21" : "21+";
}

export interface CoachDirectoryEntry {
  id: string;
  displayName: string;
  preferredName: string;
  league: string;
  assignments: number;
  /** ISO country code, for placing their pin on the map. */
  countryCode: string;
  /** US state or Canadian province, when the record has one. */
  subdivision: string;
}

export interface CoachProfile {
  id: string;
  zoho: ZohoCoachProfile;
  app: CoachAppState;
}

export interface CoachProfileSnapshot {
  generatedAt: string;
  source: "zoho" | "synthetic";
  coaches: CoachProfile[];
}

/**
 * What a coaCh may change about themselves. Everything else on the card is Zoho's
 * or is derived, so it cannot be edited by construction rather than by convention.
 */
export type CoachProfileEdits = Partial<
  Pick<
    CoachAppState,
    "skills" | "customSkills" | "eventPreferences" | "hasDriversLicense" | "availability" | "photo"
  >
>;
