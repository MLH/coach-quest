import type {
  Achievement,
  AvailabilityStatus,
  AvailabilityWindow,
  CoachAppState,
  CoachProfile,
  CoachSkill,
  OnboardingGroup,
  OnboardingItem,
  StaffingRecord,
  ZohoCoachProfile,
} from "@coach-quest/shared";
import { levelProgress, staminaBand } from "@coach-quest/shared";

/**
 * Row shapes below mirror the Zoho Creator reports we read. They are the wire
 * format, not our model: fields come back as strings (Zoho sends `"true"` and
 * `"600"`), so every read goes through the coercion helpers.
 *
 * Sources, all in workspace `mlhacks` / app `hackathons`:
 * - `Staff_Report`            -> one row per coaCh
 * - `All_Member_Event_Assignments` -> one row per assignment (staffing history)
 * - `All_Availabilities`      -> one row per available weekend
 */
export type ZohoValue = string | number | boolean | null | undefined;

export interface ZohoStaffRow {
  ID: string;
  Display_Name?: ZohoValue;
  First_Name?: ZohoValue;
  Last_Name?: ZohoValue;
  Preferred_Name?: ZohoValue;
  Email?: ZohoValue;
  Phone?: ZohoValue;
  Type?: ZohoValue;
  Types?: string[];
  League?: ZohoValue;
  Pricing?: ZohoValue;
  Active?: ZohoValue;
  Start_Date?: ZohoValue;
  End_Date?: ZohoValue;
  Address_City?: ZohoValue;
  Address_Region?: ZohoValue;
  Address_Country_Code?: ZohoValue;
  Travel_Starting_Location?: ZohoValue;
  Preferred_Airport?: ZohoValue;
  Country?: ZohoValue;
  Share_Rooms?: ZohoValue;
  Dietary_Restrictions?: ZohoValue;
  Passport_Issuing_Country?: ZohoValue;
  Passport_Expiration_Date?: ZohoValue;
  GitHub_Profile_URL?: ZohoValue;
  Twitter?: ZohoValue;
  Calendly_Slug?: ZohoValue;
  Calendly_UUID?: ZohoValue;
  Pre_Event_Link?: ZohoValue;
  Staff_Editable_Permalink?: ZohoValue;
  School?: ZohoValue;
  Major?: ZohoValue;
  Expected_Graduation_Date?: ZohoValue;
  Gemini_Demo_Training_Status?: ZohoValue;
  Gemini_Demo_Training_Status_Updated_At?: ZohoValue;
  Debut_Hackathon?: ZohoValue;
  First_Solo?: ZohoValue;
  Paired_Hackathon?: ZohoValue;
  Cohort_Hackathon?: ZohoValue;
  Months_in_Program?: ZohoValue;
  Number_of_Assignments?: ZohoValue;
  Activity_Ratio?: ZohoValue;
  Activity_Ratio_Last_Year?: ZohoValue;
  Date_of_Last_Assignment?: ZohoValue;
  Months_Since_Last_Assignment?: ZohoValue;
  [onboardingField: string]: ZohoValue | string[] | undefined;
}

export interface ZohoLookup {
  ID: string;
  Display_Name?: string;
  zc_display_value?: string;
  Identifier?: string;
  Name?: string;
  League?: string;
  Event_Specifics_List?: { ID: string; Name: string }[];
}

