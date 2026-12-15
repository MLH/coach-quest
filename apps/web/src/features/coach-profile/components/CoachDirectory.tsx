import { useMemo, useState } from "react";
import type { CoachProfile } from "@coach-quest/shared";
import { coachLevel } from "@coach-quest/shared";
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
    const q = query.trim().toLowerCase();
    if (!q) return coaches;
    return coaches.filter((coach) =>
      [coach.zoho.displayName, coach.zoho.preferredName, coach.zoho.league, coach.zoho.travel.preferredAirport, coach.app.headline]
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [coaches, query]);

  return (
    <aside className="flex h-full flex-col gap-3 rounded-card border border-line/70 bg-surface/80 p-4">
      <div>
        <p className="text-[11px] font-bold tracking-[0.18em] text-mlh-yellow uppercase">Coach Quest</p>
        <p className="mt-0.5 text-xs text-ink-faint">
          {coaches.length} coaCh profiles · {source === "zoho" ? `Zoho sync ${formatRelative(generatedAt)}` : "synthetic preview"}
        </p>
      </div>

      <input
        aria-label="Search coaChes"
        placeholder="Search name, league, airport"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        className="focus-ring w-full rounded-lg border border-line bg-mlh-navy/60 px-2.5 py-1.5 text-sm text-ink outline-none placeholder:text-ink-faint"
      />

      <ul className="thin-scroll -mx-1 flex-1 space-y-1 overflow-y-auto px-1">
        {filtered.map((coach) => {
          const active = coach.id === selectedId;
          return (
            <li key={coach.id}>
              <button
                type="button"
                onClick={() => onSelect(coach.id)}
                aria-current={active ? "true" : undefined}
                className={`focus-ring flex w-full items-center gap-2.5 rounded-xl border px-2 py-2 text-left transition ${
                  active
                    ? "border-mlh-yellow/60 bg-mlh-yellow/10"
                    : "border-transparent hover:border-line hover:bg-surface-hover/40"
                }`}
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line/70 bg-mlh-navy/70 text-sm">
                  {coach.app.avatarEmoji || initials(coach.zoho.displayName)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-ink">{coach.zoho.displayName}</span>
                  <span className="block truncate text-[11px] text-ink-faint">
                    Lv {coachLevel(coach.app.experience)} · {coach.zoho.metrics.assignments} events
                    {coach.zoho.active ? "" : " · inactive"}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
        {filtered.length === 0 ? <li className="px-2 py-6 text-center text-sm text-ink-faint">No coaCh matches that.</li> : null}
      </ul>

      {source === "synthetic" ? (
        <p className="rounded-lg border border-mlh-orange/40 bg-mlh-orange/10 px-2.5 py-2 text-[11px] leading-snug text-mlh-orange">
          Showing synthetic coaChes. Run <code className="font-mono">npm run sync:zoho</code> to generate profiles from Zoho.
        </p>
      ) : null}
    </aside>
  );
}
