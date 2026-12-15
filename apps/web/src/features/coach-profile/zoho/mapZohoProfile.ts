import type {
  Achievement,
  CoachAppState,
  CoachProfile,
  EventPackStatus,
  StaffingRecord,
  ZohoCoachProfile,
} from "@coach-quest/shared";

/**
 * Row shapes mirror the Zoho Creator reports we read. They are the wire format,
 * not our model: Zoho sends `"true"` and `"600"` as strings, so every read goes
 * through the coercion helpers.
 *
 * Sources, all in workspace `mlhacks` / app `hackathons`:
 * - `Staff_Report`                -> one row per coaCh
 * - `All_Member_Event_Assignments` -> one row per assignment (staffing history)
 */
export type ZohoValue = string | number | boolean | null | undefined;

export interface ZohoStaffRow {
  ID: string;
  Display_Name?: ZohoValue;
  First_Name?: ZohoValue;
  Last_Name?: ZohoValue;
  Preferred_Name?: ZohoValue;
  Type?: ZohoValue;
  League?: ZohoValue;
  Active?: ZohoValue;
  Date_of_Birth?: ZohoValue;
  Address_City?: ZohoValue;
  Address_Region?: ZohoValue;
  Address_Country_Code?: ZohoValue;
  Travel_Starting_Location?: ZohoValue;
  Preferred_Airport?: ZohoValue;
  Calendly_Slug?: ZohoValue;
  /** A lookup field, so an object rather than a string. */
  Debut_Hackathon?: ZohoValue | Partial<ZohoLookup>;
  Number_of_Assignments?: ZohoValue;
  Date_of_Last_Assignment?: ZohoValue;
  Months_Since_Last_Assignment?: ZohoValue;
  [extraField: string]: ZohoValue | string[] | Partial<ZohoLookup> | undefined;
}

export interface ZohoLookup {
  ID: string;
  Display_Name?: string;
  zc_display_value?: string;
  Identifier?: string;
  Name?: string;
  League?: string;
  /** Lookups into event reports answer with the semester identifier. */
  semester_identifier?: string;
  Event_Specifics_List?: { ID: string; Name: string }[];
}

export interface ZohoAssignmentRow {
  Hotel_Address_City?: ZohoValue;
  Travel_Confirmation?: ZohoValue;
  Travel_Details?: ZohoValue;
  Hotel_Confirmation?: ZohoValue;
  Hotel_Address_Region?: ZohoValue;
  Hotel_Address_Country?: ZohoValue;
  /** Set by the API from the allocation import, when that month has the event. */
  Event_City?: ZohoValue;
  Event_Country?: ZohoValue;
  Event_Lat?: ZohoValue;
  Event_Pack_Status?: ZohoValue;
  Event_Pack_Progress?: ZohoValue;
  Event_Pack_Carrier?: ZohoValue;
  Event_Pack_Tracking?: ZohoValue;
  Event_Pack_Shipped_At?: ZohoValue;
  Event_Pack_Shipments?: ZohoValue;
  Event_Lng?: ZohoValue;
  ID: string;
  Type?: ZohoValue;
  Lead?: ZohoValue;
  Staff?: ZohoLookup;
  Events?: ZohoLookup;
  Member_Event_Application?: {
    ID?: string;
    hackathon_league?: string;
    semester_identifier?: string;
    start_date?: string;
    end_date?: string;
    hackathon_type?: string;
    attendee_estimate?: string;
  };
}

const str = (v: ZohoValue | string[] | undefined): string => {
  if (v === null || v === undefined) return "";
  if (Array.isArray(v)) return v.join(", ");
  return String(v).trim();
};

/**
 * A Zoho lookup field answers with an object, not a string — `Debut_Hackathon`
 * is `{ ID, semester_identifier, zc_display_value }` — so read its label rather
 * than letting "[object Object]" reach the card.
 */
const lookupLabel = (v: unknown): string => {
  if (!v || typeof v !== "object") return str(v as ZohoValue);
  const record = v as { zc_display_value?: unknown; Name?: unknown; semester_identifier?: unknown };
  return str(record.zc_display_value as ZohoValue) || str(record.Name as ZohoValue) || str(record.semester_identifier as ZohoValue);
};

/** Allocation import coordinates, when they are real ones rather than the 0/0 stub. */
const coordinates = (lat: ZohoValue, lng: ZohoValue): { lat: number; lon: number } | null => {
  const latitude = num(lat);
  const longitude = num(lng);
  if (latitude === null || longitude === null) return null;
  if (latitude === 0 && longitude === 0) return null;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  return { lat: latitude, lon: longitude };
};

