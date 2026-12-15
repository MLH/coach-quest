// HARD rules (RULES.md). Deterministic; Gemini never sees or changes these.
import type { TrainingEventType } from "@coach-quest/shared";
import { weekendAvailability, type Context, type EventInfo, type Person } from "./context";

/** What the person would be doing at the event. */
export type Assignment =
  | { role: "staff" }
  | { role: "trainer"; training: TrainingEventType }
  | { role: "trainee"; training: TrainingEventType };

export interface EligibilityResult {
  eligible: boolean;
  /** Failed rule ids from RULES.md with a short reason. */
  failed: { rule: string; reason: string }[];
}

const PREVIOUS_STAGE: Record<TrainingEventType, Person["stage"]> = {
  cohort: "none",
  paired: "cohort",
  debut: "paired",
};

export function checkEligibility(person: Person, info: EventInfo, assignment: Assignment, ctx: Context): EligibilityResult {
  const failed: EligibilityResult["failed"] = [];
  const fail = (rule: string, reason: string) => failed.push({ rule, reason });
  const { event } = info;

  if (!person.active) fail("4.6", "opted out (inactive in Zoho)");
  if (event.assignmentCategory !== "member") fail("0.1", "not a member event");
  if (!info.friday || !info.kind) fail("0.1", "non-standard event dates; allocate manually");

  // Availability (1.1, 1.2). Cohort trainees also need Friday (training day, 2.4).
  if (info.friday && info.kind) {
    const avail = weekendAvailability(person, info.friday);
    const needsFriday =
      info.kind === "3-day" || (assignment.role === "trainee" && assignment.training === "cohort");
    const needed = needsFriday ? ["fri", "sat", "sun"] : ["sat", "sun"];
    if (!avail) fail("1.2", "no availability submitted for this weekend");
    else if (!needed.every((d) => avail.days.includes(d as never)))
      fail("1.2", `availability doesn't cover ${needsFriday ? "Fri–Sun" : "Sat–Sun"}`);
  }

  // Driver's licence, coaChes only (3.1).
  if (event.drivingRequired && person.staffType === "coach" && person.hasLicense !== true)
    fail("3.1", "driving required and no driver's licence on record");

  // Training pipeline (2.1) and size limits (2.5, 2.6a, 2.11).
  const { trainingEventSize, firstSoloSize } = ctx.config;
  if (assignment.role === "staff") {
    if (person.stage !== "debut" && person.stage !== "first_solo")
      fail("2.1", `training not finished (last stage: ${person.stage})`);
    if (person.stage === "debut" && event.attendees > firstSoloSize.hardMax)
      fail("2.11", `First Solo limited to ${firstSoloSize.hardMax} attendees`);
  } else {
    if (event.attendees > trainingEventSize.hardMax)
      fail("2.6a", `training events limited to ${trainingEventSize.hardMax} attendees`);
    if (assignment.training === "cohort" && info.kind !== "2-day")
      fail("2.4", "cohort must be hosted at a Sat–Sun hackathon");
  }
  if (assignment.role === "trainee") {
    if (person.stage !== PREVIOUS_STAGE[assignment.training])
      fail("2.1", `${assignment.training} requires last stage "${PREVIOUS_STAGE[assignment.training]}", has "${person.stage}"`);
  }
  if (assignment.role === "trainer") {
    if (person.stage !== "first_solo") fail("2.1", "trainer must be fully trained");
    if (assignment.training === "cohort") {
      if (person.staffType !== "event_staff") fail("2.4", "cohort is led by Event Staff");
    } else if (!person.canTrain) {
      fail("2.8", "not marked as able to train (admin)");
    }
  }

  return { eligible: failed.length === 0, failed };
}
