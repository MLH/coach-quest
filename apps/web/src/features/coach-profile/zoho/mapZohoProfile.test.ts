import { describe, expect, it } from "vitest";
import { buildSyntheticZohoData } from "./syntheticRows";
import {
  buildProfile,
  deriveAchievements,
  mapAvailability,
  mapStaffingHistory,
  seedExperience,
  type ZohoAssignmentRow,
  type ZohoAvailabilityRow,
} from "./mapZohoProfile";
import { buildProfiles } from "../data/profileRepository";
import type { ZohoSyncSnapshot } from "./snapshot";

const data = buildSyntheticZohoData();
const mira = data.staff.find((s) => s.ID === "synthetic-1001")!;
const priya = data.staff.find((s) => s.ID === "synthetic-1003")!;
const aisha = data.staff.find((s) => s.ID === "synthetic-1005")!;
const conner = data.staff.find((s) => s.ID === "synthetic-1004")!;

const assignmentsFor = (staffId: string) => data.assignments.filter((a) => a.Staff?.ID === staffId);
const availabilityFor = (staffId: string) => data.availability.filter((a) => a.Staff?.ID === staffId);

const allStaffFields = [...new Set(data.staff.flatMap((row) => Object.keys(row)))];

function snapshotOf(staffFields?: string[]): ZohoSyncSnapshot {
  return {
    generatedAt: "2026-12-15T00:00:00.000Z",
    reports: { staff: "Staff_Report", assignments: "All_Member_Event_Assignments", availability: "All_Availabilities" },
    ...(staffFields ? { staffFields } : {}),
    ...data,
  } as ZohoSyncSnapshot;
}

function profileFor(staffId: string) {
  const staff = data.staff.find((s) => s.ID === staffId)!;
  return buildProfile({
    staff,
    assignments: assignmentsFor(staffId),
    availability: availabilityFor(staffId),
    syncedAt: "2026-12-15T00:00:00.000Z",
  });
}

