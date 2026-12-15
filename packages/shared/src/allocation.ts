/**
 * Allocation contract: what the matching engine reads beyond the coaCh profile,
 * and what it returns for the admin board. Rules: packages/matching/RULES.md.
 *
 * Deliberately does not edit coach-profile.ts. The extra per-coaCh inputs live in
 * `CoachAllocationProfile` until we agree whether they fold into `CoachAppState`.
 * Availability and "home by" come from Ro's `AvailabilitySubmission` (PR #2).
 */
import type { CoachProfile } from "./coach-profile";
import type { ScoreBreakdown, TrainingEventType } from "./types";

/** Engine-normalized from Zoho `staffType` ("Coach" / "Event Staff"). */
export type AllocationStaffType = "coach" | "event_staff";

/** Training stages, completed strictly in this order. "first_solo" = fully trained. */
export type TrainingStage = "none" | "cohort" | "paired" | "debut" | "first_solo";

/** Allocation-only inputs. `null` = not recorded, matching coach-profile.ts. */
export interface CoachAllocationProfile {
  completedTrainingStage: TrainingStage | null;
  /** Admin-set: suitable to lead or shadow paired and debut training. */
  canTrain: boolean | null;
  /** The coaCh asked to take on training events. */
  wantsToTrain: boolean | null;
  languages: string[];
  /** Events this person asked to staff (mainly Event Staff). */
  requestedEventIds: string[];
}

export interface AllocationCoach {
  profile: CoachProfile;
  allocation: CoachAllocationProfile;
}

// ---- Engine output ----

export type AllocationFlagCode =
  | "deadline_missing_assumed_flexible"
  | "return_after_deadline"
  | "over_monthly_cap"
  | "workshop_training_pending"
  | "consecutive_weekend"
  | "no_driver"
  | "understaffed"
  | "unstaffed"
  | "tie_needs_admin"
  | "training_conflict"
  | "staff_count_mismatch"
  | "admin_override"
  | "llm_unavailable";

export interface AllocationFlag {
  code: AllocationFlagCode;
  message: string;
  eventId?: string;
  coachId?: string;
}

export type SlotRole = "staff" | "trainer" | "trainee";

export interface CandidateScore {
  coachId: string;
  scores: ScoreBreakdown;
  /** Gemini adjustment applied on top of the deterministic total (bounded). */
  llmAdjustment?: number;
  /** Plain-language explanation for admins. */
  explanation: string;
}

export interface SlotProposal {
  role: SlotRole;
  /** Zoho lead marker: senior on paired, trainee on debut, else most experienced (RULES.md 5.10). */
  lead: boolean;
  coachId: string | null; // null = could not fill
  score?: CandidateScore;
  /** Ranked alternatives for admin override. */
  alternatives: CandidateScore[];
}

export interface EventProposal {
  eventId: string;
  slots: SlotProposal[];
  /**
   * Assignment confirmation note for 2-person events (RULES.md 5.11): partner,
   * who leads and why, and a reminder to book the same hotel. Absent for solo events.
   */
  confirmationNote?: string;
  flags: AllocationFlag[];
}

/** Same-priority conflict handed to the admin with two candidate solutions. */
export interface TieDecision {
  eventIds: string[];
  options: [EventProposal[], EventProposal[]];
  explanation: string;
}

export interface TrainingSuggestion {
  traineeId: string;
  stage: TrainingEventType;
  eventId: string;
  trainerId?: string; // not needed for cohort (Event Staff lead)
  explanation: string;
}

export interface AllocationRunResult {
  targetMonth: string; // "YYYY-MM"
  runDate: string; // ISO date
  proposals: EventProposal[];
  ties: TieDecision[];
  trainingSuggestions: TrainingSuggestion[];
  flags: AllocationFlag[];
}
