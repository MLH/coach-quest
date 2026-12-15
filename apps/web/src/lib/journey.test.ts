import { describe, expect, it } from "vitest";
import { ALLOCATION_STAGES, JOURNEY_CHECKLIST, journeyCheckpoints } from "@coach-quest/shared";

describe("journeyCheckpoints", () => {
  it("lists the six stages then the nine checklist items", () => {
    const steps = journeyCheckpoints([]);
    expect(steps).toHaveLength(ALLOCATION_STAGES.length + JOURNEY_CHECKLIST.length);
    expect(steps[0]).toMatchObject({ key: "proposed", kind: "stage", done: false });
    expect(steps.at(-1)).toMatchObject({ key: "paired_reminders", kind: "checklist", done: false });
  });

  it("marks only what has actually happened", () => {
    const steps = journeyCheckpoints(["approved", "travel_approval"]);
    expect(steps.filter((step) => step.done).map((step) => step.key)).toEqual(["approved", "travel_approval"]);
  });

  it("keeps the plan's wording for the checklist", () => {
    const labels = journeyCheckpoints([]).map((step) => step.label);
    expect(labels).toContain("Travel approval");
    expect(labels).toContain("Paired-coaCh reminders");
    expect(labels).toContain("MLHer cartoons");
  });
});
