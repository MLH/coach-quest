// Live Gemini check. Skipped unless GEMINI_LIVE=1, so `npm test` never calls the API.
// Run: GEMINI_LIVE=1 node --env-file=.env ../../node_modules/vitest/vitest.mjs run src/llm/live.test.ts
import { describe, expect, it } from "vitest";
import { runAllocation } from "../solver";
import { avail, event, FRI, person } from "../test/helpers";
import { createGeminiClient, geminiConfigFromEnv } from "./client";

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};

describe.skipIf(env.GEMINI_LIVE !== "1")("live Gemini", () => {
  it("re-ranks and explains a small month", async () => {
    const llm = createGeminiClient(geminiConfigFromEnv(env));
    const coaches = [
      person({ id: "c1", name: "Alex", airport: "BOS", events: 14, stamina: 60, languages: ["English"] }),
      person({ id: "c2", name: "Bea", airport: "MAD", events: 4, stamina: 95, languages: ["English", "Spanish"] }),
      person({ id: "c3", name: "Cam", airport: "ORD", events: 22, stamina: 30, skills: ["hardware"] }),
      person({ id: "c4", name: "Dee", airport: "JFK", events: 7, stamina: 85, monthsSinceLast: 5 }),
      person({ id: "c5", name: "Eli", airport: "SFO", events: 11, stamina: 70, skills: ["hardware"] }),
      person({ id: "c6", name: "Fay", airport: "LHR", events: 2, stamina: 100, languages: ["English", "Spanish"] }),
    ];
    const events = [
      event({ id: "boston", name: "Boston Hacks", airport: "BOS", attendees: 900, staffRequired: 2, leaguePriority: 1, requests: { hardwareExpertise: true } }),
      event({ id: "madrid", name: "Madrid Hacks", city: "Madrid", country: "ES", airport: "MAD", language: "Spanish", leaguePriority: 2 }),
      event({ id: "chicago", name: "Chicago Hacks", city: "Chicago", airport: "ORD", kind: "2-day", leaguePriority: 3 }),
    ];
    const availability = Object.fromEntries(coaches.map((c) => [c.profile.id, [avail(FRI.jan15)]]));
    const result = await runAllocation({ targetMonth: "2027-01", runDate: "2026-12-07", coaches, events, availability }, { llm });

    for (const p of result.proposals) {
      console.log(`\n${events.find((e) => e.id === p.eventId)!.name}`);
      for (const s of p.slots) {
        console.log(`  ${s.lead ? "[lead] " : ""}${s.coachId ?? "(unfilled)"} adj=${s.score?.llmAdjustment ?? "n/a"} :: ${s.score?.explanation ?? ""}`);
      }
      if (p.confirmationNote) console.log(`  note: ${p.confirmationNote}`);
    }
    console.log("\nglobal flags:", result.flags.map((f) => f.message));

    expect(result.flags.map((f) => f.code)).not.toContain("llm_unavailable");
    const scored = result.proposals.flatMap((p) => p.slots).filter((s) => s.score);
    expect(scored.some((s) => s.score!.llmAdjustment !== undefined)).toBe(true);
    for (const s of scored) expect(Math.abs(s.score!.llmAdjustment ?? 0)).toBeLessThanOrEqual(0.15);
  }, 120_000);
});
