/**
 * Coach profile contract.
 *
 * The profile is split in two on purpose:
 *
 * - `zoho` is a read-only mirror of what the Hackathons app in Zoho Creator owns
 *   (workspace `mlhacks`, forms `Staff`, `Member_Event_Assignments`,
 *   `Availability`). A sync rewrites it wholesale on every run, so nothing in
 *   Coach Quest may edit it. Event staffing history and onboarding state live
 *   here and are never copied into Coach Quest storage.
 * - `app` is what Coach Quest owns: trainer-card personality, preferences the
 *   matching engine scores on, and gamification state.
 *
 * Keeping the halves as separate objects means a field's owner is visible in the
 * type, not in a per-field flag that can drift.
 */

export interface ZohoRef {
  id: string;
  label: string;
}

export type AvailabilityStatus =
  | "full" // Friday – Sunday
  | "saturday-sunday"
  | "if-needed"
  | "unavailable";

export interface AvailabilityWindow {
  id: string;
  weekendStart: string; // ISO date
  weekendEnd: string; // ISO date
  status: AvailabilityStatus;
  earliestDeparture: string | null; // ISO datetime
  latestArrival: string | null; // ISO datetime
  requirements: string;
}

export interface StaffingRecord {
  assignmentId: string;
  eventId: string;
  eventName: string;
  league: string;
  startDate: string;
  endDate: string;
  hackathonType: string;
  attendeeEstimate: number | null;
  role: string; // assignment Type, e.g. "Coach", "Event Staff"
  lead: boolean;
  acknowledged: boolean;
  travelDueDate: string | null;
  notes: string;
  /** Sponsor/prize categories staffed at that event. */
  partners: string[];
}

export type OnboardingGroup =
  | "program"
  | "paperwork"
  | "systems"
  | "swag";

export interface OnboardingItem {
  /** Zoho field link name, stable across syncs. */
  key: string;
  label: string;
  group: OnboardingGroup;
  /** null when the Zoho report view does not expose the field — unknown, not false. */
  done: boolean | null;
}

export interface ZohoCoachProfile {
  /** Zoho Staff record ID (also the Coach Quest profile id). */
  recordId: string;
  displayName: string;
  firstName: string;
  lastName: string;
  preferredName: string;
  staffType: string; // Staff.Type — "Coach" for everyone in this collection
  staffTypes: string[]; // Staff.Types
  league: string;
  pricing: string;
  active: boolean;
  startDate: string | null;
  endDate: string | null;

  contact: {
    email: string;
    phone: string;
    addressCity: string;
    addressRegion: string;
    addressCountry: string;
  };

  travel: {
    startingLocation: string;
    preferredAirport: string;
    country: string;
    sharesHotelRooms: boolean | null;
    dietaryRestrictions: string;
    passportIssuingCountry: string;
    passportExpiresAt: string | null;
  };

  links: {
    githubUrl: string;
    twitterUrl: string;
    calendlySlug: string;
    preEventCallLink: string;
    editablePermalink: string;
  };

  education: {
    school: string;
    major: string;
    expectedGraduationDate: string | null;
  };

  training: {
    geminiDemoStatus: string;
    geminiDemoUpdatedAt: string | null;
  };

  /** Milestones the coaCh programme tracks per person. */
  milestones: {
    debutEvent: string;
    firstSoloEvent: string;
    pairedEvent: string;
    cohortEvent: string;
  };

  metrics: {
    monthsInProgram: number | null;
    assignments: number;
    activityRatio: number | null;
    activityRatioLastYear: number | null;
    lastAssignmentDate: string | null;
    monthsSinceLastAssignment: number | null;
  };

  onboarding: OnboardingItem[];
  availability: AvailabilityWindow[];
  staffingHistory: StaffingRecord[];

  syncedAt: string;
}

export type CoachSkill =
  | "hardware"
  | "web"
  | "ml"
  | "mobile"
  | "data"
  | "design"
  | "game-dev"
  | "cloud";

export interface Achievement {
  key: string;
  label: string;
  description: string;
  earnedAt: string | null;
}

export interface CoachAppState {
  /* Trainer card */
  pronouns: string;
  avatarEmoji: string;
  headline: string;
  bio: string;
  /* Matching inputs */
  skills: CoachSkill[];
  eventPreferences: string[];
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
 * Local edits live here until `apps/api` exists. Nothing in this shape duplicates
 * Zoho-owned data: it is only the editable half of the profile.
 */
export type CoachProfileEdits = Partial<CoachAppState>;
