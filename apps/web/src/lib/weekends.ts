import type { AvailabilityDay } from "@coach-quest/shared";

const DAY_LABELS: Record<AvailabilityDay, string> = { fri: "Fri", sat: "Sat", sun: "Sun", mon: "Mon" };
const DAY_OFFSET: Record<AvailabilityDay, number> = { fri: 0, sat: 1, sun: 2, mon: 3 };

export const DAY_ORDER: AvailabilityDay[] = ["fri", "sat", "sun", "mon"];

export function dayLabel(day: AvailabilityDay): string {
  return DAY_LABELS[day];
}

export function dayDate(weekendStart: string, day: AvailabilityDay): string {
  const start = new Date(`${weekendStart}T12:00:00Z`);
  start.setUTCDate(start.getUTCDate() + DAY_OFFSET[day]);
  return start.toISOString().slice(0, 10);
}

/** The next `count` Fridays, starting with the one coming up (today if it is Friday). */
export function upcomingFridays(from = new Date(), count = 8): string[] {
  const cursor = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
  const sinceFriday = (cursor.getUTCDay() + 2) % 7; // Friday = 5
  if (sinceFriday) cursor.setUTCDate(cursor.getUTCDate() + (7 - sinceFriday));
  return Array.from({ length: count }, (_, index) => {
    const friday = new Date(cursor);
    friday.setUTCDate(cursor.getUTCDate() + index * 7);
    return friday.toISOString().slice(0, 10);
  });
}

/** "Fri–Sun" style summary of the days picked; empty when nothing is picked. */
export function daysSummary(days: AvailabilityDay[]): string {
  return DAY_ORDER.filter((day) => days.includes(day))
    .map(dayLabel)
    .join(", ");
}

/** Browser zone as the starting point for "must be home by". */
export function localTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/** A short list of zones worth offering; the input also accepts the browser zone. */
export const TIME_ZONES = [
  "UTC",
  "America/Los_Angeles",
  "America/Denver",
  "America/Chicago",
  "America/New_York",
  "America/Sao_Paulo",
  "Europe/London",
  "Europe/Dublin",
  "Europe/Lisbon",
  "Europe/Berlin",
  "Europe/Madrid",
  "Europe/Warsaw",
  "Europe/Kyiv",
  "Africa/Lagos",
  "Africa/Nairobi",
  "Asia/Jerusalem",
  "Asia/Dubai",
  "Asia/Karachi",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
  "Pacific/Auckland",
];
