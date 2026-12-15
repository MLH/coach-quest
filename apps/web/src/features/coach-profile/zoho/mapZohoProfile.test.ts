import { describe, expect, it } from "vitest";
import { buildSyntheticZohoData } from "./syntheticRows";
import {
  ageFromDateOfBirth,
  buildProfile,
  deriveAchievements,
  mapStaffingHistory,
  seedExperience,
} from "./mapZohoProfile";
import { buildProfiles } from "../data/profileRepository";
import type { ZohoSyncSnapshot } from "./snapshot";
import { coachClass, favoriteEventType } from "@coach-quest/shared";

const data = buildSyntheticZohoData();
const mira = data.staff.find((staff) => staff.ID === "synthetic-1001")!;
const priya = data.staff.find((staff) => staff.ID === "synthetic-1003")!;
const aisha = data.staff.find((staff) => staff.ID === "synthetic-1005")!;
const jonah = data.staff.find((staff) => staff.ID === "synthetic-1004")!;

const assignmentsFor = (staffId: string) => data.assignments.filter((row) => row.Staff?.ID === staffId);

function snapshotOf(): ZohoSyncSnapshot {
  return {
    generatedAt: "2026-12-15T00:00:00.000Z",
    reports: { staff: "Staff_Report", assignments: "All_Member_Event_Assignments" },
    ...data,
  };
}

function profileFor(staff: (typeof data.staff)[number]) {
  return buildProfile({
    staff,
    assignments: assignmentsFor(staff.ID),
    syncedAt: "2026-12-15T00:00:00.000Z",
    now: new Date("2026-12-15T00:00:00.000Z"),
  });
}