const num = (v: ZohoValue): number | null => {
  const s = str(v);
  if (!s) return null;
  const n = Number(s.replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(n) ? n : null;
};

const bool = (v: ZohoValue): boolean => str(v).toLowerCase() === "true";

const date = (v: ZohoValue): string | null => {
  const s = str(v);
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null;
};

/** Zoho stores dates of birth as `dd-MMM-yyyy` or ISO; accept both. */
export function ageFromDateOfBirth(raw: ZohoValue, now = new Date()): number | null {
  const value = str(raw);
  if (!value) return null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  const dmy = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})/.exec(value);
  const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  let born: Date | null = null;
  if (iso) born = new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])));
  else if (dmy) {
    const month = months.indexOf(dmy[2].toLowerCase());
    if (month >= 0) born = new Date(Date.UTC(Number(dmy[3]), month, Number(dmy[1])));
  }
  if (!born || Number.isNaN(born.getTime())) return null;
  let age = now.getUTCFullYear() - born.getUTCFullYear();
  const beforeBirthday =
    now.getUTCMonth() < born.getUTCMonth() ||
    (now.getUTCMonth() === born.getUTCMonth() && now.getUTCDate() < born.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age >= 0 && age < 120 ? age : null;
}

/**
 * Whether Zoho says the trip is arranged. `Travel_Confirmation` reads "Travel
 * Booked" on those assignments; `Travel_Details` carries the flights or the
 * drive. "No travel" is a decision, not a booking, so it does not count.
 */
function travelArranged(row: ZohoAssignmentRow): boolean {
  const confirmation = str(row.Travel_Confirmation).toLowerCase();
  if (confirmation.includes("book")) return true;
  const details = str(row.Travel_Details).toLowerCase();
  if (details.includes("no travel")) return false;
  return /flights|car|driv|train|flight/.test(details);
}

const PACK_STATUSES: Record<string, EventPackStatus> = {
  "not started": "not_started",
  "not_started": "not_started",
  packing: "packing",
  "being packed": "packing",
  shipped: "shipped",
  "in transit": "in_transit",
  "in_transit": "in_transit",
  delivered: "delivered",
};

/** The carrier, tracking numbers and ship count, or null when the sync has none. */
function eventPackTracking(row: ZohoAssignmentRow): StaffingRecord["eventPackTracking"] {
  const tracking = str(row.Event_Pack_Tracking)
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  const carrier = str(row.Event_Pack_Carrier) || null;
  if (!tracking.length && !carrier) return null;
  const counts = str(row.Event_Pack_Shipments).match(/^(\d+)\/(\d+)$/);
  return {
    carrier,
    tracking,
    shippedAt: str(row.Event_Pack_Shipped_At) || null,
    shipped: counts ? Number(counts[1]) : 0,
    shipments: counts ? Number(counts[2]) : 0,
  };
}

/** The event pack's status as the allocation import spells it, or undefined when it has none. */
function eventPackStatus(value: ZohoValue | undefined): EventPackStatus | undefined {
  const key = str(value).trim().toLowerCase();
  return PACK_STATUSES[key];
}

export function mapStaffingHistory(rows: ZohoAssignmentRow[]): StaffingRecord[] {
  return rows
    .map<StaffingRecord | null>((row) => {
      const app = row.Member_Event_Application;
      const startDate = date(app?.start_date);
      if (!startDate) return null;
      return {
        assignmentId: row.ID,
        eventId: str(row.Events?.ID) || str(app?.ID),
        eventName:
          str(row.Events?.Identifier) || str(app?.semester_identifier) || str(row.Events?.zc_display_value) || "Unnamed event",
        league: str(app?.hackathon_league) || str(row.Events?.League) || str(row.Staff?.League),
        startDate,
        endDate: date(app?.end_date) ?? startDate,
        hackathonType: str(app?.hackathon_type),
        attendeeEstimate: num(app?.attendee_estimate),
        role: str(row.Type),
        lead: bool(row.Lead),
        partners: (row.Events?.Event_Specifics_List ?? []).map((partner) => partner.Name).filter(Boolean),
        eventLocation: {
          // The event's own city beats the hotel's when the allocation import has it.
          city: str(row.Event_City) || str(row.Hotel_Address_City),
          region: str(row.Hotel_Address_Region),
          country: str(row.Event_Country) || str(row.Hotel_Address_Country),
        },
        eventCoordinates: coordinates(row.Event_Lat, row.Event_Lng),
        travelBooked: travelArranged(row),
        eventPack: eventPackStatus(row.Event_Pack_Status),
        eventPackProgress: num(row.Event_Pack_Progress) ?? undefined,
        eventPackTracking: eventPackTracking(row),
      };
    })
    .filter((record): record is StaffingRecord => record !== null)
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
}

