const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const SHORT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const parsed = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? "—" : DATE.format(parsed);
}

export function formatDateRange(start: string, end: string): string {
  if (start === end) return formatDate(start);
  return `${SHORT.format(new Date(`${start}T12:00:00Z`))} – ${formatDate(end)}`;
}

export function formatRelative(iso: string | null | undefined): string {
  if (!iso) return "never";
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "never";
  const days = Math.floor((Date.now() - then) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months === 1 ? "a month ago" : `${months} months ago`;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/** "APAC" -> "APAC", "Major League Hacking" -> "MLH", "North America" -> "NA". */
export function shortLeague(league: string): string {
  const cleaned = league.replace(/[^A-Za-z ]/g, "").trim();
  if (!cleaned) return "—";
  if (cleaned.length <= 4) return cleaned.toUpperCase();
  return cleaned
    .split(/\s+/)
    .map((word) => word[0])
    .join("")
    .toUpperCase()
    .slice(0, 3);
}

/** "HackUMass XIII - f2026" -> "HACKUMASS ’26" for the tight past-event tiles. */
export function abbreviateEvent(name: string): string {
  const year = /(\d{4})/.exec(name)?.[1].slice(2) ?? "";
  const base = name.split(/[\s-]/)[0].toUpperCase().slice(0, 9);
  return year ? `${base} ’${year}` : base;
}
