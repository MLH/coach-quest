// @coach-quest/matching: pure TypeScript allocation engine (no UI/DB deps).
// Rules: ../RULES.md

export { runAllocation, type AllocationDeps } from "./solver";
export {
  buildContext,
  eventInfo,
  inferStage,
  normalizeStaffType,
  toPerson,
  type AllocationRunInput,
  type AvailabilityDayInput,
  type AvailabilityInput,
  type Commitment,
  type Context,
  type EventInfo,
  type HomeByInput,
  type Person,
} from "./context";
export { checkEligibility, type Assignment, type EligibilityResult } from "./eligibility";
export { scorePair, type PairScore } from "./scoring";
export { confirmationNote } from "./notes";
export { mockTravelEstimator, type TravelEstimate, type TravelEstimator } from "./travel";
export { defaultRuleConfig, type RuleConfig } from "./config";
export {
  createGeminiClient,
  geminiConfigFromEnv,
  type GeminiConfig,
  type LlmClient,
} from "./llm/client";
