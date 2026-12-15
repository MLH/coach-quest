import type { CoachSkill } from "@coach-quest/shared";

export const SKILL_OPTIONS: { key: CoachSkill; label: string }[] = [
  { key: "hardware", label: "Hardware" },
  { key: "web", label: "Web" },
  { key: "ml", label: "ML" },
  { key: "ai", label: "AI" },
  { key: "mobile", label: "Mobile" },
  { key: "data", label: "Data" },
  { key: "design", label: "Design" },
  { key: "game-dev", label: "Games" },
  { key: "cloud", label: "Cloud" },
];

/** How many skills a coaCh may type themselves. */
export const MAX_CUSTOM_SKILLS = 3;

const CUSTOM_SKILL_MAX_LENGTH = 24;

export function skillLabel(skill: CoachSkill): string {
  return SKILL_OPTIONS.find((option) => option.key === skill)?.label ?? skill;
}

/**
 * Why a typed skill cannot be added, or null when it can. Checked against the
 * fixed list too, so "AI" or "Design" cannot arrive twice under a second spelling.
 */
export function customSkillError(existing: string[], value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return "Type a skill first.";
  if (trimmed.length > CUSTOM_SKILL_MAX_LENGTH) return `Keep it under ${CUSTOM_SKILL_MAX_LENGTH} characters.`;
  if (existing.length >= MAX_CUSTOM_SKILLS) return `You can add ${MAX_CUSTOM_SKILLS} skills of your own.`;
  const taken = [...SKILL_OPTIONS.map((option) => option.label), ...existing].some(
    (skill) => skill.toLowerCase() === trimmed.toLowerCase(),
  );
  return taken ? `"${trimmed}" is already on the list.` : null;
}
