import type { OnboardingGroup, OnboardingItem } from "@coach-quest/shared";

const GROUP_LABELS: Record<OnboardingGroup, string> = {
  paperwork: "Paperwork",
  systems: "Accounts & systems",
  program: "Programme access",
  swag: "Swag",
};

export function OnboardingChecklist({ items, columns = 2 }: { items: OnboardingItem[]; columns?: 1 | 2 }) {
  const known = items.filter((item) => item.done !== null);
  const done = known.filter((item) => item.done === true).length;
  const unknown = items.length - known.length;
  const ratio = known.length === 0 ? 0 : done / known.length;
  const groups = Object.keys(GROUP_LABELS) as OnboardingGroup[];

  return (
    <div>
      <div className="mb-3 flex items-center justify-between text-xs text-ink-muted">
        <span>
          <span className="font-bold text-ink">{done}</span> of {known.length} complete
          {unknown > 0 ? <span className="text-ink-faint"> · {unknown} not in the Zoho report view</span> : null}
        </span>
        <span>{Math.round(ratio * 100)}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-mlh-navy/80">
        <div className="h-full rounded-full bg-mlh-green" style={{ width: `${ratio * 100}%` }} />
      </div>

      <div className={`mt-4 grid gap-x-5 gap-y-4 ${columns === 2 ? "sm:grid-cols-2" : ""}`}>
        {groups.map((group) => {
          const groupItems = items.filter((item) => item.group === group);
          if (groupItems.length === 0) return null;
          const groupDone = groupItems.filter((item) => item.done === true).length;
          const groupKnown = groupItems.filter((item) => item.done !== null).length;
          return (
            <div key={group} className="break-inside-avoid">
              <p className="mb-1.5 text-[11px] font-bold tracking-[0.12em] text-ink-faint uppercase">
                {GROUP_LABELS[group]} · {groupDone}/{groupKnown}
              </p>
              <ul className="space-y-1">
                {groupItems.map((item) => (
                  <li key={item.key} className="flex items-start gap-2 text-sm">
                    <span
                      aria-hidden
                      className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full text-[10px] font-bold ${
                        item.done === true
                          ? "bg-mlh-green/25 text-mlh-green"
                          : item.done === null
                            ? "bg-mlh-navy/40 text-ink-faint ring-1 ring-dashed ring-line"
                            : "bg-mlh-navy/70 text-ink-faint ring-1 ring-line"
                      }`}
                    >
                      {item.done === true ? "✓" : item.done === null ? "?" : ""}
                    </span>
                    <span
                      className={item.done === null ? "text-ink-faint italic" : item.done ? "text-ink-muted" : "text-ink"}
                      title={item.done === null ? "This checkbox is not in the Zoho report view the sync reads" : undefined}
                    >
                      {item.label}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
