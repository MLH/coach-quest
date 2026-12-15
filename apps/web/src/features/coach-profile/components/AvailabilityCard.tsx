import { useEffect, useMemo, useState } from "react";
import type { AvailabilityDay, AvailabilitySubmission, CoachProfile, HomeBy } from "@coach-quest/shared";
import { DAY_ORDER, TIME_ZONES, dayDate, dayLabel, daysSummary, localTimeZone, upcomingFridays } from "../../../lib/weekends";
import { formatDateRange } from "../../../lib/format";

interface AvailabilityCardProps {
  profile: CoachProfile;
  onSave: (coachId: string, patch: { availability: AvailabilitySubmission[] }) => void;
}

function blank(weekendStart: string): AvailabilitySubmission {
  return {
    weekendStart,
    days: [],
    homeBy: null,
    note: "",
    submittedAt: new Date().toISOString(),
  };
}

export function AvailabilityCard({ profile, onSave }: AvailabilityCardProps) {
  const weekends = useMemo(() => upcomingFridays(new Date(), 6), []);
  const [draft, setDraft] = useState<Record<string, AvailabilitySubmission>>({});

  useEffect(() => {
    setDraft({});
  }, [profile.id]);

  const saved = profile.app.availability;
  const entryFor = (weekendStart: string): AvailabilitySubmission =>
    draft[weekendStart] ?? saved.find((entry) => entry.weekendStart === weekendStart) ?? blank(weekendStart);

  const update = (weekendStart: string, patch: Partial<AvailabilitySubmission>) =>
    setDraft((prev) => {
      const current = prev[weekendStart] ?? entryFor(weekendStart);
      return { ...prev, [weekendStart]: { ...current, ...patch, submittedAt: new Date().toISOString() } };
    });

  const toggleDay = (weekendStart: string, day: AvailabilityDay) => {
    const current = entryFor(weekendStart).days;
    update(weekendStart, {
      days: current.includes(day) ? current.filter((entry) => entry !== day) : [...current, day],
    });
  };

  const setHomeBy = (weekendStart: string, homeBy: HomeBy | null) => update(weekendStart, { homeBy });

  const dirty = Object.keys(draft).length > 0;
  const save = () => {
    const merged = new Map(saved.map((entry) => [entry.weekendStart, entry]));
    for (const [weekendStart, entry] of Object.entries(draft)) merged.set(weekendStart, entry);
    const next = [...merged.values()].sort((a, b) => a.weekendStart.localeCompare(b.weekendStart));
    onSave(profile.id, { availability: next });
    setDraft({});
  };

  return (
    <section className="card" aria-label="Availability">
      <div>
        <h2 className="card__title">AVAILABILITY</h2>
        <p className="card__hint">
          Pick every day you could staff, then say when you need to be home. Two days — Saturday and Sunday — or the
          three-day Friday start are both fine; the allocation engine reads what you tick.
        </p>
      </div>

      {weekends.map((weekendStart) => {
        const entry = entryFor(weekendStart);
        const sunday = dayDate(weekendStart, "sun");
        const homeBy = entry.homeBy;
        const flexible = homeBy?.mode === "flexible";
        const timed = homeBy?.mode === "time";
        return (
          <div key={weekendStart} className={`avail-row${entry.days.length > 0 ? " avail-row--open" : ""}`}>
            <div className="avail-row__head">
              <span className="avail-row__date">{formatDateRange(weekendStart, sunday)}</span>
              {entry.days.length > 0 ? (
                <span className="avail-row__summary">{daysSummary(entry.days)}</span>
              ) : (
                <span className="card__note">Tap a day to open this weekend</span>
              )}
            </div>

            <div className="avail-row__controls">
              <div className="chip-row">
                {DAY_ORDER.map((day) => {
                  const on = entry.days.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      className={`chip chip--button${on ? " chip--on" : ""}`}
                      aria-pressed={on}
                      aria-label={`${dayLabel(day)} ${dayDate(weekendStart, day)}`}
                      onClick={() => toggleDay(weekendStart, day)}
                    >
                      {dayLabel(day)}
                    </button>
                  );
                })}
              </div>

              <div className="chip-row">
                <span className="card__label">MUST BE HOME BY</span>
                <button
                  type="button"
                  className={`chip chip--button${flexible ? " chip--on" : ""}`}
                  aria-pressed={flexible}
                  onClick={() => setHomeBy(weekendStart, flexible ? null : { mode: "flexible" })}
                >
                  Flexible
                </button>
                <button
                  type="button"
                  className={`chip chip--button${timed ? " chip--on" : ""}`}
                  aria-pressed={timed}
                  onClick={() =>
                    setHomeBy(
                      weekendStart,
                      timed ? null : { mode: "time", time: "18:00", timeZone: localTimeZone() },
                    )
                  }
                >
                  Set a time
                </button>
                {homeBy?.mode === "time" ? (
                  <>
                    <input
                      type="time"
                      className="field field--inline"
                      aria-label={`Must be home by, weekend of ${weekendStart}`}
                      value={homeBy.time}
                      onChange={(event) =>
                        setHomeBy(weekendStart, {
                          mode: "time",
                          time: event.target.value,
                          timeZone: homeBy.timeZone,
                        })
                      }
                      data-field="home-by-time"
                    />
                    <select
                      className="field field--inline"
                      aria-label={`Time zone for the return time, weekend of ${weekendStart}`}
                      value={homeBy.timeZone}
                      onChange={(event) =>
                        setHomeBy(weekendStart, { mode: "time", time: homeBy.time, timeZone: event.target.value })
                      }
                    >
                      {[localTimeZone(), ...TIME_ZONES.filter((zone) => zone !== localTimeZone())].map((zone) => (
                        <option key={zone} value={zone}>
                          {zone}
                        </option>
                      ))}
                    </select>
                  </>
                ) : null}
              </div>
            </div>
          </div>
        );
      })}

      <div className="card__row">
        <span className="card__hint">
          {dirty ? "Unsaved changes" : saved.length > 0 ? `Submitted ${saved.length} weekend${saved.length === 1 ? "" : "s"}` : "Nothing submitted yet"}
        </span>
        <span className="toolbar">
          <button type="button" className="btn btn--ghost" disabled={!dirty} onClick={() => setDraft({})}>
            Discard
          </button>
          <button type="button" className="btn btn--primary" disabled={!dirty} onClick={save}>
            Submit availability
          </button>
        </span>
      </div>
    </section>
  );
}