export interface ZohoAssignmentRow {
  ID: string;
  Type?: ZohoValue;
  Lead?: ZohoValue;
  Staff_Acknowledgement?: ZohoValue;
  Assignment_Notes?: ZohoValue;
  Confirmation_Travel_Due_Date?: ZohoValue;
  Travel_Confirmation?: ZohoValue;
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

export interface ZohoAvailabilityRow {
  ID: string;
  Staff?: ZohoLookup;
  Weekend_Starts_On?: ZohoValue;
  Weekend_Ends_On?: ZohoValue;
  Available_Friday_Sunday?: ZohoValue;
  Available_Saturday_Sunday?: ZohoValue;
  If_Need_Be_Friday_Only?: ZohoValue;
  If_Need_Be_Saturday_Sunday?: ZohoValue;
  Unavailable?: ZohoValue;
  Earliest_Flight_Departure_At?: ZohoValue;
  Latest_Flight_Arrival_At?: ZohoValue;
  Requirements_and_Requests?: ZohoValue;
}

const str = (v: ZohoValue | string[] | undefined): string => {
  if (v === null || v === undefined) return "";
  if (Array.isArray(v)) return v.join(", ");
  return String(v).trim();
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

const dateTime = (v: ZohoValue): string | null => {
  const s = str(v);
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s : null;
};

/** Staff form checkboxes, in the order the programme works through them. */
export const ONBOARDING_FIELDS: { key: string; label: string; group: OnboardingGroup }[] = [
  { key: "Invited_to_Complete_Staff_Form", label: "Invited to complete staff form", group: "paperwork" },
  { key: "Staff_Form_Completed", label: "Staff form completed", group: "paperwork" },
  {
    key: "Ensure_Coach_has_logged_in_to_MyMLH_with_the_email_listed_here",
    label: "Logged in to MyMLH with the listed email",
    group: "program",
  },
  { key: "Invited_to_Sign_Coach_Contractor_Agreement", label: "Invited to sign coaCh contractor agreement", group: "paperwork" },
  { key: "Coach_Contractor_Agreement_Signed", label: "coaCh contractor agreement signed", group: "paperwork" },
  { key: "Invited_to_Background_Check", label: "Invited to background check", group: "paperwork" },
  { key: "Background_Check_Completed", label: "Background check completed", group: "paperwork" },
  { key: "Background_Check_Cleared", label: "Background check cleared", group: "paperwork" },
  { key: "Told_to_Send_W9_W8_BEN_to_Accounting", label: "Asked to send W9 / W8-BEN to accounting", group: "paperwork" },
  { key: "Signed_W9_W8_BEN", label: "W9 / W8-BEN completed on Ramp", group: "paperwork" },
  { key: "Completed_W9_W8_BEN_Added_to_Drive", label: "W9 / W8-BEN filed in Drive", group: "paperwork" },
  { key: "COVID_19_Attestation_Complete", label: "COVID-19 attestation complete", group: "paperwork" },
  { key: "Added_to_Slack", label: "Added to Slack", group: "systems" },
  { key: "Added_to_Coaches", label: "Added to coaChes@", group: "systems" },
  { key: "Added_to_Coaches_internal", label: "Added to coaChes-internal@", group: "systems" },
  {
    key: "Added_to_coaches_internal_majorleaguehacking_com",
    label: "Added to coaChes-internal@majorleaguehacking.com",
    group: "systems",
  },
  { key: "Added_to_Topicbox", label: "Added to Topicbox", group: "systems" },
  { key: "Added_to_Trainual", label: "Added to MLH LMS", group: "systems" },
  { key: "Added_to_Moodle_Events_LMS", label: "Added to Moodle / Events LMS", group: "systems" },
  { key: "Granted_MLHer_Role_on_MLH_Community_Discord", label: "MLHer role on MLH Discord", group: "systems" },
  { key: "Invited_to_DEV_organization_s", label: "Invited to DEV organisation", group: "systems" },
  { key: "Added_to_Egencia", label: "Added to Egencia", group: "systems" },
  { key: "Added_to_Egencia_US_or_Egencia_UK", label: "Added to Egencia US / UK", group: "systems" },
  { key: "Add_to_Uber", label: "Added to Uber for Business", group: "systems" },
  { key: "Added_to_Ramp", label: "Added to Ramp", group: "systems" },
  { key: "Added_to_Ramp_Expenses", label: "Added to Ramp expenses", group: "systems" },
  { key: "Added_to_Ramp_Bill_Pay", label: "Added to Ramp bill pay", group: "systems" },
  { key: "Added_to_Tipalti", label: "Added to Tipalti", group: "systems" },
  { key: "Distribute_Gemini_API_Key_to_Event_Staff", label: "Gemini API key distributed", group: "systems" },
  { key: "Sent_Coaches_Shared_Resources_Google_Drive_Link", label: "Sent shared resources Drive link", group: "program" },
  { key: "MLHer_Shirts_Ordered", label: "MLHer shirts ordered", group: "swag" },
  { key: "MLHer_Shirts_Received", label: "MLHer shirts received", group: "swag" },
  { key: "MLHer_Cartoon_Ordered", label: "MLHer cartoon ordered", group: "swag" },
  { key: "MLHer_Cartoon_Received", label: "MLHer cartoon received", group: "swag" },
  { key: "Welcome_Package_Ordered", label: "Welcome package ordered", group: "swag" },
  { key: "Welcome_Package_Received", label: "Welcome package received", group: "swag" },
];

const AVAILABILITY_BY_FLAG: { key: keyof ZohoAvailabilityRow; status: AvailabilityStatus }[] = [
  { key: "Unavailable", status: "unavailable" },
  { key: "Available_Friday_Sunday", status: "full" },
  { key: "Available_Saturday_Sunday", status: "saturday-sunday" },
  { key: "If_Need_Be_Saturday_Sunday", status: "if-needed" },
  { key: "If_Need_Be_Friday_Only", status: "if-needed" },
];

/**
 * `reportedFields` is the set of field names the Zoho report actually returned.
 * Creator only returns the columns in the report view, so a checkbox outside that
 * view reads as unknown (null) instead of a wrong "not done".
 */
export function mapOnboarding(row: ZohoStaffRow, reportedFields?: ReadonlySet<string>): OnboardingItem[] {
  return ONBOARDING_FIELDS.map((f) => ({
    key: f.key,
    label: f.label,
    group: f.group,
    done: reportedFields && !reportedFields.has(f.key) ? null : bool(row[f.key] as ZohoValue),
  }));
}

export function mapAvailability(rows: ZohoAvailabilityRow[]): AvailabilityWindow[] {
  return rows
    .map<AvailabilityWindow | null>((row) => {
      const weekendStart = date(row.Weekend_Starts_On);
      if (!weekendStart) return null;
      const match = AVAILABILITY_BY_FLAG.find((f) => bool(row[f.key] as ZohoValue));
      return {
        id: row.ID,
        weekendStart,
        weekendEnd: date(row.Weekend_Ends_On) ?? weekendStart,
        status: match?.status ?? "unavailable",
        earliestDeparture: dateTime(row.Earliest_Flight_Departure_At),
        latestArrival: dateTime(row.Latest_Flight_Arrival_At),
        requirements: str(row.Requirements_and_Requests),
      };
    })
    .filter((w): w is AvailabilityWindow => w !== null)
    .sort((a, b) => a.weekendStart.localeCompare(b.weekendStart));
}

export function mapStaffingHistory(rows: ZohoAssignmentRow[]): StaffingRecord[] {
  return rows
    .map<StaffingRecord | null>((row) => {
      const app = row.Member_Event_Application;
      const startDate = date(app?.start_date);
      if (!startDate) return null;
      const eventName =
        str(row.Events?.Identifier) || str(app?.semester_identifier) || str(row.Events?.zc_display_value) || "Unnamed event";
      return {
        assignmentId: row.ID,
        eventId: str(row.Events?.ID) || str(app?.ID),
        eventName,
        league: str(app?.hackathon_league) || str(row.Events?.League) || str(row.Staff?.League),
        startDate,
        endDate: date(app?.end_date) ?? startDate,
        hackathonType: str(app?.hackathon_type),
        attendeeEstimate: num(app?.attendee_estimate),
        role: str(row.Type),
        lead: bool(row.Lead),
        acknowledged: str(row.Staff_Acknowledgement).length > 0,
        travelDueDate: date(row.Confirmation_Travel_Due_Date),
        notes: str(row.Assignment_Notes),
        partners: (row.Events?.Event_Specifics_List ?? []).map((p) => p.Name).filter(Boolean),
      };
    })
    .filter((r): r is StaffingRecord => r !== null)
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
}

const HARDWARE_PARTNER = /hardware|arduino|digi-?key|raspberry|iot|printed circuit/i;

/**
 * Badges are earned from what Zoho already records — no separate award table
 * until admins need to give them by hand.
 */
export function deriveAchievements(zoho: ZohoCoachProfile): Achievement[] {
  const { assignments, lastAssignmentDate } = zoho.metrics;
  const history = zoho.staffingHistory;
  const earliest = history.length ? history[history.length - 1].startDate : null;
  const leagues = new Set(history.map((r) => r.league).filter(Boolean));
  const hardwareEvents = history.filter((r) => r.partners.some((p) => HARDWARE_PARTNER.test(p))).length;
  const leads = history.filter((r) => r.lead).length;

  const badges: Achievement[] = [
    {
      key: "first-event",
      label: "First Event",
      description: "Staffed a first hackathon",
      earnedAt: assignments > 0 ? earliest : null,
    },
    {
      key: "senior",
      label: "Senior coaCh",
      description: "Ten events staffed",
      earnedAt: assignments >= 10 ? lastAssignmentDate : null,
    },
    {
      key: "globe-trotter",
      label: "Globe Trotter",
      description: "Staffed events in more than one league",
      earnedAt: leagues.size >= 2 ? lastAssignmentDate : null,
    },
    {
      key: "hardware-hero",
      label: "Hardware Hero",
      description: "Ran hardware partner categories",
      earnedAt: hardwareEvents >= 3 ? lastAssignmentDate : null,
    },
    {
      key: "pre-call-pro",
      label: "Pre-Call Pro",
      description: "Pre-event call link on file in Zoho",
      earnedAt: zoho.links.preEventCallLink ? lastAssignmentDate : null,
    },
    {
      key: "veteran",
      label: "Veteran",
      description: "Twenty events staffed",
      earnedAt: assignments >= 20 ? lastAssignmentDate : null,
    },
  ];
  return badges;
}

const XP_PER_EVENT = 150;
const XP_PER_LEAD = 100;
const XP_SENIOR_BONUS = 300;

/** Seeded from Zoho history the first time a profile is generated. */
export function seedExperience(zoho: ZohoCoachProfile): number {
  const { assignments } = zoho.metrics;
  const leads = zoho.staffingHistory.filter((r) => r.lead).length;
  return assignments * XP_PER_EVENT + leads * XP_PER_LEAD + (assignments >= 10 ? XP_SENIOR_BONUS : 0);
}

/** Drains 22 points per event in the last 90 days; a rest weekend brings it back. */
export function seedStamina(zoho: ZohoCoachProfile, now = new Date()): number {
  const cutoff = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const recent = zoho.staffingHistory.filter((r) => r.endDate >= cutoff).length;
  return Math.max(20, Math.min(100, 100 - recent * 22));
}

const DEFAULT_SKILLS: CoachSkill[] = ["web"];

export function seedAppState(zoho: ZohoCoachProfile): CoachAppState {
  return {
    pronouns: "",
    avatarEmoji: "🎮",
    headline: "",
    bio: "",
    skills: DEFAULT_SKILLS,
    eventPreferences: zoho.league ? [zoho.league] : [],
    experience: seedExperience(zoho),
    stamina: seedStamina(zoho),
    achievements: deriveAchievements(zoho),
    updatedAt: new Date().toISOString(),
  };
}

export interface MapZohoProfileInput {
  staff: ZohoStaffRow;
  assignments: ZohoAssignmentRow[];
  availability: ZohoAvailabilityRow[];
  syncedAt: string;
  /** Field names the staff report exposed; omit to treat every field as reported. */
  reportedFields?: ReadonlySet<string>;
}

export function mapZohoProfile({
  staff,
  assignments,
  availability,
  syncedAt,
  reportedFields,
}: MapZohoProfileInput): ZohoCoachProfile {
  const staffingHistory = mapStaffingHistory(assignments);
  const assignmentsCount = num(staff.Number_of_Assignments) ?? staffingHistory.length;
  const zoho: ZohoCoachProfile = {
    recordId: staff.ID,
    displayName: str(staff.Display_Name) || `${str(staff.First_Name)} ${str(staff.Last_Name)}`.trim(),
    firstName: str(staff.First_Name),
    lastName: str(staff.Last_Name),
    preferredName: str(staff.Preferred_Name),
    staffType: str(staff.Type),
    staffTypes: Array.isArray(staff.Types) ? staff.Types : [],
    league: str(staff.League),
    pricing: str(staff.Pricing),
    active: bool(staff.Active),
    startDate: date(staff.Start_Date),
    endDate: date(staff.End_Date),
    contact: {
      email: str(staff.Email),
      phone: str(staff.Phone),
      addressCity: str(staff.Address_City),
      addressRegion: str(staff.Address_Region),
      addressCountry: str(staff.Address_Country_Code),
    },
    travel: {
      startingLocation: str(staff.Travel_Starting_Location),
      preferredAirport: str(staff.Preferred_Airport),
      country: str(staff.Country),
      sharesHotelRooms: str(staff.Share_Rooms) ? bool(staff.Share_Rooms) : null,
      dietaryRestrictions: str(staff.Dietary_Restrictions),
      passportIssuingCountry: str(staff.Passport_Issuing_Country),
      passportExpiresAt: date(staff.Passport_Expiration_Date),
    },
    links: {
      githubUrl: str(staff.GitHub_Profile_URL),
      twitterUrl: str(staff.Twitter),
      calendlySlug: str(staff.Calendly_Slug),
      preEventCallLink: str(staff.Pre_Event_Link),
      editablePermalink: str(staff.Staff_Editable_Permalink),
    },
    education: {
      school: str(staff.School),
      major: str(staff.Major),
      expectedGraduationDate: date(staff.Expected_Graduation_Date),
    },
    training: {
      geminiDemoStatus: str(staff.Gemini_Demo_Training_Status),
      geminiDemoUpdatedAt: dateTime(staff.Gemini_Demo_Training_Status_Updated_At),
    },
    milestones: {
      debutEvent: str(staff.Debut_Hackathon),
      firstSoloEvent: str(staff.First_Solo),
      pairedEvent: str(staff.Paired_Hackathon),
      cohortEvent: str(staff.Cohort_Hackathon),
    },
    metrics: {
      monthsInProgram: num(staff.Months_in_Program),
      assignments: assignmentsCount,
      activityRatio: num(staff.Activity_Ratio),
      activityRatioLastYear: num(staff.Activity_Ratio_Last_Year),
      lastAssignmentDate: date(staff.Date_of_Last_Assignment),
      monthsSinceLastAssignment: num(staff.Months_Since_Last_Assignment),
    },
    onboarding: mapOnboarding(staff, reportedFields),
    availability: mapAvailability(availability),
    staffingHistory,
    syncedAt,
  };
  return zoho;
}

export function buildProfile(input: MapZohoProfileInput, existingApp?: CoachAppState): CoachProfile {
  const zoho = mapZohoProfile(input);
  return {
    id: zoho.recordId,
    zoho,
    app: existingApp ?? seedAppState(zoho),
  };
}

/** Stamina/level bands, re-exported so the UI does not re-implement them. */
export { levelProgress, staminaBand };
