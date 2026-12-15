// Normalizes inputs into what the rules need: people, events, availability.
import type {
  AllocationCoach,
  AllocationStaffType,
  MlhEvent,
  TrainingStage,
} from "@coach-quest/shared";
import { defaultRuleConfig, type RuleConfig } from "./config";
import { addDays, weekday } from "./time";
import { mockTravelEstimator, type TravelEstimator } from "./travel";

/**
 * Same shape as `AvailabilitySubmission` (coach-profile.ts). The engine reads
 * `profile.app.availability` by default; `AllocationRunInput.availability`
 * can override it (e.g. for what-if runs or tests).
 */
export type AvailabilityDayInput = "fri" | "sat" | "sun" | "mon";
export type HomeByInput = { mode: "flexible" } | { mode: "time"; time: string; timeZone: string };
export interface AvailabilityInput {
  weekendStart: string; // Friday, ISO date
  days: AvailabilityDayInput[];
  /** null/absent = not answered yet: treated as flexible and flagged (1.9). */
  homeBy?: HomeByInput | null;
}

export interface AllocationRunInput {
  /** Month being allocated, "YYYY-MM" (RULES.md 0.2). */
  targetMonth: string;
  /** ISO date the run happens. */
  runDate: string;
  coaches: AllocationCoach[];
  events: MlhEvent[];
  /** Optional override by coaCh id (profile.id); defaults to profile.app.availability. */
  availability?: Record<string, AvailabilityInput[]>;
  config?: Partial<RuleConfig>;
  /**
   * Assignments that already exist outside this run (e.g. other events on the
   * admin board). They block those weekends and count toward the monthly cap.
   */
  commitments?: Commitment[];
}

export interface Commitment {
  coachId: string;
  eventId: string;
  /** Friday of the committed weekend. */
  friday: string;
}

export type WeekendKind = "3-day" | "2-day";

export interface Person {
  id: string;
  name: string;
  staffType: AllocationStaffType;
  active: boolean;
  homeAirport: string;
  eventsCompleted: number;
  experience: number;
  stamina: number; // 0-100
  monthsSinceLast: number | null;
  stage: TrainingStage;
  canTrain: boolean;
  wantsToTrain: boolean;
  languages: string[];
  skills: string[];
  requestedEventIds: string[];
  hasLicense: boolean | null;
  workshopTrained: boolean | null;
  cocTrained: boolean | null;
  availability: AvailabilityInput[];
  source: AllocationCoach;
}

export interface EventInfo {
  event: MlhEvent;
  /** Friday of the event weekend; null if dates are non-standard. */
  friday: string | null;
  kind: WeekendKind | null;
}

export interface Context {
  input: AllocationRunInput;
  config: RuleConfig;
  travel: TravelEstimator;
  people: Person[];
  byId: Map<string, Person>;
}

export function normalizeStaffType(zohoType: string): AllocationStaffType {
  return /event\s*staff|full[\s-]*time/i.test(zohoType) ? "event_staff" : "coach";
}

/**
 * Training stage: the recorded stage, or when not recorded, "first_solo" for
 * anyone with completed events and "none" otherwise.
 */
export function inferStage(coach: AllocationCoach): TrainingStage {
  const recorded = coach.allocation.completedTrainingStage;
  if (recorded) return recorded;
  return coach.profile.zoho.metrics.assignments > 0 ? "first_solo" : "none";
}

export function toPerson(coach: AllocationCoach, availability: AvailabilityInput[] = []): Person {
  const { zoho, app } = coach.profile;
  return {
    id: coach.profile.id,
    name: zoho.preferredName || zoho.displayName,
    staffType: normalizeStaffType(zoho.staffType),
    active: zoho.active !== false,
    homeAirport: zoho.preferredAirport,
    eventsCompleted: zoho.metrics.assignments,
    experience: app.experience,
    stamina: app.stamina,
    monthsSinceLast: zoho.metrics.monthsSinceLastAssignment,
    stage: inferStage(coach),
    canTrain: coach.allocation.canTrain === true,
    wantsToTrain: coach.allocation.wantsToTrain === true,
    languages: coach.allocation.languages,
    skills: app.skills,
    requestedEventIds: coach.allocation.requestedEventIds,
    hasLicense: app.hasDriversLicense,
    workshopTrained: app.workshopTrained,
    cocTrained: app.coachOnCallTrained,
    availability,
    source: coach,
  };
}

/** Fri start + Sun end = 3-day; Sat start + Sun end = 2-day; else non-standard. */
export function eventInfo(event: MlhEvent): EventInfo {
  const day = weekday(event.startDate);
  if (day === 5 && event.endDate === addDays(event.startDate, 2)) {
    return { event, friday: event.startDate, kind: "3-day" };
  }
  if (day === 6 && event.endDate === addDays(event.startDate, 1)) {
    return { event, friday: addDays(event.startDate, -1), kind: "2-day" };
  }
  return { event, friday: null, kind: null };
}

export function buildContext(input: AllocationRunInput, travel: TravelEstimator = mockTravelEstimator): Context {
  const config: RuleConfig = { ...defaultRuleConfig, ...input.config };
  const people = input.coaches.map((c) =>
    toPerson(c, input.availability?.[c.profile.id] ?? c.profile.app.availability ?? []),
  );
  return { input, config, travel, people, byId: new Map(people.map((p) => [p.id, p])) };
}

export function weekendAvailability(person: Person, friday: string): AvailabilityInput | undefined {
  return person.availability.find((a) => a.weekendStart === friday);
}

export function isConfident(person: Person, config: RuleConfig): boolean {
  return person.eventsCompleted >= config.confidentCoachEvents;
}
