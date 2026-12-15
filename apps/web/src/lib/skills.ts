import type { CoachSkill } from "@coach-quest/shared";

export const SKILL_OPTIONS: { key: CoachSkill; label: string }[] = [
  { key: "hardware", label: "Hardware" },
  { key: "web", label: "Web" },
  { key: "ml", label: "ML" },
  { key: "mobile", label: "Mobile" },
  { key: "data", label: "Data" },
  { key: "design", label: "Design" },
  { key: "game-dev", label: "Games" },
  { key: "cloud", label: "Cloud" },
];

export function skillLabel(skill: CoachSkill): string {
  return SKILL_OPTIONS.find((option) => option.key === skill)?.label ?? skill;
}
