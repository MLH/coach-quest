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
  eventPreferences: string[];
  hasDriversLicense: boolean | null;
  /* Progress shown on the card */
  trainingProgress: number | null; // 0-100
  workshopTrained: boolean | null;
  coachOnCallTrained: boolean | null;
  /* Gamification */
  experience: number;
  stamina: number;
  achievements: Achievement[];
  updatedAt: string;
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
  Pick<CoachAppState, "skills" | "eventPreferences" | "hasDriversLicense">
>;
