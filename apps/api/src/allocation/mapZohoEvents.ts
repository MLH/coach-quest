/**
 * Zoho → allocation board: one month of member events in the shape the engine
 * reads (`MlhEvent`), plus everything the admin has to fix before a run.
 *
 * Zoho holds nothing the engine can use directly: counts and flags arrive as
 * strings, ceremony times arrive as local clock times with no offset, and six
 * inputs the engine needs do not exist there at all (staff count, timezone,
 * airport, coordinates, driving, language). This module maps what Zoho has,
 * applies the admin's corrections on top, and reports every gap as an issue the
 * Prepare screen shows — it never invents a value the admin cannot see.
 *
 * Sources, all in workspace `mlhacks` / app `hackathons`:
 * - `All_Events`                       → one row per member event, joined to its application
 * - `Mirror_Member_Event_Application`  → ceremony times, organizer arrival, venue, city
 *
 * Rules this follows: packages/matching/RULES.md 0.1, 1.5, 5.6, 1.10.
 */
import type { MlhEvent, TrainingEventType } from "@coach-quest/shared";

export type ZohoValue = string | number | boolean | null | undefined;

/** `All_Events`: the Member Events form with its application fields joined in. */
export interface ZohoEventRow {
  ID: string;
  Identifier?: ZohoValue;
  League_Allocations_Priority?: ZohoValue;
  MLH_Core_ID?: ZohoValue;
  MLH_Core_Slug?: ZohoValue;
  "Member_Event_Application.ID"?: ZohoValue;
  "Member_Event_Application.hackathon_name"?: ZohoValue;
  "Member_Event_Application.hackathon_league"?: ZohoValue;
  "Member_Event_Application.start_date"?: ZohoValue;
  "Member_Event_Application.end_date"?: ZohoValue;
  "Member_Event_Application.attendee_estimate"?: ZohoValue;
  "Member_Event_Application.section1_city"?: ZohoValue;
  "Member_Event_Application.section1_region"?: ZohoValue;
  "Member_Event_Application.section1_hackathon_country"?: ZohoValue;
  [field: string]: unknown;
}

/** `Mirror_Member_Event_Application`: the application record itself. */
export interface ZohoApplicationRow {
  ID?: ZohoValue;
  hackathon_name?: ZohoValue;
  start_date?: ZohoValue;
  end_date?: ZohoValue;
  hacker_check_in_start_date_time?: ZohoValue;
  hackathon_end_date_time?: ZohoValue;
  organizer_arrival_date_time?: ZohoValue;
  attendee_estimate?: ZohoValue;
  section1_city?: ZohoValue;
  section1_region?: ZohoValue;
  section1_hackathon_country?: ZohoValue;
  section1_time_zone?: ZohoValue;
  /** Where the venue actually is, once the organizer has confirmed it. */
  venue_address_city?: ZohoValue;
  venue_address_region?: ZohoValue;
  venue_address_country?: ZohoValue;
  venue_name?: ZohoValue;
  /** Last resort: the address the event kit ships to. */
  Organizer_Shipping_Address_City?: ZohoValue;
  Organizer_Shipping_Address_Region?: ZohoValue;
  Organizer_Shipping_Address_Country?: ZohoValue;
  [field: string]: unknown;
}

export type ImportIssueCode =
  | "missing_priority"
  | "missing_dates"
  | "non_standard_weekend"
  | "missing_ceremony_times"
  | "missing_timezone"
  | "missing_location"
  | "missing_airport";

export interface ImportIssue {
  code: ImportIssueCode;
  eventId: string;
  eventName: string;
  /** Plain English for the Prepare screen. */
  message: string;
  /** True when the event cannot be allocated until the admin fixes it. */
  blocking: boolean;
}

/**
 * What the admin fills in on the Prepare screen. Wins over anything Zoho says,
 * and is what makes a refresh safe: a corrected field is never overwritten by
 * the next Zoho sync.
 */
export interface EventOverride {
  leaguePriority?: MlhEvent["leaguePriority"];
  staffRequired?: MlhEvent["staffRequired"];
  airport?: string;
  coordinates?: { lat: number; lng: number };
  timezone?: string;
  language?: string;
  drivingRequired?: boolean;
  trainingType?: TrainingEventType;
}

export interface MapEventsInput {
  /** Month being allocated, "YYYY-MM" (RULES.md 0.2). */
  targetMonth: string;
  /** `All_Events` rows for that month. */
  events: ZohoEventRow[];
  /**
   * Application rows from `All_Applications` and/or
   * `Mirror_Member_Event_Application`, joined on the application id. The two
   * reports carry different halves of a venue — location on one, ceremony times
   * on the other — so rows for the same application are merged, first non-empty
   * value wins.
   */
  applications?: ZohoApplicationRow[];
  /** Admin corrections by event id. */
  overrides?: Record<string, EventOverride>;
}

export interface SkippedEvent {
  eventId: string;
  eventName: string;
  startDate: string;
  reason: string;
}

