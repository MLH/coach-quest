import { describe, expect, it } from "vitest";
import {
  applyEventOverrides,
  firstMondayOf,
  geminiConfigured,
  geminiFromEnv,
  inputsHash,
  monthAfter,
  monthBefore,
  runMonth,
} from "./run.mjs";

/** Shapes only: every value here is made up. */
function event(over = {}) {
  return {
    id: "e1",
    name: "Fake Hack",
    league: "NA",
    leaguePriority: 2,
    city: "Toronto",
    country: "Canada",
    airport: "YYZ",
    lat: 43.66,
    lng: -79.39,
    startDate: "2027-01-15",
    endDate: "2027-01-17",
    timezone: "America/Toronto",
    startsAt: "2027-01-15T17:00:00-05:00",
    endsAt: "2027-01-17T14:00:00-05:00",
    organizerArrivalAt: "2027-01-15T11:00:00-05:00",
    assignmentCategory: "member",
    attendees: 300,
    staffRequired: 1,
    drivingRequired: false,
    travelCostTier: 3,
    travelEase: 3,
    language: "en",
    requests: {},
    ...over,
  };
}

function coach(id, over = {}) {
  return {
    profile: {
      id,
      zoho: {
        recordId: id,
        displayName: id,
        firstName: id,
        lastName: "",
        preferredName: id,
        staffType: "Coach",
        league: "NA",
        active: true,
        age: null,
        location: { city: "Boston", region: "MA", country: "USA" },
        preferredAirport: "BOS",
        startingLocation: "",
        calendlySlug: "",
        firstEvent: "",
        metrics: { assignments: 12, lastAssignmentDate: null, monthsSinceLastAssignment: 2 },
        staffingHistory: [],
        art: { cartoon: null, reference: null },
        syncedAt: "",
      },
      app: {
        skills: [],
        customSkills: [],
        eventPreferences: [],
        hasDriversLicense: null,
        trainingProgress: null,
        workshopTrained: null,
        coachOnCallTrained: null,
        availability: [{ weekendStart: "2027-01-15", days: ["fri", "sat", "sun"], homeBy: { mode: "flexible" }, note: "", submittedAt: "" }],
        photo: null,
        experience: 500,
        stamina: 80,
        achievements: [],
        updatedAt: "",
      },
    },
    allocation: { completedTrainingStage: "first_solo", canTrain: false, wantsToTrain: false, languages: [], requestedEventIds: [], ...over },
  };
}

describe("running a month", () => {
  it("proposes staff and explains itself without Gemini", async () => {
    const result = await runMonth({ month: "2027-01", runDate: "2026-12-07", events: [event()], coaches: [coach("a"), coach("b")] });
    expect(result.proposals).toHaveLength(1);
    expect(result.proposals[0].slots[0].coachId).toBeTruthy();
    expect(result.proposals[0].slots[0].score?.explanation).toContain(":");
    expect(result.flags.map((flag) => flag.code)).toContain("llm_unavailable");
  });

  it("leaves an unstaffed event visible rather than dropping it", async () => {
    const result = await runMonth({ month: "2027-01", runDate: "2026-12-07", events: [event()], coaches: [coach("new", { completedTrainingStage: "none" })] });
    expect(result.proposals[0].slots[0].coachId).toBeNull();
    expect(result.proposals[0].flags.map((flag) => flag.code)).toContain("unstaffed");
  });
});

describe("admin corrections", () => {
  it("overrides what Zoho got wrong, without touching the imported event", () => {
    const imported = [event()];
    const corrected = applyEventOverrides(imported, {
      e1: {
        leaguePriority: 1,
        staffRequired: 2,
        airport: "yyz",
        coordinates: { lat: 1, lng: 2 },
        language: "fr",
        drivingRequired: true,
        trainingType: "paired",
      },
    });
    expect(corrected[0]).toMatchObject({
      leaguePriority: 1,
      staffRequired: 2,
      airport: "YYZ",
      lat: 1,
      lng: 2,
      language: "fr",
      drivingRequired: true,
      trainingType: "paired",
    });
    expect(imported[0].leaguePriority).toBe(2);
    expect(imported[0].trainingType).toBeUndefined();
  });

  it("can take a training designation back off an event", () => {
    const [corrected] = applyEventOverrides([event({ trainingType: "paired" })], { e1: { trainingType: null } });
    expect(corrected.trainingType).toBeUndefined();
  });
});

describe("run bookkeeping", () => {
  it("hashes what the run was given, and notices a change", () => {
    const base = { month: "2027-01", runDate: "2026-12-07", events: [event()], coaches: [coach("a")] };
    const first = inputsHash(base);
    expect(first).toBe(inputsHash(base));
    expect(first).not.toBe(inputsHash({ ...base, coaches: [coach("a", { canTrain: true })] }));
    expect(first).toHaveLength(16);
  });

  it("knows when Gemini is configured without exposing the key", () => {
    expect(geminiConfigured({})).toBe(false);
    expect(geminiConfigured({ GEMINI_API_KEY: "k", GEMINI_MODEL: "m", GEMINI_BASE_URL: "u" })).toBe(true);
    expect(geminiFromEnv({})).toBeNull();
  });
});

describe("allocation calendar", () => {
  it("allocates a month on the first Monday of the month before it", () => {
    expect(firstMondayOf("2026-12")).toBe("2026-12-07");
    expect(firstMondayOf("2027-01")).toBe("2027-01-04");
    expect(firstMondayOf("2027-02")).toBe("2027-02-01");
    expect(monthBefore("2027-01")).toBe("2026-12");
    expect(monthBefore("2027-01".replace("01", "01"))).toBe("2026-12");
    expect(monthAfter("2026-12")).toBe("2027-01");
  });
});
