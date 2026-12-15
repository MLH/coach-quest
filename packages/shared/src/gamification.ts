import type { CoachProfile } from "./coach-profile";

/** XP needed to have reached `level` (level 1 starts at 0 XP). */
const LEVEL_STEP = 500;

export function coachLevel(experience: number): number {
  return Math.max(1, Math.floor(experience / LEVEL_STEP) + 1);
}

export interface LevelProgress {
  level: number;
  intoLevel: number;
  neededForNext: number;
  ratio: number; // 0-1
}

export function levelProgress(experience: number): LevelProgress {
  const level = coachLevel(experience);
  const intoLevel = experience - (level - 1) * LEVEL_STEP;
  return {
    level,
    intoLevel,
    neededForNext: LEVEL_STEP,
    ratio: Math.min(1, intoLevel / LEVEL_STEP),
  };
}

export type StaminaBand = "fresh" | "steady" | "worn" | "spent";

export function staminaBand(stamina: number): StaminaBand {
  if (stamina >= 75) return "fresh";
  if (stamina >= 50) return "steady";
  if (stamina >= 25) return "worn";
  return "spent";
}

export const SENIOR_EVENT_COUNT = 10;

export function isSenior(profile: CoachProfile): boolean {
  return profile.zoho.metrics.assignments >= SENIOR_EVENT_COUNT;
}

/** Weekly availability as a compact label, e.g. "Fri–Sun" or "Sat–Sun". */
export function availabilityLabel(status: string): string {
  switch (status) {
    case "full":
      return "Fri–Sun";
    case "saturday-sunday":
      return "Sat–Sun";
    case "if-needed":
      return "If needed";
    case "unavailable":
      return "Unavailable";
    default:
      return status;
  }
}
