import type { CoachSkill } from "@coach-quest/shared";

const SKILLS: { key: CoachSkill; label: string }[] = [
  { key: "hardware", label: "Hardware" },
  { key: "web", label: "Web" },
  { key: "ml", label: "ML / AI" },
  { key: "mobile", label: "Mobile" },
  { key: "data", label: "Data" },
  { key: "design", label: "Design" },
  { key: "game-dev", label: "Game dev" },
  { key: "cloud", label: "Cloud" },
];

interface SkillPickerProps {
  selected: CoachSkill[];
  editing: boolean;
  onChange: (skills: CoachSkill[]) => void;
}

export function SkillPicker({ selected, editing, onChange }: SkillPickerProps) {
  const toggle = (skill: CoachSkill) => {
    onChange(selected.includes(skill) ? selected.filter((s) => s !== skill) : [...selected, skill]);
  };

  if (!editing) {
    if (selected.length === 0) return <p className="text-sm text-ink-faint italic">No skills tagged yet</p>;
    return (
      <ul className="flex flex-wrap gap-1.5">
        {selected.map((skill) => (
          <li
            key={skill}
            className="rounded-full border border-mlh-blue/50 bg-mlh-blue/20 px-2.5 py-1 text-xs font-semibold text-ink"
          >
            {SKILLS.find((s) => s.key === skill)?.label ?? skill}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <ul className="flex flex-wrap gap-1.5">
      {SKILLS.map((skill) => {
        const active = selected.includes(skill.key);
        return (
          <li key={skill.key}>
            <button
              type="button"
              aria-pressed={active}
              onClick={() => toggle(skill.key)}
              className={`focus-ring rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                active
                  ? "border-mlh-yellow bg-mlh-yellow/20 text-mlh-yellow"
                  : "border-line text-ink-muted hover:border-ink-faint hover:text-ink"
              }`}
            >
              {skill.label}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
