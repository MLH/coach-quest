import type { Coach, MlhEvent, ScoreBreakdown } from "@coach-quest/shared";

// Bea: implement real scoring here. Keep this module pure (no UI/DB deps).
export function scorePair(_coach: Coach, _event: MlhEvent): ScoreBreakdown {
  return { allocation: 0, travel: 0, eligibility: 0, total: 0 };
}
