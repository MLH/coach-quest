import type { CoachProfile } from "@coach-quest/shared";
import {
  LEVEL_STEP,
  STAMINA_COPY,
  coachClass,
  coachLevel,
  favoriteEventType,
  levelProgress,
  staminaBand,
} from "@coach-quest/shared";
import { Meter } from "./Meter";
import { TeamCard } from "./TeamCard";
import { abbreviateEvent, formatDate, formatDateRange, initials, shortLeague } from "../../../lib/format";
import { skillLabel } from "../../../lib/skills";
import { daysSummary } from "../../../lib/weekends";

const TEAM_CARDS = 6;

function Row({ label, value, muted = false }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="info-row">
      <span className="info-row__label">{label}</span>
      <span className={`info-row__value${muted ? " info-row__value--muted" : ""}`}>{value || "—"}</span>
    </div>
  );
}

function yesNo(value: boolean | null): string {
  if (value === null) return "Not set";
  return value ? "Yes" : "No";
}

export function TrainerCard({ profile }: { profile: CoachProfile }) {
  const { zoho, app } = profile;
  const wealth = coachLevel(app.experience);
  const progress = levelProgress(app.experience);
  const klass = coachClass(zoho.metrics.assignments);
  const band = staminaBand(app.stamina);
  const history = zoho.staffingHistory;
  const featured = history.slice(0, TEAM_CARDS);
  const past = history.slice(TEAM_CARDS);
  const earned = app.achievements.filter((badge) => badge.earnedAt);
  const town = [zoho.location.city, zoho.location.region].filter(Boolean).join(", ");
  const calendlyUrl = zoho.calendlySlug ? `https://calendly.com/${zoho.calendlySlug}` : "";
  const artPath = zoho.art.cartoon ?? zoho.art.reference;
  const artUrl = artPath ? `${import.meta.env.BASE_URL}${artPath.replace(/^\//, "")}` : "";
  const today = new Date().toISOString().slice(0, 10);
  const nextOpen = app.availability
    .filter((entry) => entry.weekendStart >= today && entry.days.length > 0)
    .sort((a, b) => a.weekendStart.localeCompare(b.weekendStart))[0];

  return (
    <section className={`trainer${klass === "Senior" ? " trainer--senior" : ""}`} aria-label="coaCh profile">
      <header className="trainer__banner">
        <span className="emblem">{shortLeague(zoho.league)}</span>
        <h1 className="trainer__title">COACH PROFILE</h1>
        <span className="emblem">{zoho.active ? klass : "Inactive"}</span>
      </header>

      <div className="trainer__body">
        <div>
          <div className="avatar-panel">
            <div>
              {artUrl ? (
                <img className="avatar-panel__photo" src={artUrl} alt={`${zoho.displayName} cartoon`} />
              ) : (
                <p className="avatar-panel__initials" aria-hidden>
                  {initials(zoho.displayName)}
                </p>
              )}
              <p className="avatar-panel__class">Lv {wealth}</p>
            </div>
          </div>

          <div className="meter-stack">
            <Meter
              kind="xp"
              value={progress.intoLevel}
              max={LEVEL_STEP}
              valueLabel={`XP ${progress.intoLevel}/${LEVEL_STEP}`}
              caption={`Level ${wealth} · ${progress.neededForNext - progress.intoLevel} XP to level up`}
            />
            <Meter
              kind="stamina"
              value={app.stamina}
              valueLabel={`STAMINA ${Math.round(app.stamina)}/100`}
              caption={STAMINA_COPY[band]}
            />
            <Meter
              kind="training"
              value={app.trainingProgress ?? 0}
              valueLabel={app.trainingProgress === null ? "TRAINING —" : `TRAINING ${app.trainingProgress}%`}
              caption={app.trainingProgress === null ? "Training progress is not recorded yet" : "Training progress"}
            />
          </div>

          {calendlyUrl ? (
            <p className="toolbar" style={{ marginTop: "var(--space-3)" }}>
              <a
                className="btn btn--secondary btn--sm"
                href={calendlyUrl}
                target="_blank"
                rel="noreferrer"
                aria-label="Book pre-event call"
              >
                Pre-event call
              </a>
            </p>
          ) : null}

          {past.length > 0 ? (
            <div className="other-strip">
              <p className="other-strip__label">OTHER</p>
              <div className="other-strip__list">
                {past.map((record) => (
                  <span
                    key={record.assignmentId}
                    className="other-tile"
                    title={`${record.eventName} · ${formatDateRange(record.startDate, record.endDate)}`}
                  >
                    {abbreviateEvent(record.eventName)}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <div>
          <div className="info-box">
            <Row label="NAME" value={zoho.displayName} />
            <Row label="AGE" value={zoho.age === null ? "—" : String(zoho.age)} muted={zoho.age === null} />
            <Row label="TOWN" value={town} muted={!town} />
            <Row label="AIRPORT" value={zoho.preferredAirport} muted={!zoho.preferredAirport} />
            <Row label="CLASS" value={klass} />
            <Row label="FIRST EVENT" value={zoho.firstEvent} muted={!zoho.firstEvent} />
            <Row label="FAVORITE" value={favoriteEventType(history, app.eventPreferences)} muted={!history.length} />
            <Row label="EVENTS" value={`${zoho.metrics.assignments} staffed`} />
            <Row
              label="NEXT OPEN"
              value={nextOpen ? `${daysSummary(nextOpen.days)} · ${formatDate(nextOpen.weekendStart)}` : ""}
              muted={!nextOpen}
            />
            <Row label="DRIVER’S LICENCE" value={yesNo(app.hasDriversLicense)} muted={app.hasDriversLicense === null} />
            <div className="info-row">
              <span className="info-row__label">SKILLS</span>
              <span className="info-row__value">
                {app.skills.length === 0 ? (
                  <span className="info-row__value--muted">Not set</span>
                ) : (
                  <span className="chip-row">
                    {app.skills.map((skill) => (
                      <span key={skill} className="chip">
                        {skillLabel(skill)}
                      </span>
                    ))}
                  </span>
                )}
              </span>
            </div>
            <div className="info-row">
              <span className="info-row__label">BADGES</span>
              <span className="info-row__value">
                {earned.length === 0 ? (
                  <span className="info-row__value--muted">None yet</span>
                ) : (
                  <span className="chip-row">
                    {earned.map((badge) => (
                      <span key={badge.key} className="chip chip--badge">
                        {badge.label}
                      </span>
                    ))}
                  </span>
                )}
              </span>
            </div>
          </div>

        </div>

        <div>
          {featured.length === 0 ? (
            <div className="empty">No events staffed yet — the first one fills this card.</div>
          ) : (
            <div className="team-grid">
              {featured.map((record, index) => (
                <TeamCard key={record.assignmentId} record={record} level={history.length - index} />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
