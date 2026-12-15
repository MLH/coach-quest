import { describe, expect, it } from "vitest";
import { ageBand } from "@coach-quest/shared";
import { stagesCompleted } from "@coach-quest/shared";
import {
  ALLOCATION_STAGES,
  JOURNEY_CHECKLIST,
  eventPackProgress,
  eventPackStatusLabel,
  journeyCheckpoints,
} from "@coach-quest/shared";

describe("journeyCheckpoints", () => {
  it("lists the six stages then the checklist tasks", () => {
    const steps = journeyCheckpoints([]);
    expect(steps).toHaveLength(ALLOCATION_STAGES.length + JOURNEY_CHECKLIST.length);
    expect(steps[0]).toMatchObject({ key: "proposed", kind: "stage", done: false });
    expect(steps.at(-1)).toMatchObject({ key: "sponsor_activations", kind: "checklist", done: false });
  });

  it("marks only what has actually happened", () => {
    const steps = journeyCheckpoints(["approved", "travel_approval"]);
    expect(steps.filter((step) => step.done).map((step) => step.key)).toEqual(["approved", "travel_approval"]);
  });

  it("keeps only the tasks a coaCh or MLH actually closes", () => {
    const labels = journeyCheckpoints([]).map((step) => step.label);
    expect(labels).toContain("Travel approval");
    expect(labels).toContain("Sponsor activations");
    expect(labels).not.toContain("T-shirts");
    expect(labels).not.toContain("MLHer cartoons");
    expect(labels).not.toContain("Paired-coaCh reminders");
  });

  it("says who closes each task, so a coaCh cannot tick MLH's", () => {
    const checklist = journeyCheckpoints([]).filter((step) => step.kind === "checklist");
    expect(checklist.filter((step) => step.owner === "coach").map((step) => step.key)).toEqual([
      "pre_event_call",
      "print_checklist",
      "sponsor_activations",
    ]);
    expect(checklist.filter((step) => step.owner === "staff").map((step) => step.key)).toEqual([
      "travel_approval",
      "allocation_approval",
    ]);
  });
});

describe("the event pack", () => {
  it("tracks how far the parcel has got, from nothing to delivered", () => {
    expect(eventPackProgress("not_started")).toBe(0);
    expect(eventPackProgress("delivered")).toBe(1);
    expect(eventPackProgress("in_transit")).toBeGreaterThan(eventPackProgress("packing"));
  });

  it("names each status in words", () => {
    expect(eventPackStatusLabel("in_transit")).toBe("In transit");
    expect(eventPackStatusLabel("delivered")).toBe("Delivered at the venue");
  });
});

describe("ageBand", () => {
  it("says under 21 for anyone 20 or younger and never shows a number", () => {
    expect(ageBand(18)).toBe("Under 21");
    expect(ageBand(20)).toBe("Under 21");
    expect(ageBand(21)).toBe("21+");
    expect(ageBand(42)).toBe("21+");
    expect(ageBand(null)).toBeNull();
  });
});

describe("stagesCompleted", () => {
  const base = { startDate: "2027-01-08", endDate: "2027-01-10", travelBooked: false };

  it("leaves an unbooked assignment at proposed", () => {
    expect(stagesCompleted(base, "2026-12-15")).toEqual(["proposed"]);
  });

  it("closes approval, travel and staffing once Zoho has the travel booked", () => {
    expect(stagesCompleted({ ...base, travelBooked: true }, "2026-12-15")).toEqual([
      "proposed",
      "approved",
      "travel_booked",
      "staffed",
    ]);
  });

  it("closes the event itself once it is in the past", () => {
    expect(stagesCompleted({ ...base, travelBooked: true }, "2027-02-01")).toContain("completed");
    expect(stagesCompleted(base, "2027-02-01")).toEqual(["proposed", "completed"]);
  });
});