const XP_PER_EVENT = 150;
const XP_PER_LEAD = 100;
const XP_SENIOR_BONUS = 300;

/** Seeded from Zoho history the first time a profile is generated. */
export function seedExperience(zoho: ZohoCoachProfile): number {
  const { assignments } = zoho.metrics;
  const leads = zoho.staffingHistory.filter((record) => record.lead).length;
  return assignments * XP_PER_EVENT + leads * XP_PER_LEAD + (assignments >= 10 ? XP_SENIOR_BONUS : 0);
}

/** Drains 22 points per event in the last 90 days. */
export function seedStamina(zoho: ZohoCoachProfile, now = new Date()): number {
  const cutoff = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const recent = zoho.staffingHistory.filter((record) => record.endDate >= cutoff).length;
  return Math.max(20, Math.min(100, 100 - recent * 22));
}

/** Badges are earned from what Zoho already records. */
export function deriveAchievements(zoho: ZohoCoachProfile): Achievement[] {
  const { assignments, lastAssignmentDate } = zoho.metrics;
  const history = zoho.staffingHistory;
  const earliest = history.length ? history[history.length - 1].startDate : null;
  const leagues = new Set(history.map((record) => record.league).filter(Boolean));
  const leads = history.filter((record) => record.lead).length;

  return [
    { key: "first-event", label: "First Event", earnedAt: assignments > 0 ? earliest : null },
    { key: "senior", label: "Senior", earnedAt: assignments >= 10 ? lastAssignmentDate : null },
    { key: "globetrotter", label: "Globe Trotter", earnedAt: leagues.size >= 2 ? lastAssignmentDate : null },
    { key: "lead", label: "Team Lead", earnedAt: leads > 0 ? lastAssignmentDate : null },
    { key: "veteran", label: "Veteran", earnedAt: assignments >= 20 ? lastAssignmentDate : null },
  ];
}

export function seedAppState(zoho: ZohoCoachProfile): CoachAppState {
  return {
    skills: [],
    customSkills: [],
    eventPreferences: zoho.league ? [zoho.league] : [],
    hasDriversLicense: null,
    trainingProgress: null,
    workshopTrained: null,
    coachOnCallTrained: null,
    availability: [],
    photo: null,
    experience: seedExperience(zoho),
    stamina: seedStamina(zoho),
    achievements: deriveAchievements(zoho),
    updatedAt: new Date().toISOString(),
  };
}

export interface CoachCartoonPaths {
  cartoon?: string;
  reference?: string;
}

export interface MapZohoProfileInput {
  staff: ZohoStaffRow;
  assignments: ZohoAssignmentRow[];
  syncedAt: string;
  now?: Date;
  /** Local copies of the Zoho file uploads, written by the sync into public/coach-art. */
  cartoon?: CoachCartoonPaths;
}

export function mapZohoProfile({ staff, assignments, syncedAt, now, cartoon }: MapZohoProfileInput): ZohoCoachProfile {
  const staffingHistory = mapStaffingHistory(assignments);
  return {
    recordId: staff.ID,
    displayName: str(staff.Display_Name) || `${str(staff.First_Name)} ${str(staff.Last_Name)}`.trim(),
    firstName: str(staff.First_Name),
    lastName: str(staff.Last_Name),
    preferredName: str(staff.Preferred_Name),
    staffType: str(staff.Type),
    league: str(staff.League),
    active: bool(staff.Active),
    age: ageFromDateOfBirth(staff.Date_of_Birth, now),
    location: {
      city: str(staff.Address_City),
      region: str(staff.Address_Region),
      country: str(staff.Address_Country_Code),
    },
    preferredAirport: str(staff.Preferred_Airport),
    startingLocation: str(staff.Travel_Starting_Location),
    calendlySlug: str(staff.Calendly_Slug),
    firstEvent: lookupLabel(staff.Debut_Hackathon),
    metrics: {
      assignments: num(staff.Number_of_Assignments) ?? staffingHistory.length,
      lastAssignmentDate: date(staff.Date_of_Last_Assignment),
      monthsSinceLastAssignment: num(staff.Months_Since_Last_Assignment),
    },
    staffingHistory,
    art: {
      cartoon: cartoon?.cartoon ?? null,
      reference: cartoon?.reference ?? null,
    },
    syncedAt,
  };
}

export function buildProfile(input: MapZohoProfileInput, existingApp?: CoachAppState): CoachProfile {
  const zoho = mapZohoProfile(input);
  return { id: zoho.recordId, zoho, app: existingApp ?? seedAppState(zoho) };
}
