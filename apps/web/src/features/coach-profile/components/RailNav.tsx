export type CoachView = "profile" | "map" | "mission";

interface RailNavProps {
  view: CoachView;
  onChange: (view: CoachView) => void;
  /** Full Time MLHers get the admin surface; a coaCh's own link never shows it. */
  showAllocation?: boolean;
}

/** Profile and map are separate pages, so the rail carries the switch between them. */
export function RailNav({ view, onChange, showAllocation = false }: RailNavProps) {
  const views: { key: CoachView; label: string }[] = [
    { key: "profile", label: "PROFILE" },
    { key: "map", label: "MAP" },
    ...(showAllocation ? [{ key: "mission" as const, label: "MISSIONS" }] : []),
  ];
  return (
    <div className="rail__nav" role="tablist" aria-label="Coach Quest views">
      {views.map((entry) => (
        <button
          key={entry.key}
          type="button"
          role="tab"
          className={`chip chip--button${view === entry.key ? " chip--on" : ""}`}
          aria-selected={view === entry.key}
          onClick={() => onChange(entry.key)}
        >
          {entry.label}
        </button>
      ))}
    </div>
  );
}
