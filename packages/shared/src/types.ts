import type { EventPackStatus } from "./journey";

export type AvailabilityType = "2-day" | "3-day";
export type EventSize = "small" | "medium" | "large"; // large = 750+ attendees
/** Zoho assignment categories. The engine only allocates "member" events. */
export type AssignmentCategory = "member" | "other";
export type TrainingEventType = "cohort" | "paired" | "debut";
export type AllocationStatus =
  | "proposed"
  | "approved"
  | "travel_booked"
  | "call_booked"
  | "staffed"
  | "completed";

export interface Availability {
  weekendStart: string; // ISO date (Friday)
  type: AvailabilityType;
}

export interface Coach {
  id: string;
  name: string;
  age: number;
  hasDriversLicense: boolean;
  location: string;
  preferredAirport: string; // IATA code
  skills: string[];
  eventPreferences: string[];
  calendlyUrl?: string;
  trainingProgress: number; // 0-100
  workshopTrained: boolean;
  coachOnCallTrained: boolean;
  eventsCompleted: number; // senior = 10+
  lastAllocationDate?: string; // ISO date; used for inactivity
  stamina: number; // 0-100, drains per event, regenerates with rest
  experience: number; // XP, increments on event completion
  availability: Availability[];
}

export interface MlhEvent {
  id: string;
  name: string;
  league: string;
  leaguePriority: 1 | 2 | 3 | 4 | 5;
  city: string;
  country: string;
  airport: string; // IATA code
  lat: number;
  lng: number;
  startDate: string;
  endDate: string;
  /** IANA timezone of the venue, e.g. "America/New_York". */
  timezone: string;
  /** Opening, ISO datetime with offset. */
  startsAt: string;
  /** Closing ceremony end, ISO datetime with offset. Return flights depart 4-5h later. */
  endsAt: string;
  /** Organizer arrival on the start day (Zoho), ISO datetime with offset. */
  organizerArrivalAt: string;
  assignmentCategory: AssignmentCategory;
  /** Set by admin when the event is designated for training. */
  trainingType?: TrainingEventType;
  attendees: number;
  staffRequired: 1 | 2; // 750+ attendees requires 2
  drivingRequired: boolean;
  travelCostTier: 1 | 2 | 3 | 4 | 5; // 1 = cheapest
  travelEase: 1 | 2 | 3 | 4 | 5; // 5 = easiest
  language: string;
  requests: {
    /** Requested coaCh ids. Boost only; not always honored. */
    staffPreference?: string[];
    hardwareExpertise?: boolean;
  };
}

export interface ScoreBreakdown {
  allocation: number; // availability vs event dates, 0-1
  travel: number; // 0-1
  eligibility: number; // 0-1
  total: number; // 0-1
}

export interface ChecklistItem {
  key:
    | "travel_approval"
    | "allocation_approval"
    | "book_travel"
    | "pre_event_call"
    | "print_checklist"
    | "sponsor_activations";
  done: boolean;
}

export interface Allocation {
  id: string;
  coachId: string;
  eventId: string;
  status: AllocationStatus;
  scores: ScoreBreakdown;
  checklist: ChecklistItem[];
  /** The box of equipment for this event, tracked on its own road to the venue. */
  eventPack?: EventPackStatus;
}