describe("mapZohoProfile", () => {
  it("coerces Zoho's string booleans and keeps the identity fields", () => {
    const profile = profileFor(mira);
    expect(profile.zoho.active).toBe(true);
    expect(profile.zoho.league).toBe("NA");
    expect(profile.zoho.preferredAirport).toBe("AUS");
    expect(profile.zoho.calendlySlug).toBe("mira-okonjo");
  });

  it("reads active=false as inactive, not as a truthy string", () => {
    expect(profileFor(jonah).zoho.active).toBe(false);
  });

  it("derives age from the Zoho date of birth", () => {
    expect(profileFor(mira).zoho.age).toBe(27);
    expect(ageFromDateOfBirth("2001-01-19", new Date("2026-12-15T00:00:00Z"))).toBe(25);
    expect(ageFromDateOfBirth("19-Jan-2001", new Date("2026-12-15T00:00:00Z"))).toBe(25);
    expect(ageFromDateOfBirth("", new Date())).toBeNull();
    expect(ageFromDateOfBirth("not a date", new Date())).toBeNull();
  });

  it("counts a birthday that has not happened yet this year", () => {
    expect(ageFromDateOfBirth("2000-12-20", new Date("2026-12-15T00:00:00Z"))).toBe(25);
  });

  it("sorts staffing history newest first and reads the event name from the lookup", () => {
    const history = mapStaffingHistory(assignmentsFor(mira.ID));
    expect(history[0].eventName).toBe("HackUMass XIII - f2026");
    expect(history[history.length - 1].eventName).toBe("HackTX 2024 - f2024");
    expect(history.every((record, index) => index === 0 || record.startDate <= history[index - 1].startDate)).toBe(true);
  });

  it("carries lead, partners and attendee counts through", () => {
    const hackutd = mapStaffingHistory(assignmentsFor(mira.ID)).find((record) => record.eventName.startsWith("HackUTD"))!;
    expect(hackutd.lead).toBe(true);
    expect(hackutd.partners).toContain("Digi-key Hardware Lab");
    expect(hackutd.attendeeEstimate).toBe(1200);
    expect(hackutd.role).toBe("Coach");
  });

  it("reads first event, assignments and last allocation from the Staff record", () => {
    const zoho = profileFor(priya).zoho;
    expect(zoho.firstEvent).toBe("HackBMU 2023");
    expect(zoho.metrics.assignments).toBe(23);
    expect(zoho.metrics.lastAssignmentDate).toBe("2026-12-06");
    expect(zoho.staffingHistory).toHaveLength(8);
  });

  it("seeds XP from assignment history and nothing else", () => {
    // 23 events, 3 seeded rows are leads, senior bonus applies.
    expect(seedExperience(profileFor(priya).zoho)).toBe(23 * 150 + 3 * 100 + 300);
    expect(seedExperience(profileFor(aisha).zoho)).toBe(0);
  });

  it("awards badges from history rather than by hand", () => {
    const senior = deriveAchievements(profileFor(priya).zoho);
    expect(senior.find((badge) => badge.key === "senior")?.earnedAt).not.toBeNull();
    expect(senior.find((badge) => badge.key === "lead")?.earnedAt).not.toBeNull();
    expect(senior.find((badge) => badge.key === "globetrotter")?.earnedAt).toBeNull();

    const rookie = deriveAchievements(profileFor(aisha).zoho);
    expect(rookie.every((badge) => badge.earnedAt === null)).toBe(true);
  });

  it("starts coach-owned fields unset instead of inventing values", () => {
    const app = profileFor(mira).app;
    expect(app.hasDriversLicense).toBeNull();
    expect(app.trainingProgress).toBeNull();
    expect(app.workshopTrained).toBeNull();
    expect(app.coachOnCallTrained).toBeNull();
    expect(app.skills).toEqual([]);
    expect(app.customSkills).toEqual([]);
  });

  it("carries the cartoon paths the sync downloaded", () => {
    const withArt = buildProfile({
      staff: mira,
      assignments: assignmentsFor(mira.ID),
      syncedAt: "2026-12-15T00:00:00.000Z",
      cartoon: { cartoon: "coach-art/cartoon-synthetic-1001.svg", reference: "coach-art/reference-synthetic-1001.png" },
    });
    expect(withArt.zoho.art.cartoon).toBe("coach-art/cartoon-synthetic-1001.svg");
    expect(withArt.zoho.art.reference).toBe("coach-art/reference-synthetic-1001.png");

    const withoutArt = profileFor(aisha);
    expect(withoutArt.zoho.art.cartoon).toBeNull();
    expect(withoutArt.zoho.art.reference).toBeNull();
  });

  it("reads a lookup field's label instead of an object", () => {
    const withLookup = buildProfile({
      staff: { ...mira, Debut_Hackathon: { ID: "e1", semester_identifier: "uOttaHack - s2021", zc_display_value: "uOttaHack - s2021" } },
      assignments: assignmentsFor(mira.ID),
      syncedAt: "2026-12-15T00:00:00.000Z",
    });
    expect(withLookup.zoho.firstEvent).toBe("uOttaHack - s2021");
    expect(withLookup.zoho.firstEvent).not.toContain("object");
  });

  it("starts availability empty until the coaCh submits it", () => {
    expect(profileFor(mira).app.availability).toEqual([]);
  });

  it("keeps Zoho fields out of the editable half", () => {
    const editableKeys = Object.keys(profileFor(mira).app);
    for (const zohoOnly of ["age", "preferredAirport", "staffingHistory", "firstEvent", "calendlySlug", "league"]) {
      expect(editableKeys).not.toContain(zohoOnly);
    }
  });

  it("ignores assignment rows whose event dates are missing", () => {
    expect(
      mapStaffingHistory([{ ID: "broken", Staff: { ID: mira.ID }, Member_Event_Application: { start_date: "" } }]),
    ).toEqual([]);
  });
});

describe("card derivations", () => {
  it("classes a coaCh by events staffed", () => {
    expect(coachClass(0)).toBe("Rookie");
    expect(coachClass(1)).toBe("Coach");
    expect(coachClass(10)).toBe("Senior");
  });

  it("picks the league a coaCh staffs most as their favourite", () => {
    const profile = profileFor(priya);
    expect(favoriteEventType(profile.zoho.staffingHistory, profile.app.eventPreferences)).toBe("APAC");
    expect(favoriteEventType([], ["EMEA"])).toBe("EMEA");
    expect(favoriteEventType([], [])).toBe("");
  });
});

