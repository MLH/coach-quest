import { describe, expect, it } from "vitest";
import { buildCoaches, deriveTrainingStage, resolveStage } from "./coaches.mjs";

/** Shapes only: every value here is made up. */
function staffRow(over = {}) {
  return {
    ID: "c1",
    Display_Name: "Ada Fake",
    Preferred_Name: "Ada",
    Type: "Coach",
    League: "NA",
    Active: "true",
    Address_City: "Boston",
    Address_Region: "MA",
    Address_Country_Code: "USA",
    Preferred_Airport: "BOS",
    Number_of_Assignments: "12",
    Date_of_Last_Assignment: "2026-11-15",
    Months_Since_Last_Assignment: "1",
    ...over,
  };
}

describe("training stage", () => {
  it("reads the furthest milestone Zoho has", () => {
    expect(deriveTrainingStage(staffRow())).toBe("none");
    expect(deriveTrainingStage(staffRow({ Cohort_Hackathon: { ID: "e1" } }))).toBe("cohort");
    expect(deriveTrainingStage(staffRow({ Cohort_Hackathon: { ID: "e1" }, Paired_Hackathon: { ID: "e2" } }))).toBe("paired");
    expect(deriveTrainingStage(staffRow({ Debut_Hackathon: { ID: "e2" }, First_Solo: { ID: "e3" } }))).toBe("first_solo");
  });

  it("ignores an empty lookup, which is how Zoho says 'not set'", () => {
    expect(deriveTrainingStage(staffRow({ First_Solo: {}, Debut_Hackathon: "" }))).toBe("none");
  });

  it("lets an admin correction win, and says so when Zoho disagrees", () => {
    const row = staffRow({ Cohort_Hackathon: { ID: "e1" }, Debut_Hackathon: { ID: "e2" } });
    const resolved = resolveStage(row, { completedTrainingStage: "paired", updatedAt: "2026-12-10T00:00:00Z" });
    expect(resolved).toMatchObject({ stage: "paired", source: "admin", derived: "debut", disagrees: true });
    expect(resolveStage(row, {}).disagrees).toBe(false);
  });
});

describe("buildCoaches", () => {
  it("maps the fields the engine reads and leaves the rest alone", () => {
    const { coaches } = buildCoaches({
      staff: [staffRow()],
      assignments: [],
      inputs: {
        coaches: { c1: { languages: ["en", "fr"], canTrain: true, wantsToTrain: false, skills: ["hardware"], experience: 900, stamina: 55 } },
        availability: { c1: [{ weekendStart: "2027-01-15", days: ["fri", "sat", "sun"], homeBy: { mode: "flexible" } }] },
      },
    });
    const coach = coaches[0];
    expect(coach.profile).toMatchObject({
      id: "c1",
      zoho: { staffType: "Coach", active: true, preferredAirport: "BOS", metrics: { assignments: 12, monthsSinceLastAssignment: 1 } },
      app: { skills: ["hardware"], hasDriversLicense: null, stamina: 55, experience: 900 },
    });
    expect(coach.allocation).toEqual({
      completedTrainingStage: "none",
      canTrain: true,
      wantsToTrain: false,
      languages: ["en", "fr"],
      requestedEventIds: [],
    });
    expect(coach.profile.app.availability).toHaveLength(1);
    expect(coach.profile.zoho.staffingHistory).toEqual([]);
    expect(coach.profile.app.art).toBeUndefined();
  });

  it("keeps an opted-out coaCh inactive, since that is the one hard exclusion", () => {
    const { coaches } = buildCoaches({ staff: [staffRow({ Active: "false" })] });
    expect(coaches[0].profile.zoho.active).toBe(false);
  });

  it("defaults a coaCh with no inputs to rested and untrained, and reports the zeros", () => {
    const { coaches } = buildCoaches({ staff: [staffRow({ Type: "Event Staff" })] });
    expect(coaches[0].profile.app).toMatchObject({ stamina: 100, experience: 0, hasDriversLicense: null });
    expect(coaches[0].allocation.completedTrainingStage).toBe("none");
    expect(coaches[0].allocation.canTrain).toBe(false);
  });

  it("lists the stage disagreements for the Prepare screen", () => {
    const { stageNotes } = buildCoaches({
      staff: [staffRow({ Debut_Hackathon: { ID: "e2" } })],
      inputs: { coaches: { c1: { completedTrainingStage: "paired", updatedAt: "2026-12-10T00:00:00Z" } } },
    });
    expect(stageNotes).toEqual([
      { coachId: "c1", name: "Ada", derived: "debut", recorded: "paired", confirmedAt: "2026-12-10T00:00:00Z" },
    ]);
  });
});
