import type { StaffingRecord } from "@coach-quest/shared";
import { formatDateRange } from "../../../lib/format";

export function StaffingHistory({ records }: { records: StaffingRecord[] }) {
  if (records.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-line/70 px-3 py-6 text-center text-sm text-ink-faint">
        No assignments in Zoho yet. History appears here after the first staffing.
      </p>
    );
  }

  return (
    <div className="-mx-1 overflow-x-auto">
      <table className="w-full min-w-[520px] border-collapse text-left text-sm">
        <thead>
          <tr className="text-[11px] tracking-[0.12em] text-ink-faint uppercase">
            <th className="px-1 pb-2 font-semibold">Event</th>
            <th className="px-1 pb-2 font-semibold">Dates</th>
            <th className="px-1 pb-2 font-semibold">League</th>
            <th className="px-1 pb-2 font-semibold">Role</th>
            <th className="px-1 pb-2 text-right font-semibold">Hackers</th>
          </tr>
        </thead>
        <tbody>
          {records.map((record) => (
            <tr key={record.assignmentId} className="border-t border-line/50 align-top">
              <td className="px-1 py-2.5">
                <p className="font-semibold text-ink">{record.eventName}</p>
                {record.partners.length > 0 ? (
                  <p className="mt-0.5 text-[11px] text-ink-faint">{record.partners.slice(0, 3).join(" · ")}</p>
                ) : null}
              </td>
              <td className="px-1 py-2.5 whitespace-nowrap text-ink-muted">{formatDateRange(record.startDate, record.endDate)}</td>
              <td className="px-1 py-2.5 text-ink-muted">{record.league || "—"}</td>
              <td className="px-1 py-2.5">
                <span className="text-ink-muted">{record.role || "Coach"}</span>
                {record.lead ? (
                  <span className="ml-1.5 rounded-full border border-mlh-yellow/60 bg-mlh-yellow/15 px-1.5 py-0.5 text-[10px] font-bold text-mlh-yellow">
                    LEAD
                  </span>
                ) : null}
                {record.acknowledged ? null : (
                  <span className="ml-1.5 rounded-full border border-mlh-orange/60 bg-mlh-orange/15 px-1.5 py-0.5 text-[10px] font-bold text-mlh-orange">
                    UNCONFIRMED
                  </span>
                )}
              </td>
              <td className="px-1 py-2.5 text-right text-ink-muted">{record.attendeeEstimate ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