describe("buildProfiles", () => {
  it("generates one profile per coaCh and groups history by staff", () => {
    const profiles = buildProfiles(snapshotOf(), {});
    expect(profiles).toHaveLength(data.staff.length);
    const miraProfile = profiles.find((profile) => profile.zoho.recordId === mira.ID)!;
    expect(miraProfile.zoho.staffingHistory).toHaveLength(assignmentsFor(mira.ID).length);
  });

  it("applies coach edits to the editable half only", () => {
    const profiles = buildProfiles(snapshotOf(), {
      [mira.ID]: { skills: ["hardware", "web"], hasDriversLicense: true },
    });
    const edited = profiles.find((profile) => profile.id === mira.ID)!;
    expect(edited.app.skills).toEqual(["hardware", "web"]);
    expect(edited.app.hasDriversLicense).toBe(true);
    expect(edited.zoho.displayName).toBe("Mira Okonjo");
    expect(edited.zoho.metrics.assignments).toBe(14);

    const untouched = profiles.find((profile) => profile.id === priya.ID)!;
    expect(untouched.app.skills).toEqual([]);
  });

  it("persists a submitted weekend through the editable half", () => {
    const profiles = buildProfiles(snapshotOf(), {
      [mira.ID]: {
        availability: [
          {
            weekendStart: "2027-01-15",
            days: ["fri", "sat", "sun"],
            homeBy: { mode: "time", time: "17:30", timeZone: "America/Chicago" },
            note: "",
            submittedAt: "2026-12-15T00:00:00.000Z",
          },
        ],
      },
    });
    const submitted = profiles.find((profile) => profile.id === mira.ID)!;
    expect(submitted.app.availability).toHaveLength(1);
    expect(submitted.app.availability[0].days).toEqual(["fri", "sat", "sun"]);
    expect(submitted.app.availability[0].homeBy).toEqual({
      mode: "time",
      time: "17:30",
      timeZone: "America/Chicago",
    });
    expect(submitted.zoho.staffingHistory.length).toBeGreaterThan(0);
  });
});

describe("event location for the map", () => {
  const withEvent = (overrides: Record<string, unknown>) => ({
    ...assignmentsFor(mira.ID)[0],
    ...overrides,
  });

  it("prefers the event's own city over the hotel's", () => {
    const profile = buildProfile({
      staff: mira,
      assignments: [
        withEvent({
          Hotel_Address_City: "Tempe",
          Hotel_Address_Country: "USA",
          Event_City: "Phoenix",
          Event_Country: "US",
        }),
      ],
      syncedAt: "2026-12-15T00:00:00.000Z",
    });
    expect(profile.zoho.staffingHistory[0].eventLocation.city).toBe("Phoenix");
    expect(profile.zoho.staffingHistory[0].eventLocation.country).toBe("US");
  });

  it("falls back to the hotel when the import has no event", () => {
    const profile = buildProfile({
      staff: mira,
      assignments: [withEvent({ Hotel_Address_City: "Tempe", Hotel_Address_Country: "USA" })],
      syncedAt: "2026-12-15T00:00:00.000Z",
    });
    expect(profile.zoho.staffingHistory[0].eventLocation.city).toBe("Tempe");
  });

  it("takes real coordinates but refuses the 0/0 stub", () => {
    const real = buildProfile({
      staff: mira,
      assignments: [withEvent({ Event_Lat: "33.4242", Event_Lng: "-111.9281" })],
      syncedAt: "2026-12-15T00:00:00.000Z",
    });
    expect(real.zoho.staffingHistory[0].eventCoordinates).toEqual({ lat: 33.4242, lon: -111.9281 });

    const stub = buildProfile({
      staff: mira,
      assignments: [withEvent({ Event_Lat: "0", Event_Lng: "0" })],
      syncedAt: "2026-12-15T00:00:00.000Z",
    });
    expect(stub.zoho.staffingHistory[0].eventCoordinates).toBeNull();
  });

  it("reads whether Zoho has the trip arranged", () => {
    const booked = buildProfile({
      staff: mira,
      assignments: [withEvent({ Travel_Confirmation: "Travel Booked" })],
      syncedAt: "2026-12-15T00:00:00.000Z",
    });
    expect(booked.zoho.staffingHistory[0].travelBooked).toBe(true);

    const driving = buildProfile({
      staff: mira,
      assignments: [withEvent({ Travel_Details: "Driving to the event" })],
      syncedAt: "2026-12-15T00:00:00.000Z",
    });
    expect(driving.zoho.staffingHistory[0].travelBooked).toBe(true);

    const none = buildProfile({
      staff: mira,
      assignments: [withEvent({ Travel_Details: "No travel" })],
      syncedAt: "2026-12-15T00:00:00.000Z",
    });
    expect(none.zoho.staffingHistory[0].travelBooked).toBe(false);
  });

  it("carries the event pack's status, and leaves it unset when the import has none", () => {
    const moving = buildProfile({
      staff: mira,
      assignments: [withEvent({ Event_Pack_Status: "In Transit" })],
      syncedAt: "2026-12-15T00:00:00.000Z",
    });
    expect(moving.zoho.staffingHistory[0].eventPack).toBe("in_transit");

    const unknownStatus = buildProfile({
      staff: mira,
      assignments: [withEvent({ Event_Pack_Status: "somewhere in Ohio" })],
      syncedAt: "2026-12-15T00:00:00.000Z",
    });
    expect(unknownStatus.zoho.staffingHistory[0].eventPack).toBeUndefined();
  });
});
