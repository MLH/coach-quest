import type {
  AllocationCoach,
  AllocationRunResult,
  MlhEvent,
  ScoreBreakdown,
} from "@coach-quest/shared";
import { defaultRuleConfig, type RuleConfig } from "./config";
import type { LlmClient } from "./llm/client";

export { defaultRuleConfig, type RuleConfig } from "./config";
export {
  createGeminiClient,
  geminiConfigFromEnv,
  type GeminiConfig,
  type LlmClient,
} from "./llm/client";

// Pure, deterministic engine (no UI/DB deps). Rules: ../RULES.md

export interface AllocationRunInput {
  /** Month being allocated, "YYYY-MM" (runs ~1 month ahead, RULES.md 0.2). */
  targetMonth: string;
  /** ISO date the run happens; used for stamina, fairness, training deadlines. */
  runDate: string;
  /** Ro's CoachProfile plus allocation-only inputs. Availability: profile.app.availability (PR #2). */
  coaches: AllocationCoach[];
  events: MlhEvent[];
  config?: Partial<RuleConfig>;
}

export interface AllocationDeps {
  /** Optional; without it the engine uses deterministic ranking and flags llm_unavailable. */
  llm?: LlmClient;
}

export interface EligibilityResult {
  eligible: boolean;
  /** Hard rules that failed (ids from RULES.md, e.g. "1.2"). */
  failedRules: string[];
}

// TODO: hard filters (RULES.md §1-4)
export function checkEligibility(_coach: AllocationCoach, _event: MlhEvent, _input: AllocationRunInput): EligibilityResult {
  return { eligible: true, failedRules: [] };
}

// TODO: deterministic scoring (RULES.md §1, §3, §4, §6)
export function scorePair(_coach: AllocationCoach, _event: MlhEvent): ScoreBreakdown {
  return { allocation: 0, travel: 0, eligibility: 0, total: 0 };
}

/**
 * Full monthly run: filter → score → (Gemini re-rank) → solve → pair → flag.
 * STUB: returns every member event in the target month as unstaffed so the UI
 * can render against the real output shape.
 */
export async function runAllocation(
  input: AllocationRunInput,
  _deps: AllocationDeps = {},
): Promise<AllocationRunResult> {
  const _config: RuleConfig = { ...defaultRuleConfig, ...input.config };
  const events = input.events.filter(
    (e) => e.assignmentCategory === "member" && e.startDate.startsWith(input.targetMonth),
  );
  return {
    targetMonth: input.targetMonth,
    runDate: input.runDate,
    proposals: events.map((e) => ({
      eventId: e.id,
      slots: Array.from({ length: e.staffRequired }, () => ({
        role: "staff" as const,
        lead: false,
        coachId: null,
        alternatives: [],
      })),
      flags: [{ code: "unstaffed", message: "Engine not implemented yet", eventId: e.id }],
    })),
    ties: [],
    trainingSuggestions: [],
    flags: [],
  };
}
