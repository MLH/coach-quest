import type { CoachClass, StaffingRecord } from "./coach-profile";

/** XP needed to have reached `level` (level 1 starts at 0 XP). */
export const LEVEL_STEP = 500;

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
  return { level, intoLevel, neededForNext: LEVEL_STEP, ratio: Math.min(1, intoLevel / LEVEL_STEP) };
}

export const SENIOR_EVENT_COUNT = 10;

/** CLASS row on the trainer card. */
export function coachClass(eventsCompleted: number): CoachClass {
  if (eventsCompleted >= SENIOR_EVENT_COUNT) return "Senior";
  if (eventsCompleted >= 1) return "Coach";
  return "Rookie";
}

export type StaminaBand = "fresh" | "steady" | "worn" | "spent";

export function staminaBand(stamina: number): StaminaBand {
  if (stamina >= 75) return "fresh";
  if (stamina >= 50) return "steady";
  if (stamina >= 25) return "worn";
  return "spent";
}

export const STAMINA_COPY: Record<StaminaBand, string> = {
  fresh: "Fresh — ready for a heavy month",
  steady: "Steady — one more event is comfortable",
  worn: "Worn — pair with rest weekends",
  spent: "Spent — needs a break before staffing",
};

/** "Favorite event type" on the card: the league they staff most, else a preference. */
export function favoriteEventType(history: StaffingRecord[], preferences: string[]): string {
  const counts = new Map<string, number>();
  for (const record of history) {
    if (!record.league) continue;
    counts.set(record.league, (counts.get(record.league) ?? 0) + 1);
  }
  const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  return best?.[0] ?? preferences[0] ?? "";
}
