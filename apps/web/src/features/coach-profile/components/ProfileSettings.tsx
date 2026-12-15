import { useEffect, useState } from "react";
import type { CoachProfile, CoachProfileEdits, CoachSkill } from "@coach-quest/shared";
import { SKILL_OPTIONS } from "../../../lib/skills";

interface ProfileSettingsProps {
  profile: CoachProfile;
  leagueOptions: string[];
  onSave: (coachId: string, patch: CoachProfileEdits) => void;
}

function sameSet(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((item) => b.includes(item));
}

export function ProfileSettings({ profile, leagueOptions, onSave }: ProfileSettingsProps) {
  const [draft, setDraft] = useState<CoachProfileEdits>({});

  useEffect(() => {
    setDraft({});
  }, [profile.id]);

  const skills = draft.skills ?? profile.app.skills;
  const preferences = draft.eventPreferences ?? profile.app.eventPreferences;
  const licence = draft.hasDriversLicense === undefined ? profile.app.hasDriversLicense : draft.hasDriversLicense;

  const dirty =
    (draft.skills !== undefined && !sameSet(draft.skills, profile.app.skills)) ||
    (draft.eventPreferences !== undefined && !sameSet(draft.eventPreferences, profile.app.eventPreferences)) ||
    (draft.hasDriversLicense !== undefined && draft.hasDriversLicense !== profile.app.hasDriversLicense);

  const setSkills = (next: CoachSkill[]) =>
    setDraft((prev) => ({ ...prev, skills: next }));
  const toggleSkill = (skill: CoachSkill) =>
    setSkills(skills.includes(skill) ? skills.filter((item) => item !== skill) : [...skills, skill]);

  const togglePreference = (league: string) =>
    setDraft((prev) => ({
      ...prev,
      eventPreferences: preferences.includes(league)
        ? preferences.filter((item) => item !== league)
        : [...preferences, league],
    }));

  const options = [...new Set([...leagueOptions, ...preferences])].filter(Boolean);

  return (
    <section className="card" aria-label="Your settings">
      <div>
        <h2 className="card__title">YOUR SETTINGS</h2>
        <p className="card__hint">Yours to set. Everything else on the card is synced from Zoho and read-only.</p>
      </div>

      <div>
        <p className="card__label">SKILL SET</p>
        <div className="chip-row">
          {SKILL_OPTIONS.map((option) => {
            const on = skills.includes(option.key);
            return (
              <button
                key={option.key}
                type="button"
                className={`chip chip--button${on ? " chip--on" : ""}`}
                aria-pressed={on}
                onClick={() => toggleSkill(option.key)}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p className="card__label">EVENT PREFERENCES</p>
        <div className="chip-row">
          {options.length === 0 ? <span className="card__hint">No leagues to pick from yet.</span> : null}
          {options.map((league) => {
            const on = preferences.includes(league);
            return (
              <button
                key={league}
                type="button"
                className={`chip chip--button${on ? " chip--on" : ""}`}
                aria-pressed={on}
                onClick={() => togglePreference(league)}
              >
                {league}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p className="card__label">DRIVER’S LICENCE</p>
        <div className="chip-row">
          {[true, false].map((value) => (
            <button
              key={String(value)}
              type="button"
              className={`chip chip--button${licence === value ? " chip--on" : ""}`}
              aria-pressed={licence === value}
              onClick={() => setDraft((prev) => ({ ...prev, hasDriversLicense: value }))}
            >
              {value ? "Yes" : "No"}
            </button>
          ))}
          {licence === null ? <span className="card__hint">Not set yet.</span> : null}
        </div>
      </div>

      <div className="card__row">
        <span className="card__hint">{dirty ? "Unsaved changes" : "Saved"}</span>
        <span className="toolbar">
          <button type="button" className="btn btn--ghost" disabled={!dirty} onClick={() => setDraft({})}>
            Discard
          </button>
          <button
            type="button"
            className="btn btn--secondary"
            disabled={!dirty}
            onClick={() => {
              onSave(profile.id, draft);
              setDraft({});
            }}
          >
            Save
          </button>
        </span>
      </div>
    </section>
  );
}
