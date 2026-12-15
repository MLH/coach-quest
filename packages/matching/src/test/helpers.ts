import type { AllocationCoach, MlhEvent } from "@coach-quest/shared";
import type { AvailabilityInput } from "../context";

let seq = 0;

export interface PersonSpec {
  id?: string;
  name?: string;
  type?: "Coach" | "Event Staff";
  airport?: string;
  events?: number;
  xp?: number;
  stamina?: number;
  monthsSinceLast?: number | null;
  license?: boolean | null;
  workshop?: boolean | null;
  stage?: AllocationCoach["allocation"]["completedTrainingStage"];
  canTrain?: boolean;
  wantsToTrain?: boolean;
  languages?: string[];
  skills?: AllocationCoach["profile"]["app"]["skills"];
  active?: boolean;
}

export function person(spec: PersonSpec = {}): AllocationCoach {
  const id = spec.id ?? `p${++seq}`;
  const name = spec.name ?? id;
  return {
    profile: {
      id,
      zoho: {
        recordId: id,
        displayName: name,
        firstName: name,
        lastName: "",
        preferredName: name,
        staffType: spec.type ?? "Coach",
        league: "Major League Hacking",
        active: spec.active ?? true,
        age: null,
        location: { city: "", region: "", country: "US" },
        preferredAirport: spec.airport ?? "JFK",
        startingLocation: "",
        calendlySlug: "",
        firstEvent: "",
        metrics: {
          assignments: spec.events ?? 5,
          lastAssignmentDate: null,
          monthsSinceLastAssignment: spec.monthsSinceLast === undefined ? 2 : spec.monthsSinceLast,
        },
        staffingHistory: [],
        art: { cartoon: null, reference: null },
        syncedAt: "2026-12-01T00:00:00Z",
      },
      app: {
        skills: spec.skills ?? [],
        eventPreferences: [],
        hasDriversLicense: spec.license === undefined ? true : spec.license,
        trainingProgress: null,
        workshopTrained: spec.workshop === undefined ? true : spec.workshop,
        coachOnCallTrained: null,
        availability: [],
        customSkills: [],
        photo: null,
        experience: spec.xp ?? 1000,
        stamina: spec.stamina ?? 80,
        achievements: [],
        updatedAt: "2026-12-01T00:00:00Z",
      },
    },
    allocation: {
      completedTrainingStage: spec.stage ?? null,
      canTrain: spec.canTrain ?? null,
      wantsToTrain: spec.wantsToTrain ?? null,
      languages: spec.languages ?? ["English"],
      requestedEventIds: [],
    },
  };
}

/** Fri–Sun weekend in Jan 2027 by Friday date. */
export const FRI = { jan8: "2027-01-08", jan15: "2027-01-15", jan22: "2027-01-22", jan29: "2027-01-29" };

export function event(spec: Partial<MlhEvent> & { friday?: string; kind?: "3-day" | "2-day" } = {}): MlhEvent {
  const { friday: f, kind: k, ...rest } = spec;
  const friday = f ?? FRI.jan15;
  const kind = k ?? "3-day";
  const start = kind === "3-day" ? friday : addDays(friday, 1);
  const end = addDays(friday, 2);
  const id = spec.id ?? `e${++seq}`;
  return {
    id,
    name: spec.name ?? `Hack ${id}`,
    league: "Major League Hacking",
    leaguePriority: 3,
    city: "Boston",
    country: "US",
    airport: "BOS",
    lat: 42.36,
    lng: -71.06,
    startDate: start,
    endDate: end,
    timezone: "America/New_York",
    startsAt: `${start}T18:00:00-05:00`,
    endsAt: `${end}T15:00:00-05:00`,
    organizerArrivalAt: `${start}T15:00:00-05:00`,
    assignmentCategory: "member",
    attendees: 300,
    staffRequired: 1,
    drivingRequired: false,
    travelCostTier: 2,
    travelEase: 4,
    language: "English",
    requests: {},
    ...rest,
  };
}

export function avail(friday: string, days: AvailabilityInput["days"] = ["fri", "sat", "sun"], homeBy?: AvailabilityInput["homeBy"]): AvailabilityInput {
  return { weekendStart: friday, days, homeBy: homeBy ?? { mode: "flexible" } };
}

function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
