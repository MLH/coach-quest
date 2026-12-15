// SCORE rules (RULES.md). All parts are 0-1; total is the weighted sum.
import type { ScoreBreakdown } from "@coach-quest/shared";
import { weekendAvailability, type Context, type EventInfo, type Person } from "./context";
import type { Assignment } from "./eligibility";
import { addDays, formatHours, HOUR_MS, localHour, zonedTimeToUtc } from "./time";

export interface PairScore {
  scores: ScoreBreakdown;
  /** Plain-language reasons, used for the deterministic explanation. */
  reasons: string[];
  /** Facts for flags and for Gemini. */
  facts: {
    flightHours: number | null;
    /** Must leave before the travel day (early start / long trip). */
    leavesBeforeTravelDay: boolean;
    departsAfterFivePm: boolean;
    returnAfterDeadline: boolean;
    homeByMissing: boolean;
    availabilityKind: "3-day" | "2-day" | null;
  };
}

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const BOOST = { language: 0.1, spanishInSpain: 0.2, hardware: 0.1, staffPreference: 0.15, coc: 0.05, requested: 0.1, wantsToTrain: 0.1 };
/** coaChes come before Event Staff unless the event was requested (0.4). */
const EVENT_STAFF_FACTOR = 0.85;

export function scorePair(person: Person, info: EventInfo, assignment: Assignment, ctx: Context): PairScore {
  const { event } = info;
  const reasons: string[] = [];
  const avail = info.friday ? weekendAvailability(person, info.friday) : undefined;
  const availabilityKind = avail
    ? ["fri", "sat", "sun"].every((d) => avail.days.includes(d as never))
      ? "3-day"
      : "2-day"
    : null;

  // Allocation fit (1.3): 3-day people prefer 3-day events.
  let allocation = 1;
  if (info.kind === "2-day" && availabilityKind === "3-day" && assignment.role === "staff") {
    allocation = 0.8;
    reasons.push("available Fri–Sun (kept for 3-day events where possible)");
  } else if (availabilityKind) {
    reasons.push(`available ${availabilityKind === "3-day" ? "Fri–Sun" : "Sat–Sun"}`);
  }

  // Travel (1.4–1.8), mock estimates.
  let travel = 0.5;
  const facts: PairScore["facts"] = {
    flightHours: null,
    leavesBeforeTravelDay: false,
    departsAfterFivePm: false,
    returnAfterDeadline: false,
    homeByMissing: false,
    availabilityKind,
  };
  const est = ctx.travel.estimate(person.homeAirport, event.airport);
  if (!est) {
    reasons.push(`no travel estimate for ${person.homeAirport || "?"} → ${event.airport}`);
  } else {
    facts.flightHours = est.flightHours;
    const travelDay = addDays(event.startDate, -1);
    const mustLand = Date.parse(event.organizerArrivalAt) - (est.groundTransferMinutes + 30) * 60_000;
    const latestDeparture = mustLand - est.flightHours * HOUR_MS;
    const travelDay5pm = zonedTimeToUtc(travelDay, "17:00", est.originTimeZone);
    const travelDay6am = zonedTimeToUtc(travelDay, "06:00", est.originTimeZone);
    let timing: number;
    if (latestDeparture >= travelDay5pm) {
      timing = 1;
      facts.departsAfterFivePm = true;
    } else if (latestDeparture >= travelDay6am) {
      const hour = localHour(latestDeparture, est.originTimeZone);
      timing = 0.5 + 0.5 * ((hour - 6) / 11);
      reasons.push(`must leave by ~${Math.floor(hour)}:00 on travel day to meet organizer arrival`);
    } else {
      timing = 0.2;
      facts.leavesBeforeTravelDay = true;
      reasons.push("would need to leave before the usual travel day");
    }
    const distance = 1 - Math.min(est.flightHours, 12) / 12;
    travel = 0.6 * timing + 0.4 * distance;
    reasons.push(est.flightHours === 0 ? "local, no flight" : `~${formatHours(est.flightHours)} flight from ${person.homeAirport}`);

    // Return (1.7, 1.8, 1.11): flag only.
    const homeBy = avail?.homeBy;
    if (avail && !homeBy) facts.homeByMissing = true;
    if (homeBy?.mode === "time" && info.friday) {
      const deadlineDay = avail!.days.includes("mon") ? addDays(info.friday, 3) : addDays(info.friday, 2);
      const deadline = zonedTimeToUtc(deadlineDay, homeBy.time, homeBy.timeZone);
      // Earliest valid return flight: closing + lower end of the 4-5h window.
      const earliestDeparture = Date.parse(event.endsAt) + ctx.config.returnDepartureWindowHours[0] * HOUR_MS;
      const homeAt = earliestDeparture + (est.flightHours + 0.5) * HOUR_MS;
      if (homeAt > deadline) facts.returnAfterDeadline = true;
    }
  }

  // Eligibility (3.x, 4.x): experience, stamina, fairness + boosts.
  const exp = Math.min(person.eventsCompleted, 20) / 20;
  const stamina = clamp(person.stamina / 100);
  const fairness = person.monthsSinceLast === null ? 1 : Math.min(person.monthsSinceLast, 6) / 6;
  let eligibility = 0.4 * exp + 0.3 * stamina + 0.3 * fairness;
  if (person.stamina < 50) reasons.push(`stamina ${person.stamina}`);
  if (fairness >= 0.5) reasons.push(person.monthsSinceLast === null ? "not allocated yet" : `${person.monthsSinceLast} months since last event`);

  const lang = event.language.toLowerCase();
  if (person.languages.some((l) => l.toLowerCase() === lang)) {
    const spain = /^(es|spain|españa)$/i.test(event.country) && lang === "spanish";
    eligibility += spain ? BOOST.spanishInSpain : BOOST.language;
    reasons.push(`speaks ${event.language}`);
  }
  if (event.requests.hardwareExpertise && person.skills.includes("hardware")) {
    eligibility += BOOST.hardware;
    reasons.push("hardware expertise (requested)");
  }
  if (event.requests.staffPreference?.includes(person.id)) {
    eligibility += BOOST.staffPreference;
    reasons.push("requested by the organizers");
  }
  if (person.cocTrained) eligibility += BOOST.coc;
  const requested = person.requestedEventIds.includes(event.id);
  if (requested) {
    eligibility += BOOST.requested;
    reasons.push("asked to staff this event");
  }
  if (assignment.role === "trainer" && person.wantsToTrain) {
    eligibility += BOOST.wantsToTrain;
    reasons.push("wants to train");
  }
  // First Solo size (2.11): penalty from softMax to hardMax.
  const { firstSoloSize } = ctx.config;
  if (assignment.role === "staff" && person.stage === "debut") {
    reasons.push("this would be their First Solo");
    if (event.attendees > firstSoloSize.softMax) {
      eligibility *= 1 - 0.5 * ((event.attendees - firstSoloSize.softMax) / (firstSoloSize.hardMax - firstSoloSize.softMax));
    }
  }
  eligibility = clamp(eligibility);

  const w = ctx.config.weights;
  let total = (w.allocation * allocation + w.travel * travel + w.eligibility * eligibility) / (w.allocation + w.travel + w.eligibility);
  if (person.staffType === "event_staff" && !requested) total *= EVENT_STAFF_FACTOR;

  return { scores: { allocation, travel, eligibility, total: clamp(total) }, reasons, facts };
}
