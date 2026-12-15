import { useMemo, useState, type ReactNode } from "react";
import type { CoachDirectoryEntry } from "@coach-quest/shared";
import { coachClass } from "@coach-quest/shared";
import { formatRelative, initials } from "../../../lib/format";

interface CoachDirectoryProps {
  entries: CoachDirectoryEntry[];
  selectedId: string;
  onSelect: (id: string) => void;
  source: "zoho" | "synthetic";
  generatedAt: string;
  /** The view switch, so profile and map live on their own pages. */
  nav?: ReactNode;
}

/**
 * The rail a Full Time MLHer browses. It is built from the directory entries the
 * API returns — names, league and staffing count only — so opening the app never
 * pulls the full records of everyone who coaches.
 */
export function CoachDirectory({ entries, selectedId, onSelect, source, generatedAt, nav }: CoachDirectoryProps) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return entries;
    return entries.filter((entry) => [entry.displayName, entry.preferredName, entry.league].join(" ").toLowerCase().includes(needle));
  }, [entries, query]);

  return (
    <aside className="rail">
      {nav}
      <div>
        <p className="rail__title">COACH QUEST</p>
        <p className="rail__meta">
          {entries.length} coaChes ·{" "}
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
        {filtered.map((entry) => {
          const selected = entry.id === selectedId;
          return (
            <button
              key={entry.id}
              type="button"
              className="coach-row"
              aria-current={selected ? "true" : undefined}
              onClick={() => onSelect(entry.id)}
            >
              <span className="coach-row__avatar" aria-hidden>
                {initials(entry.displayName)}
              </span>
              <span className="coach-row__body">
                <span className="coach-row__name">{entry.displayName}</span>
                <span className="coach-row__meta">
                  {coachClass(entry.assignments)} · {entry.assignments} events
                </span>
              </span>
            </button>
          );
        })}
        {filtered.length === 0 ? <p className="rail__meta">No coaCh matches that.</p> : null}
      </div>

      {source === "synthetic" ? (
        <p className="note">Synthetic coaChes. Run `npm run sync:zoho` to generate profiles from Zoho.</p>
      ) : (
        <p className="note">Full Time MLHer view · every coaCh, read-only apart from their own card.</p>
      )}
    </aside>
  );
}
