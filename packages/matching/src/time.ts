// Date helpers. Event dates are local ISO dates ("YYYY-MM-DD"); instants are
// ISO datetimes with offsets. Uses Intl for IANA zones (no dependencies).

const DAY_MS = 86_400_000;
export const HOUR_MS = 3_600_000;

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** 0 = Sunday … 5 = Friday, 6 = Saturday. */
export function weekday(isoDate: string): number {
  return new Date(`${isoDate}T12:00:00Z`).getUTCDay();
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / DAY_MS);
}

/** Offset of `timeZone` from UTC at the given instant, in ms. */
function zoneOffsetMs(utcMs: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(utcMs));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - utcMs;
}

/** Wall-clock time in a zone → UTC ms. `time` is "HH:MM". */
export function zonedTimeToUtc(isoDate: string, time: string, timeZone: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const first = guess - zoneOffsetMs(guess, timeZone);
  const second = guess - zoneOffsetMs(first, timeZone);
  return second;
}

/** Local hour (0-24, fractional) of an instant in a zone. */
export function localHour(utcMs: number, timeZone: string): number {
  const local = utcMs + zoneOffsetMs(utcMs, timeZone);
  const d = new Date(local);
  return d.getUTCHours() + d.getUTCMinutes() / 60;
}

export function formatHours(hours: number): string {
  return `${Math.round(hours * 10) / 10}h`;
}
