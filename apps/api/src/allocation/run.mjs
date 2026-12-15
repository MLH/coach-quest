/**
 * Running a month: the engine call, the inputs it was given, and a hash of them.
 *
 * The engine runs here, on the server, because Gemini's key must never reach a
 * browser. Without a key (or when the API fails) `runAllocation` still returns a
 * full result and flags `llm_unavailable` — a run is never blocked on Gemini.
 */
import { createHash } from "node:crypto";
import {
  createGeminiClient,
  geminiConfigFromEnv,
  runAllocation,
} from "@coach-quest/matching/dist/index.js";

/**
 * Gemini, when the three variables are set. Anything missing means a
 * deterministic run, which is a normal state, not an error.
 */
export function geminiFromEnv(env = process.env) {
  try {
    return createGeminiClient(geminiConfigFromEnv(env));
  } catch {
    return null;
  }
}

/** True when a key is configured, without ever reading its value out loud. */
export function geminiConfigured(env = process.env) {
  return Boolean(env.GEMINI_API_KEY && env.GEMINI_MODEL && env.GEMINI_BASE_URL);
}

/**
 * A short digest of exactly what the run was given. The board keeps it so a
 * later refresh can say "the inputs changed since this run" rather than
 * pretending the proposals still reflect Zoho.
 */
export function inputsHash({ month, runDate, events, coaches }) {
  return createHash("sha256")
    .update(JSON.stringify({ month, runDate, events, coaches }))
    .digest("hex")
    .slice(0, 16);
}

/**
 * The admin's corrections, applied on top of the imported events. The same map
 * is used at import time, so applying it twice is harmless; doing it here is
 * what lets a correction take effect without waiting for a Zoho refresh.
 */
export function applyEventOverrides(events, overrides = {}) {
  return events.map((event) => {
    const override = overrides[event.id];
    if (!override) return event;
    const next = { ...event };
    if (override.leaguePriority) next.leaguePriority = override.leaguePriority;
    if (override.staffRequired) next.staffRequired = override.staffRequired;
    if (override.airport) next.airport = String(override.airport).toUpperCase();
    if (override.coordinates) {
      next.lat = override.coordinates.lat;
      next.lng = override.coordinates.lng;
    }
    if (override.timezone) next.timezone = override.timezone;
    if (override.language) next.language = override.language;
    if (typeof override.drivingRequired === "boolean") next.drivingRequired = override.drivingRequired;
    if (override.trainingType === null) delete next.trainingType;
    else if (override.trainingType) next.trainingType = override.trainingType;
    return next;
  });
}

/**
 * @param {object} args
 * @param {string} args.month        "YYYY-MM"
 * @param {string} args.runDate      ISO date the run happens
 * @param {object[]} args.events     `MlhEvent[]`, overrides already applied
 * @param {object[]} args.coaches    `AllocationCoach[]`
 * @param {object|null} [args.llm]   Gemini client, or null for a deterministic run
 * @param {object[]} [args.commitments] assignments outside this run; needs
 *   `matching/engine-commitments` merged before the engine respects them
 */
export async function runMonth({ month, runDate, events, coaches, llm = null, commitments = [] }) {
  const input = {
    targetMonth: month,
    runDate,
    events,
    coaches,
    ...(commitments.length ? { commitments } : {}),
  };
  return runAllocation(input, llm ? { llm } : {});
}

/** The first Monday of a month, which is when that month's next month is allocated. */
export function firstMondayOf(month) {
  const [year, index] = month.split("-").map(Number);
  const first = new Date(Date.UTC(year, index - 1, 1));
  const offset = (8 - first.getUTCDay()) % 7;
  return new Date(Date.UTC(year, index - 1, 1 + offset)).toISOString().slice(0, 10);
}

/** The month being allocated on the first Monday of `month`. */
export function monthAfter(month) {
  const [year, index] = month.split("-").map(Number);
  return new Date(Date.UTC(year, index, 1)).toISOString().slice(0, 7);
}

/** The month whose first Monday ran `month`'s allocation. */
export function monthBefore(month) {
  const [year, index] = month.split("-").map(Number);
  return new Date(Date.UTC(year, index - 2, 1)).toISOString().slice(0, 7);
}
