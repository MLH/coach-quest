import type { CoachProfile, CoachProfileEdits } from "@coach-quest/shared";
import { coachLevel, levelProgress, staminaBand } from "@coach-quest/shared";
import { Meter } from "./Meter";
import { SourceChip } from "./ProfilePanel";
import { initials } from "../../../lib/format";

const STAMINA_COPY: Record<string, string> = {
  fresh: "Fresh — ready for a heavy month",
  steady: "Steady — one more event is comfortable",
  worn: "Worn — pair with rest weekends",
  spent: "Spent — needs a break before staffing",
};

interface TrainerCardProps {
  profile: CoachProfile;
  editing: boolean;
  draft: CoachProfileEdits;
  onDraftChange: (patch: CoachProfileEdits) => void;
  onToggleEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
  dirty: boolean;
}

export function TrainerCard({ profile, editing, draft, onDraftChange, onToggleEdit, onSave, onCancel, dirty }: TrainerCardProps) {
  const { zoho, app } = profile;
  const progress = levelProgress(app.experience);
  const band = staminaBand(app.stamina);
  const earned = app.achievements.filter((a) => a.earnedAt).length;
  const avatar = draft.avatarEmoji ?? app.avatarEmoji;
  const pronouns = draft.pronouns ?? app.pronouns;
  const headline = draft.headline ?? app.headline;
  const location = [zoho.contact.addressCity, zoho.contact.addressRegion].filter(Boolean).join(", ");

  return (
    <section className="overflow-hidden rounded-card border border-line/80 bg-gradient-to-br from-surface-raised via-surface-raised/90 to-mlh-navy/70 p-6 shadow-[0_24px_60px_-32px_rgba(0,0,0,0.85)]">
      <div className="flex flex-wrap items-start gap-6">
        <div className="relative">
          <div className="grid h-24 w-24 place-items-center rounded-3xl border border-mlh-yellow/40 bg-mlh-navy/80 text-5xl">
            {editing ? (
              <input
                aria-label="Avatar emoji"
                value={avatar}
                maxLength={4}
                onChange={(event) => onDraftChange({ avatarEmoji: event.target.value })}
                className="focus-ring w-16 rounded-lg bg-transparent text-center text-4xl outline-none"
              />
            ) : (
              <span aria-hidden>{avatar || initials(zoho.displayName)}</span>
            )}
          </div>
          <span className="absolute -right-3 -bottom-3 rounded-full border border-mlh-yellow/60 bg-mlh-navy px-2.5 py-1 text-xs font-bold text-mlh-yellow">
            Lv {coachLevel(app.experience)}
          </span>
        </div>

        <div className="min-w-[240px] flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-ink">{zoho.displayName}</h1>
            <SourceChip owner="zoho" />
            {zoho.preferredName && zoho.preferredName !== zoho.firstName ? (
              <span className="text-sm text-ink-muted">goes by {zoho.preferredName}</span>
            ) : null}
            {zoho.active ? (
              <span className="rounded-full border border-mlh-green/50 bg-mlh-green/15 px-2 py-0.5 text-[11px] font-semibold text-mlh-green">
                Active coaCh
              </span>
            ) : (
              <span className="rounded-full border border-mlh-grey-50/50 bg-mlh-grey-50/15 px-2 py-0.5 text-[11px] font-semibold text-mlh-grey-25">
                Inactive
              </span>
            )}
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
            {editing ? (
              <input
                aria-label="Pronouns"
                placeholder="Pronouns"
                value={pronouns}
                onChange={(event) => onDraftChange({ pronouns: event.target.value })}
                className="focus-ring w-32 rounded-lg border border-line bg-mlh-navy/60 px-2 py-1 text-sm text-ink outline-none placeholder:text-ink-faint"
              />
            ) : pronouns ? (
              <span>{pronouns}</span>
            ) : null}
            <span>{zoho.league || "No league"}</span>
            <span aria-hidden>·</span>
            <span>{location || "No location on file"}</span>
            <span aria-hidden>·</span>
            <span className="font-semibold text-ink">{zoho.travel.preferredAirport || "—"}</span>
          </div>

          {editing ? (
            <input
              aria-label="Headline"
              placeholder="One line about what you coach"
              value={headline}
              onChange={(event) => onDraftChange({ headline: event.target.value })}
              className="focus-ring mt-3 w-full rounded-lg border border-line bg-mlh-navy/60 px-2.5 py-1.5 text-sm text-ink outline-none placeholder:text-ink-faint"
            />
          ) : (
            <p className="mt-2 max-w-xl text-sm text-ink-muted">
              {headline || "No headline yet — add one to show on your trainer card."}
            </p>
          )}
        </div>

        <div className="flex flex-col items-end gap-2">
          {editing ? (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onCancel}
                className="focus-ring rounded-full border border-line px-3.5 py-1.5 text-xs font-semibold text-ink-muted hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onSave}
                disabled={!dirty}
                className="focus-ring rounded-full bg-mlh-yellow px-4 py-1.5 text-xs font-bold text-mlh-navy disabled:opacity-40"
              >
                Save profile
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onToggleEdit}
              className="focus-ring rounded-full bg-mlh-red px-4 py-1.5 text-xs font-bold text-white hover:brightness-110"
            >
              Edit profile
            </button>
          )}
          <p className="text-[11px] text-ink-faint">
            {zoho.metrics.assignments} events · {earned} badges
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <Meter
          tone="stamina"
          label="Stamina"
          value={app.stamina}
          max={100}
          valueLabel={`${Math.round(app.stamina)} / 100`}
          caption={STAMINA_COPY[band]}
        />
        <Meter
          tone="experience"
          label="Experience"
          value={progress.intoLevel}
          max={progress.neededForNext}
          valueLabel={`${app.experience} XP`}
          caption={`${progress.neededForNext - progress.intoLevel} XP to level ${progress.level + 1}`}
        />
      </div>
    </section>
  );
}
