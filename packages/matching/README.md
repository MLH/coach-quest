# @coach-quest/matching

The coaCh-to-event allocation engine. Pure TypeScript, with no UI or database code. The rules it follows are in [RULES.md](RULES.md).

## Using it

```ts
import { runAllocation, createGeminiClient, geminiConfigFromEnv } from "@coach-quest/matching";

const result = await runAllocation(
  {
    targetMonth: "2027-02",        // the month being allocated
    runDate: "2027-01-04",         // first Monday of the month before
    coaches,                       // AllocationCoach[]: { profile: CoachProfile, allocation: {...} }
    events,                        // MlhEvent[]
    // availability is read from each profile.app.availability;
    // pass `availability: { [coachId]: [...] }` only to override it.
  },
  { llm: createGeminiClient(geminiConfigFromEnv(process.env)) }, // optional
);
```

The result has, for every event: who's proposed for each spot (with lead, score, reasons and ranked alternatives), flags for the admin, a confirmation note for 2-person events, any **ties** (two options to choose from), and **training suggestions**.

## Gemini

Set `GEMINI_API_KEY`, `GEMINI_MODEL` and `GEMINI_BASE_URL` (see `.env.example`). Gemini only re-ranks people who already pass every hard rule (±0.15 at most) and writes the explanations. Names and ages are never sent to it. Without Gemini, or if it fails, the engine falls back to its own ranking and flags `llm_unavailable`.

## Tests

`npm test -w @coach-quest/matching`
