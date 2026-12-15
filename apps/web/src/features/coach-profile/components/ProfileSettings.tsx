import { useEffect, useRef, useState } from "react";
import type { CoachProfile, CoachProfileEdits, CoachSkill } from "@coach-quest/shared";
import { SKILL_OPTIONS } from "../../../lib/skills";
import { imageFileError, photoToDataUrl } from "../../../lib/image";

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
  const [photoError, setPhotoError] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft({});
    setPhotoError(null);
  }, [profile.id]);

  const skills = draft.skills ?? profile.app.skills;
  const preferences = draft.eventPreferences ?? profile.app.eventPreferences;
  const licence = draft.hasDriversLicense === undefined ? profile.app.hasDriversLicense : draft.hasDriversLicense;
  const photo = draft.photo === undefined ? profile.app.photo : draft.photo;
  const hasCartoon = Boolean(profile.zoho.art.cartoon);

  const dirty =
    (draft.photo !== undefined && draft.photo !== profile.app.photo) ||
    (draft.skills !== undefined && !sameSet(draft.skills, profile.app.skills)) ||
    (draft.eventPreferences !== undefined && !sameSet(draft.eventPreferences, profile.app.eventPreferences)) ||
    (draft.hasDriversLicense !== undefined && draft.hasDriversLicense !== profile.app.hasDriversLicense);

  const toggleSkill = (skill: CoachSkill) =>
    setDraft((prev) => ({
      ...prev,
      skills: skills.includes(skill) ? skills.filter((item) => item !== skill) : [...skills, skill],
    }));

  const togglePreference = (league: string) =>
    setDraft((prev) => ({
      ...prev,
      eventPreferences: preferences.includes(league)
        ? preferences.filter((item) => item !== league)
        : [...preferences, league],
    }));

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    const invalid = imageFileError(file);
    if (invalid) {
      setPhotoError(invalid);
      return;
    }
    try {
      const dataUrl = await photoToDataUrl(file);
      setDraft((prev) => ({ ...prev, photo: dataUrl }));
      setPhotoError(null);
    } catch (cause) {
      setPhotoError(cause instanceof Error ? cause.message : "Could not read that image.");
    } finally {
      if (photoInputRef.current) photoInputRef.current.value = "";
    }
  };

  const options = [...new Set([...leagueOptions, ...preferences])].filter(Boolean);

  return (
    <section className="card" aria-label="Your settings">
      <div>
        <h2 className="card__title">YOUR SETTINGS</h2>
        <p className="card__hint">Yours to set. Everything else on the card is synced from Zoho and read-only.</p>
      </div>

      <div>
        <p className="card__label">PROFILE PHOTO</p>
        <p className="card__hint">
          {hasCartoon
            ? "Your MLH cartoon is on the card; a photo is only used if the cartoon goes missing."
            : "No MLH cartoon on file yet, so the card uses your photo, then the portrait on Slack, then your initials."}
        </p>
        <div className="chip-row">
          <button type="button" className="chip chip--button" onClick={() => photoInputRef.current?.click()}>
            {photo ? "Change photo" : "Add photo"}
          </button>
          {photo ? (
            <button
              type="button"
              className="chip chip--button"
              onClick={() => setDraft((prev) => ({ ...prev, photo: null }))}
            >
              Remove photo
            </button>
          ) : null}
        </div>
        <input
          ref={photoInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="sr-only"
          aria-label="Upload a profile photo"
          onChange={(event) => void pickPhoto(event.target.files?.[0])}
        />
        {photoError ? <p className="card__note">{photoError}</p> : null}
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
