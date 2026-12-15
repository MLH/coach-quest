import type { AvailabilityWindow } from "@coach-quest/shared";
import { availabilityLabel } from "@coach-quest/shared";
import { formatDateRange } from "../../../lib/format";

const STATUS_STYLE: Record<string, string> = {
  full: "border-mlh-green/50 bg-mlh-green/15 text-mlh-green",
  "saturday-sunday": "border-mlh-blue/60 bg-mlh-blue/25 text-ink",
  "if-needed": "border-mlh-orange/50 bg-mlh-orange/15 text-mlh-orange",
  unavailable: "border-mlh-grey-50/50 bg-mlh-grey-50/15 text-mlh-grey-25",
};

export function AvailabilityList({ windows }: { windows: AvailabilityWindow[] }) {
  if (windows.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-line/70 px-3 py-6 text-center text-sm text-ink-faint">
        No availability windows in Zoho. The coaCh fills the monthly form to open weekends.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-line/50">
      {windows.map((window) => (
        <li key={window.id} className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
          <div>
            <p className="text-sm font-semibold text-ink">{formatDateRange(window.weekendStart, window.weekendEnd)}</p>
            {window.requirements ? <p className="text-[11px] text-ink-faint">{window.requirements}</p> : null}
          </div>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_STYLE[window.status] ?? STATUS_STYLE.unavailable}`}
          >
            {availabilityLabel(window.status)}
          </span>
        </li>
      ))}
    </ul>
  );
}