describe("mapZohoProfile", () => {
  it("coerces Zoho's string booleans and dates", () => {
    const profile = profileFor(mira.ID);
    expect(profile.zoho.active).toBe(true);
    expect(profile.zoho.travel.sharesHotelRooms).toBe(true);
    expect(profile.zoho.startDate).toBe("2024-08-19");
    expect(profile.zoho.metrics.assignments).toBe(14);
    expect(profile.zoho.links.calendlySlug).toBe("mira-okonjo");
  });

  it("treats active=false and missing share-rooms as false, not truthy strings", () => {
    const profile = profileFor(conner.ID);
    expect(profile.zoho.active).toBe(false);
    expect(profile.zoho.travel.sharesHotelRooms).toBe(false);
  });

  it("sorts staffing history newest first and reads the event name from the lookup", () => {
    const history = mapStaffingHistory(assignmentsFor(mira.ID));
    expect(history[0].eventName).toBe("HackUMass XIII - f2026");
    expect(history[history.length - 1].eventName).toBe("HackTX 2024 - f2024");
    expect(history.every((record, index) => index === 0 || record.startDate <= history[index - 1].startDate)).toBe(true);
  });

  it("carries lead, acknowledgement and partner categories through", () => {
    const history = mapStaffingHistory(assignmentsFor(mira.ID));
    const hackutd = history.find((record) => record.eventName.startsWith("HackUTD"))!;
    expect(hackutd.lead).toBe(true);
    expect(hackutd.acknowledged).toBe(true);
    expect(hackutd.partners).toContain("Digi-key Hardware Lab");
    expect(hackutd.attendeeEstimate).toBe(1200);
  });

  it("maps availability flags onto one status each", () => {
    const windows = mapAvailability(availabilityFor(mira.ID));
    expect(windows.map((w) => w.status)).toEqual(["full", "saturday-sunday", "full", "if-needed"]);
    const unavailable = mapAvailability(availabilityFor(priya.ID)).find((w) => w.status === "unavailable");
    expect(unavailable?.weekendStart).toBe("2027-02-12");
  });

  it("reads onboarding state from the Staff checkboxes", () => {
    const signedAgreement = profileFor(aisha.ID).zoho.onboarding.find(
      (item) => item.key === "Coach_Contractor_Agreement_Signed",
    );
    expect(signedAgreement?.done).toBe(false);
    const staffForm = profileFor(aisha.ID).zoho.onboarding.find((item) => item.key === "Staff_Form_Completed");
    expect(staffForm?.done).toBe(true);
  });

  it("seeds XP from assignment history and nothing else", () => {
    const priyaZoho = profileFor(priya.ID).zoho;
    // 23 events in the metric, 3 of the seeded rows are leads, senior bonus applies.
    expect(seedExperience(priyaZoho)).toBe(23 * 150 + 3 * 100 + 300);
    expect(seedExperience(profileFor(aisha.ID).zoho)).toBe(0);
  });

  it("awards badges from history rather than by hand", () => {
    const senior = deriveAchievements(profileFor(priya.ID).zoho);
    expect(senior.find((b) => b.key === "senior")?.earnedAt).not.toBeNull();
    expect(senior.find((b) => b.key === "globe-trotter")?.earnedAt).toBeNull();
    expect(senior.find((b) => b.key === "hardware-hero")?.earnedAt).not.toBeNull();

    const rookie = deriveAchievements(profileFor(aisha.ID).zoho);
    expect(rookie.every((badge) => badge.earnedAt === null)).toBe(true);
  });

  it("leaves an empty assignment history as an empty list, not a crash", () => {
    const profile = profileFor(aisha.ID);
    expect(profile.zoho.staffingHistory).toEqual([]);
    expect(profile.zoho.metrics.assignments).toBe(0);
    expect(profile.app.achievements.every((badge) => badge.earnedAt === null)).toBe(true);
  });

  it("keeps Zoho fields out of the editable half", () => {
    const profile = profileFor(mira.ID);
    const editableKeys = Object.keys(profile.app);
    expect(editableKeys).not.toContain("email");
    expect(editableKeys).not.toContain("staffingHistory");
    expect(editableKeys).not.toContain("onboarding");
  });

  it("ignores assignment rows whose event dates are missing", () => {
    const broken = {
      ID: "a-broken",
      Staff: { ID: mira.ID },
      Member_Event_Application: { start_date: "", end_date: "" },
    } as ZohoAssignmentRow;
    expect(mapStaffingHistory([broken])).toEqual([]);
  });

  it("reports a checkbox the Zoho report does not expose as unknown, never as unticked", () => {
    const reported = new Set(allStaffFields.filter((field) => field !== "Added_to_Topicbox"));
    const profile = buildProfile({
      staff: priya,
      assignments: assignmentsFor(priya.ID),
      availability: availabilityFor(priya.ID),
      syncedAt: "2026-12-15T00:00:00.000Z",
      reportedFields: reported,
    });
    const topicbox = profile.zoho.onboarding.find((item) => item.key === "Added_to_Topicbox");
    expect(topicbox?.done).toBeNull();

    const slack = profile.zoho.onboarding.find((item) => item.key === "Added_to_Slack");
    expect(slack?.done).toBe(true);

    const unreported = profile.zoho.onboarding.find(
      (item) => item.key === "Completed_W9_W8_BEN_Added_to_Drive" && !allStaffFields.includes(item.key),
    );
    if (unreported) expect(unreported.done).toBeNull();
  });

  it("treats every checkbox as reported when no field list is given", () => {
    const profile = profileFor(aisha.ID);
    expect(profile.zoho.onboarding.every((item) => item.done !== null)).toBe(true);
  });

  it("ignores availability rows without a weekend start", () => {
    const broken = { ID: "w-broken", Staff: { ID: mira.ID } } as ZohoAvailabilityRow;
    expect(mapAvailability([broken])).toEqual([]);
  });
});

describe("buildProfiles", () => {
  it("generates one profile per coaCh and groups history by staff", () => {
    const profiles = buildProfiles(snapshotOf(allStaffFields), {});
    expect(profiles).toHaveLength(data.staff.length);
    const miraProfile = profiles.find((p) => p.zoho.recordId === mira.ID)!;
    expect(miraProfile.zoho.staffingHistory).toHaveLength(assignmentsFor(mira.ID).length);
    expect(miraProfile.zoho.availability).toHaveLength(availabilityFor(mira.ID).length);
  });

  it("applies local edits only to the editable half", () => {
    const profiles = buildProfiles(snapshotOf(allStaffFields), {
      [mira.ID]: { headline: "Hardware gremlin", skills: ["hardware", "web"] },
    });
    const edited = profiles.find((p) => p.id === mira.ID)!;
    expect(edited.app.headline).toBe("Hardware gremlin");
    expect(edited.app.skills).toEqual(["hardware", "web"]);
    expect(edited.zoho.displayName).toBe("Mira Okonjo");

    const untouched = profiles.find((p) => p.id === priya.ID)!;
    expect(untouched.app.headline).toBe("");
  });
});