export interface MappedEvents {
  targetMonth: string;
  events: MlhEvent[];
  issues: ImportIssue[];
  /** Rows that belong to another month or have no usable dates. */
  skipped: SkippedEvent[];
}

const COUNTRY_LANGUAGE: Record<string, string> = {
  canada: "en",
  "united states": "en",
  usa: "en",
  "united kingdom": "en",
  ireland: "en",
  india: "en",
  france: "fr",
  spain: "es",
  mexico: "es",
  germany: "de",
  brazil: "pt",
};

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : typeof value === "number" ? String(value) : "";
}

/** Zoho answers numbers as strings; anything unparseable reads as null. */
function num(value: unknown): number | null {
  const raw = str(value).replace(/[, ]/g, "");
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

/** The first value Zoho actually filled in, for fields the reports disagree on. */
function firstNonEmpty(...values: unknown[]): string {
  for (const value of values) {
    const text = str(value);
    if (text) return text;
  }
  return "";
}

function dateOnly(value: unknown): string | null {
  const raw = str(value);
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
  return iso ? `${iso[1]}-${iso[2]}-${iso[3]}` : null;
}

/** `2027-01-15 17:00` → `2027-01-15T17:00:00`, keeping the local clock as written. */
function localDateTime(value: unknown): string | null {
  const raw = str(value);
  const match = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})/.exec(raw);
  return match ? `${match[1]}T${match[2]}:${match[3]}:00` : null;
}

