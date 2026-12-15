// Gemini soft re-ranking (RULES.md 6.1, 6.3, 6.5).
// Only already-eligible candidates are sent; Gemini can shift a score by at most
// ±llmMaxAdjustment and write explanations. No names, ages or contact details
// are sent: candidates are anonymous labels mapped back locally.
import type { MlhEvent } from "@coach-quest/shared";
import type { Person } from "../context";
import type { PairScore } from "../scoring";
import type { LlmClient } from "./client";

export interface RerankCandidate {
  person: Person;
  score: PairScore;
}

export interface RerankResult {
  /** coachId → { adjustment, explanation } */
  byCoach: Map<string, { adjustment: number; explanation: string }>;
}

export function buildRerankPrompt(event: MlhEvent, candidates: RerankCandidate[]): string {
  const payload = {
    event: {
      name: event.name,
      city: event.city,
      country: event.country,
      attendees: event.attendees,
      language: event.language,
      leaguePriority: event.leaguePriority,
      drivingRequired: event.drivingRequired,
      requests: { hardwareExpertise: !!event.requests.hardwareExpertise },
    },
    candidates: candidates.map((c, i) => ({
      id: `C${i + 1}`,
      staffType: c.person.staffType,
      eventsCompleted: c.person.eventsCompleted,
      stamina: c.person.stamina,
      monthsSinceLastEvent: c.person.monthsSinceLast,
      skills: c.person.skills,
      languages: c.person.languages,
      coachOnCallTrained: c.person.cocTrained === true,
      requestedByOrganizers: !!event.requests.staffPreference?.includes(c.person.id),
      askedForThisEvent: c.person.requestedEventIds.includes(event.id),
      flightHours: c.score.facts.flightHours === null ? null : Math.round(c.score.facts.flightHours * 10) / 10,
      leavesBeforeTravelDay: c.score.facts.leavesBeforeTravelDay,
      availability: c.score.facts.availabilityKind,
      deterministicScore: Math.round(c.score.scores.total * 1000) / 1000,
      notes: c.score.reasons,
    })),
  };
  return [
    "You help MLH staff allocate coaChes to hackathons. All candidates below already pass every hard requirement;",
    "you only make soft judgements. For each candidate, suggest a score adjustment between -0.15 and 0.15",
    "(0 if nothing stands out) and a one-sentence plain-English explanation an admin can read.",
    "Consider fit with the event's size, language and requests, travel burden, stamina, experience balance and",
    "giving opportunities to people who haven't staffed recently. Refer to candidates as \"this coaCh\", never by id.",
    "Always spell the word as \"coaCh\" (plural \"coaChes\"), exactly like that.",
    'Reply with JSON only: {"candidates":[{"id":"C1","adjustment":0.05,"explanation":"..."}]}',
    "",
    JSON.stringify(payload),
  ].join("\n");
}

export function parseRerank(
  text: string,
  candidates: RerankCandidate[],
  maxAdjustment: number,
): RerankResult {
  const json = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, "")) as {
    candidates?: { id?: string; adjustment?: number; explanation?: string }[];
  };
  const byCoach: RerankResult["byCoach"] = new Map();
  for (const item of json.candidates ?? []) {
    const index = Number(String(item.id ?? "").replace(/^C/i, "")) - 1;
    const candidate = candidates[index];
    if (!candidate) continue;
    const raw = Number(item.adjustment);
    const adjustment = Number.isFinite(raw) ? Math.max(-maxAdjustment, Math.min(maxAdjustment, raw)) : 0;
    byCoach.set(candidate.person.id, { adjustment, explanation: String(item.explanation ?? "").trim() });
  }
  return { byCoach };
}

export async function rerankEvent(
  llm: LlmClient,
  event: MlhEvent,
  candidates: RerankCandidate[],
  maxAdjustment: number,
  timeoutMs = 30_000,
): Promise<RerankResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const text = await llm.complete(buildRerankPrompt(event, candidates), { json: true, signal: controller.signal });
    return parseRerank(text, candidates, maxAdjustment);
  } finally {
    clearTimeout(timer);
  }
}
