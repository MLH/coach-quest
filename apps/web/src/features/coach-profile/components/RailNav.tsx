export type CoachView = "profile" | "map";

interface RailNavProps {
  view: CoachView;
  onChange: (view: CoachView) => void;
}

/** Profile and map are separate pages, so the rail carries the switch between them. */
export function RailNav({ view, onChange }: RailNavProps) {
  return (
    <div className="rail__nav" role="tablist" aria-label="Coach Quest views">
      {[
        { key: "profile" as const, label: "PROFILE" },
        { key: "map" as const, label: "MAP" },
      ].map((entry) => (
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