function addDays(date: string, days: number): string {
  const at = new Date(`${date}T00:00:00Z`);
  at.setUTCDate(at.getUTCDate() + days);
  return at.toISOString().slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday, on a date-only string, in UTC. */
function weekdayOf(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

/**
 * The offset a zone was on at that local moment, e.g. "-05:00". Zoho's times are
 * local clock times; the engine compares them against flight times, so they need
 * the venue's zone attached before they mean anything.
 */
export function offsetFor(localDateTimeIso: string, timeZone: string): string | null {
  try {
    const asUtc = new Date(`${localDateTimeIso.replace(/:\d{2}$/, ":00")}Z`);
    const name = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" })
      .formatToParts(asUtc)
      .find((part) => part.type === "timeZoneName")?.value;
    const match = name ? /GMT([+-]\d{2}:\d{2})/.exec(name) : null;
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

function withOffset(localPart: string | null, timeZone: string): string | null {
  if (!localPart) return null;
  if (!timeZone) return localPart;
  const offset = offsetFor(localPart, timeZone);
  return offset ? `${localPart}${offset}` : localPart;
}

/**
 * A milestone's ceremony times, when Zoho has them. Missing times fall back to
 * a whole-day placeholder so the event still sorts into the right weekend; the
 * Prepare screen shows it as an issue rather than silently guessing.
 */
function defaultCeremony(startDate: string, endDate: string, timeZone: string) {
  return {
    startsAt: withOffset(`${startDate}T17:00:00`, timeZone),
    endsAt: withOffset(`${endDate}T14:00:00`, timeZone),
    organizerArrivalAt: withOffset(`${startDate}T11:00:00`, timeZone),
  };
}

/**
 * 750+ attendees needs two staff (RULES.md 5.6) — the only rule-backed source
 * for `staffRequired`, because Zoho records no staff count for a member event.
 */
function defaultStaffRequired(attendees: number): MlhEvent["staffRequired"] {
  return attendees >= 750 ? 2 : 1;
}

function isStandardWeekend(startDate: string, endDate: string): "3-day" | "2-day" | null {
  const start = weekdayOf(startDate);
  if (start === 5 && endDate === addDays(startDate, 2)) return "3-day";
  if (start === 6 && endDate === addDays(startDate, 1)) return "2-day";
  return null;
}

/**
 * One row per application, filled field by field. `All_Applications` holds the
 * city and country, `Mirror_Member_Event_Application` holds the ceremony times
 * and venue, and either can be missing a given event, so a field keeps the first
 * non-empty value it is given.
 */
function mergeApplications(rows: ZohoApplicationRow[]): Map<string, ZohoApplicationRow> {
  const merged = new Map<string, ZohoApplicationRow>();
  for (const row of rows) {
    const id = str(row.ID);
    if (!id) continue;
    const existing = merged.get(id);
    if (!existing) {
      merged.set(id, { ...row });
      continue;
    }
    const filled: ZohoApplicationRow = { ...existing };
    for (const [field, value] of Object.entries(row)) {
      if (!str(existing[field]) && str(value)) filled[field] = value;
    }
    merged.set(id, filled);
  }
  return merged;
}

export function mapZohoEvents(input: MapEventsInput): MappedEvents {
  const applications = mergeApplications(input.applications ?? []);
  const overrides = input.overrides ?? {};
  const events: MlhEvent[] = [];
  const issues: ImportIssue[] = [];
  const skipped: SkippedEvent[] = [];

  for (const row of input.events) {
    const eventId = str(row.ID);
    const application = applications.get(str(row["Member_Event_Application.ID"])) ?? {};
    const override = overrides[eventId] ?? {};
    const name = str(row["Member_Event_Application.hackathon_name"]) || str(application.hackathon_name);
    const startDate = dateOnly(row["Member_Event_Application.start_date"]) ?? dateOnly(application.start_date);
    const endDate = dateOnly(row["Member_Event_Application.end_date"]) ?? dateOnly(application.end_date);

    const flag = (code: ImportIssueCode, message: string, blocking = true) =>
      issues.push({ code, eventId, eventName: name, message, blocking });

    if (!startDate || !endDate) {
      skipped.push({ eventId, eventName: name, startDate: startDate ?? "", reason: "no usable start or end date" });
      continue;
    }
    if (!startDate.startsWith(input.targetMonth)) {
      skipped.push({ eventId, eventName: name, startDate, reason: "starts outside the month being allocated" });
      continue;
    }

    const attendees = num(row["Member_Event_Application.attendee_estimate"]) ?? num(application.attendee_estimate) ?? 0;
    const priority = override.leaguePriority ?? (num(row.League_Allocations_Priority) as MlhEvent["leaguePriority"] | null);
    if (!priority || priority < 1 || priority > 5) {
      flag("missing_priority", "Zoho has no league priority for this event; set one before the run.");
    }

    // `section1_*` is often blank on an event that has not finished onboarding,
    // so the confirmed venue address is the next best source, then the shipping
    // address the event kit goes to.
    const city = firstNonEmpty(
      row["Member_Event_Application.section1_city"],
      application.section1_city,
      application.venue_address_city,
      application.Organizer_Shipping_Address_City,
    );
    const region = firstNonEmpty(
      row["Member_Event_Application.section1_region"],
      application.section1_region,
      application.venue_address_region,
      application.Organizer_Shipping_Address_Region,
    );
    const country = firstNonEmpty(
      row["Member_Event_Application.section1_hackathon_country"],
      application.section1_hackathon_country,
      application.venue_address_country,
      application.Organizer_Shipping_Address_Country,
    );
    if (!city || !country) {
      flag("missing_location", "No city or country on the event; travel scoring needs a location.");
    }

    const timezone = override.timezone ?? str(application.section1_time_zone);
    if (!timezone) {
      flag("missing_timezone", "Zoho has no time zone for the venue; the ceremony times have no offset to compare against.");
    }

    const kind = isStandardWeekend(startDate, endDate);
    if (!kind) {
      flag("non_standard_weekend", "Dates are not a Friday–Sunday or Saturday–Sunday weekend, so it goes to the manual list.");
    }

    const checkIn = localDateTime(application.hacker_check_in_start_date_time);
    const closes = localDateTime(application.hackathon_end_date_time);
    const organizerArrival = localDateTime(application.organizer_arrival_date_time);
    if (!checkIn || !closes || !organizerArrival) {
      flag("missing_ceremony_times", "Zoho has no opening, closing or organizer-arrival time for this event.", false);
    }
    const ceremony = defaultCeremony(startDate, endDate, timezone);
    const startsAt = withOffset(checkIn, timezone) ?? ceremony.startsAt!;
    const endsAt = withOffset(closes, timezone) ?? ceremony.endsAt!;
    const organizerArrivalAt = withOffset(organizerArrival, timezone) ?? ceremony.organizerArrivalAt!;

    const airport = (override.airport ?? "").toUpperCase();
    if (!airport) {
      flag("missing_airport", "No airport set for the venue; travel scoring stays neutral until one is chosen.", false);
    }
    const coordinates = override.coordinates ?? { lat: 0, lng: 0 };

    events.push({
      id: eventId,
      name: name || str(row.Identifier) || eventId,
      league: str(row["Member_Event_Application.hackathon_league"]),
      leaguePriority: (priority ?? 5) as MlhEvent["leaguePriority"],
      city: city || region,
      country,
      airport,
      lat: coordinates.lat,
      lng: coordinates.lng,
      startDate,
      endDate,
      timezone,
      startsAt,
      endsAt,
      organizerArrivalAt,
      assignmentCategory: "member",
      ...(override.trainingType ? { trainingType: override.trainingType } : {}),
      attendees,
      staffRequired: override.staffRequired ?? defaultStaffRequired(attendees),
      drivingRequired: override.drivingRequired ?? false,
      // Mocked for the MVP (RULES.md 1.10): the engine's travel estimate comes
      // from airport distance, so these stay neutral until an admin sets them.
      travelCostTier: 3,
      travelEase: 3,
      language: override.language ?? COUNTRY_LANGUAGE[country.toLowerCase()] ?? "en",
      requests: {},
    });
  }

  events.sort((a, b) => a.startDate.localeCompare(b.startDate) || a.name.localeCompare(b.name));
  return { targetMonth: input.targetMonth, events, issues, skipped };
}

/** Events the Prepare screen must not let through: a run needs every one fixed. */
export function blockingIssues(issues: ImportIssue[]): ImportIssue[] {
  return issues.filter((issue) => issue.blocking);
}
