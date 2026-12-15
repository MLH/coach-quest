import { useMemo, useState } from "react";
import type { CoachProfile } from "@coach-quest/shared";
import { coachClass, coachLevel } from "@coach-quest/shared";
import { formatRelative, initials } from "../../../lib/format";

interface CoachDirectoryProps {
  coaches: CoachProfile[];
  selectedId: string;
  onSelect: (id: string) => void;
  source: "zoho" | "synthetic";
  generatedAt: string;
}

export function CoachDirectory({ coaches, selectedId, onSelect, source, generatedAt }: CoachDirectoryProps) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return coaches;
    return coaches.filter((coach) =>
      [coach.zoho.displayName, coach.zoho.preferredName, coach.zoho.league, coach.zoho.preferredAirport]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    );
  }, [coaches, query]);

  return (
    <aside className="rail">
      <div>
        <p className="rail__title">COACH QUEST</p>
        <p className="rail__meta">
          {coaches.length} coaChes ·{" "}
          {source === "zoho" ? `synced ${formatRelative(generatedAt)}` : "synthetic preview"}
        </p>
      </div>

      <input
        className="field"
        type="search"
        aria-label="Search coaChes"
        placeholder="Search name or league"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />

      <div className="rail__list">
        {filtered.map((coach) => {
          const selected = coach.id === selectedId;
          return (
            <button
              key={coach.id}
              type="button"
              className="coach-row"
              aria-current={selected ? "true" : undefined}
              onClick={() => onSelect(coach.id)}
            >
              <span className="coach-row__avatar" aria-hidden>
                {initials(coach.zoho.displayName)}
              </span>
              <span className="coach-row__body">
                <span className="coach-row__name">{coach.zoho.displayName}</span>
                <span className="coach-row__meta">
                  {coachClass(coach.zoho.metrics.assignments)} · Lv {coachLevel(coach.app.experience)} ·{" "}
                  {coach.zoho.metrics.assignments} events
                </span>
              </span>
            </button>
          );
        })}
        {filtered.length === 0 ? <p className="rail__meta">No coaCh matches that.</p> : null}
      </div>

      {source === "synthetic" ? (
        <p className="note">Synthetic coaChes. Run `npm run sync:zoho` to generate profiles from Zoho.</p>
      ) : null}
    </aside>
  );
}
