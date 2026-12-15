import { describe, expect, it } from "vitest";
import type { AllocationCoach, AllocationRunResult, MlhEvent } from "@coach-quest/shared";
import { buildContext, eventInfo, toPerson, type AvailabilityInput } from "./context";
import { checkEligibility } from "./eligibility";
import type { LlmClient } from "./llm/client";
import { buildRerankPrompt } from "./llm/rerank";
import { scorePair } from "./scoring";
import { runAllocation, type AllocationDeps } from "./solver";
import { avail, event, FRI, person } from "./test/helpers";

function run(
  coaches: AllocationCoach[],
  events: MlhEvent[],
  availability: Record<string, AvailabilityInput[]>,
  deps: AllocationDeps = {},
) {
  return runAllocation({ targetMonth: "2027-01", runDate: "2026-12-07", coaches, events, availability }, deps);
}
const slotsOf = (r: AllocationRunResult, eventId: string) => r.proposals.find((p) => p.eventId === eventId)!.slots;
const staffOf = (r: AllocationRunResult, eventId: string) => slotsOf(r, eventId).map((s) => s.coachId);
const flagsOf = (r: AllocationRunResult, eventId: string) => r.proposals.find((p) => p.eventId === eventId)!.flags.map((f) => f.code);

function eligible(coach: AllocationCoach, ev: MlhEvent, a: AvailabilityInput[], assignment: Parameters<typeof checkEligibility>[2] = { role: "staff" }) {
  const ctx = buildContext({ targetMonth: "2027-01", runDate: "2026-12-07", coaches: [coach], events: [ev], availability: { [coach.profile.id]: a } });
  return checkEligibility(ctx.people[0], eventInfo(ev), assignment, ctx);
}

describe("hard filters", () => {
  it("2-day availability can't take a Fri–Sun event; 3-day can take Sat–Sun (1.2, 1.3)", () => {
    const c = person();
    expect(eligible(c, event({ kind: "3-day" }), [avail(FRI.jan15, ["sat", "sun"])]).eligible).toBe(false);
    expect(eligible(c, event({ kind: "2-day" }), [avail(FRI.jan15)]).eligible).toBe(true);
  });

  it("driving never rules anyone out; it's a flag to confirm a driver (3.1, 3.2)", async () => {
    const ev = event({ id: "drive", drivingRequired: true });
    expect(eligible(person({ license: null }), ev, [avail(FRI.jan15)]).eligible).toBe(true);
    const unknown = await run([person({ id: "u", license: null })], [ev], { u: [avail(FRI.jan15)] });
    expect(staffOf(unknown, "drive")).toEqual(["u"]);
    expect(flagsOf(unknown, "drive")).toContain("no_driver");
    const licensed = await run([person({ id: "l", license: true })], [event({ id: "drive2", drivingRequired: true })], { l: [avail(FRI.jan15)] });
    expect(flagsOf(licensed, "drive2")).not.toContain("no_driver");
  });

  it("training must be finished to staff; First Solo capped at 650 (2.1, 2.11)", () => {
    const a = [avail(FRI.jan15)];
    expect(eligible(person({ stage: "paired" }), event(), a).eligible).toBe(false);
    expect(eligible(person({ stage: "debut" }), event({ attendees: 640 }), a).eligible).toBe(true);
    expect(eligible(person({ stage: "debut" }), event({ attendees: 700 }), a).eligible).toBe(false);
  });

  it("training stages go in order; cohort needs a Sat–Sun host and Friday availability (2.1, 2.4)", () => {
    const fresh = person({ events: 0 });
    const cohort = { role: "trainee", training: "cohort" } as const;
    expect(eligible(fresh, event({ kind: "2-day" }), [avail(FRI.jan15)], cohort).eligible).toBe(true);
    expect(eligible(fresh, event({ kind: "2-day" }), [avail(FRI.jan15, ["sat", "sun"])], cohort).eligible).toBe(false);
    expect(eligible(fresh, event({ kind: "3-day" }), [avail(FRI.jan15)], cohort).eligible).toBe(false);
    expect(eligible(fresh, event(), [avail(FRI.jan15)], { role: "trainee", training: "debut" }).eligible).toBe(false);
  });

  it("opted-out people are excluded (4.6)", () => {
    expect(eligible(person({ active: false }), event(), [avail(FRI.jan15)]).eligible).toBe(false);
  });
});

describe("solver", () => {
  it("one event per weekend (4.1)", async () => {
    const c = person({ id: "c" });
    const a = event({ id: "a", leaguePriority: 1 });
    const b = event({ id: "b", leaguePriority: 2 });
    const r = await run([c], [a, b], { c: [avail(FRI.jan15)] });
    expect(staffOf(r, "a")).toEqual(["c"]);
    expect(staffOf(r, "b")).toEqual([null]);
    expect(flagsOf(r, "b")).toContain("unstaffed");
  });

  it("higher priority wins, even a 2-day P1 over a 3-day P4 (5.2)", async () => {
    const c = person({ id: "c" });
    const p4 = event({ id: "p4", leaguePriority: 4, kind: "3-day" });
    const p1 = event({ id: "p1", leaguePriority: 1, kind: "2-day" });
    const r = await run([c], [p4, p1], { c: [avail(FRI.jan15)] });
    expect(staffOf(r, "p1")).toEqual(["c"]);
    expect(staffOf(r, "p4")).toEqual([null]);
  });

  it("3-day coaches go to 3-day events first at equal priority (1.3)", async () => {
    const three = person({ id: "three" });
    const two = person({ id: "two" });
    const e3 = event({ id: "e3", kind: "3-day", leaguePriority: 2 });
    const e2 = event({ id: "e2", kind: "2-day", leaguePriority: 2 });
    const r = await run([three, two], [e2, e3], {
      three: [avail(FRI.jan15)],
      two: [avail(FRI.jan15, ["sat", "sun"])],
    });
    expect(staffOf(r, "e3")).toEqual(["three"]);
    expect(staffOf(r, "e2")).toEqual(["two"]);
  });

  it("soft cap of 2 per month: 3rd event shows the coach only as an alternative (4.3a)", async () => {
    const c = person({ id: "c" });
    const evs = [FRI.jan8, FRI.jan15, FRI.jan29].map((f, i) => event({ id: `w${i}`, friday: f, leaguePriority: 1 }));
    const r = await run([c], evs, { c: [FRI.jan8, FRI.jan15, FRI.jan29].map((f) => avail(f)) });
    const staffed = evs.filter((e) => staffOf(r, e.id)[0] === "c");
    expect(staffed).toHaveLength(2);
    const third = evs.find((e) => staffOf(r, e.id)[0] === null)!;
    expect(flagsOf(r, third.id)).toContain("over_monthly_cap");
    expect(slotsOf(r, third.id)[0].alternatives.map((a) => a.coachId)).toContain("c");
  });

  it("2-staff events pick a lead by most events and include a confirmation note (5.10, 5.11)", async () => {
    const vet = person({ id: "vet", name: "Vet", events: 15 });
    const newer = person({ id: "newer", name: "Newer", events: 3 });
    const big = event({ id: "big", attendees: 900, staffRequired: 2 });
    const r = await run([vet, newer], [big], { vet: [avail(FRI.jan15)], newer: [avail(FRI.jan15)] });
    const slots = slotsOf(r, "big");
    expect(slots.map((s) => s.coachId).sort()).toEqual(["newer", "vet"]);
    expect(slots.find((s) => s.lead)?.coachId).toBe("vet");
    const note = r.proposals[0].confirmationNote!;
    expect(note).toContain("Vet is the lead");
    expect(note).toMatch(/same hotel/);
  });

  it("debut: trainee leads, senior trainer shadows; workshop flag (5.10, 2.10)", async () => {
    const senior = person({ id: "senior", name: "Senior", events: 20, stage: "first_solo", canTrain: true });
    const trainee = person({ id: "trainee", name: "Trainee", events: 2, stage: "paired", workshop: false });
    const debut = event({ id: "debut", trainingType: "debut", staffRequired: 2 });
    const r = await run([senior, trainee], [debut], { senior: [avail(FRI.jan15)], trainee: [avail(FRI.jan15)] });
    const slots = slotsOf(r, "debut");
    expect(slots.find((s) => s.role === "trainer")?.coachId).toBe("senior");
    expect(slots.find((s) => s.role === "trainee")?.coachId).toBe("trainee");
    expect(slots.find((s) => s.lead)?.coachId).toBe("trainee");
    expect(flagsOf(r, "debut")).toContain("workshop_training_pending");
    expect(r.proposals[0].confirmationNote).toContain("Trainee is the lead");
  });

  it("paired: senior leads; staff-count mismatch with Zoho is flagged (2.14)", async () => {
    const senior = person({ id: "senior", stage: "first_solo", canTrain: true, events: 20 });
    const trainee = person({ id: "trainee", stage: "cohort", events: 0 });
    const paired = event({ id: "paired", trainingType: "paired", staffRequired: 1 });
    const r = await run([senior, trainee], [paired], { senior: [avail(FRI.jan15)], trainee: [avail(FRI.jan15)] });
    expect(slotsOf(r, "paired").find((s) => s.lead)?.coachId).toBe("senior");
    expect(flagsOf(r, "paired")).toContain("staff_count_mismatch");
  });

  it("training keeps its trainer over a P1 event and flags the conflict (5.5)", async () => {
    const senior = person({ id: "senior", stage: "first_solo", canTrain: true, events: 20 });
    const trainee = person({ id: "trainee", stage: "cohort", events: 0 });
    const training = event({ id: "training", trainingType: "paired", leaguePriority: 4, staffRequired: 2 });
    const p1 = event({ id: "p1", leaguePriority: 1 });
    const r = await run([senior, trainee], [p1, training], { senior: [avail(FRI.jan15)], trainee: [avail(FRI.jan15)] });
    expect(slotsOf(r, "training").find((s) => s.role === "trainer")?.coachId).toBe("senior");
    expect(staffOf(r, "p1")).toEqual([null]);
    expect(flagsOf(r, "p1")).toContain("training_conflict");
  });

  it("cohort: Event Staff lead plus up to 3 trainees (2.4)", async () => {
    const lead = person({ id: "lead", type: "Event Staff", stage: "first_solo" });
    const trainees = [1, 2, 3, 4].map((i) => person({ id: `t${i}`, events: 0 }));
    const cohort = event({ id: "cohort", kind: "2-day", trainingType: "cohort", staffRequired: 2 });
    const availability = Object.fromEntries([lead, ...trainees].map((p) => [p.profile.id, [avail(FRI.jan15)]]));
    const r = await run([lead, ...trainees], [cohort], availability);
    const slots = slotsOf(r, "cohort");
    expect(slots.find((s) => s.role === "trainer")?.coachId).toBe("lead");
    expect(slots.filter((s) => s.role === "trainee" && s.coachId)).toHaveLength(3);
  });

  it("same-priority conflict produces a tie with two options (5.3)", async () => {
    const only = person({ id: "only", events: 15 });
    const a = event({ id: "a", leaguePriority: 2, friday: FRI.jan15 });
    const b = event({ id: "b", leaguePriority: 2, friday: FRI.jan15 });
    const r = await run([only], [a, b], { only: [avail(FRI.jan15)] });
    expect(r.ties).toHaveLength(1);
    expect(r.ties[0].options).toHaveLength(2);
    expect(r.ties[0].eventIds.sort()).toEqual(["a", "b"]);
  });

  it("flags a return after the home-by time, and a missing home-by (1.8, 1.9)", async () => {
    const late = person({ id: "late", airport: "LAX" });
    const r = await run([late], [event({ id: "x" })], {
      late: [avail(FRI.jan15, ["fri", "sat", "sun"], { mode: "time", time: "12:00", timeZone: "America/Los_Angeles" })],
    });
    expect(flagsOf(r, "x")).toContain("return_after_deadline");

    const noHomeBy = person({ id: "n" });
    const r2 = await run([noHomeBy], [event({ id: "y" })], { n: [{ weekendStart: FRI.jan15, days: ["fri", "sat", "sun"] }] });
    expect(flagsOf(r2, "y")).toContain("deadline_missing_assumed_flexible");
    const r3 = await run([noHomeBy], [event({ id: "z" })], { n: [{ weekendStart: FRI.jan15, days: ["fri", "sat", "sun"], homeBy: null }] });
    expect(staffOf(r3, "z")).toEqual(["n"]);
    expect(flagsOf(r3, "z")).toContain("deadline_missing_assumed_flexible");
  });

  it("a ticked Monday moves the home-by deadline to Monday (1.11)", async () => {
    const c = person({ id: "c", airport: "LAX" });
    const r = await run([c], [event({ id: "x" })], {
      c: [avail(FRI.jan15, ["fri", "sat", "sun", "mon"], { mode: "time", time: "12:00", timeZone: "America/Los_Angeles" })],
    });
    expect(flagsOf(r, "x")).not.toContain("return_after_deadline");
  });

  it("suggests a training event with a free trainer; the admin decides (2.9)", async () => {
    const staffer = person({ id: "staffer", events: 20, stamina: 100, monthsSinceLast: 6 });
    const senior = person({ id: "senior", stage: "first_solo", canTrain: true, events: 20, stamina: 10, monthsSinceLast: 0 });
    const trainee = person({ id: "trainee", stage: "cohort", events: 0 });
    const small = event({ id: "small", attendees: 300, requests: { staffPreference: ["staffer"] } });
    const r = await run([staffer, senior, trainee], [small], {
      staffer: [avail(FRI.jan15)],
      senior: [avail(FRI.jan15)],
      trainee: [avail(FRI.jan15)],
    });
    expect(staffOf(r, "small")).toEqual(["staffer"]);
    expect(r.trainingSuggestions).toEqual([
      expect.objectContaining({ traineeId: "trainee", stage: "paired", eventId: "small", trainerId: "senior" }),
    ]);
  });
});

describe("scoring", () => {
  it("rewards language, Spanish in Spain more (3.4)", () => {
    const ev = event({ language: "Spanish", country: "ES", airport: "MAD" });
    const evMx = event({ language: "Spanish", country: "MX", airport: "MEX" });
    const speaker = person({ languages: ["Spanish"] });
    const ctx = buildContext({ targetMonth: "2027-01", runDate: "2026-12-07", coaches: [speaker], events: [ev], availability: {} });
    const p = toPerson(speaker, [avail(FRI.jan15)]);
    const base = person({ languages: [] });
    const pb = toPerson(base, [avail(FRI.jan15)]);
    const spain = scorePair(p, eventInfo(ev), { role: "staff" }, ctx).scores.eligibility - scorePair(pb, eventInfo(ev), { role: "staff" }, ctx).scores.eligibility;
    const mexico = scorePair(p, eventInfo(evMx), { role: "staff" }, ctx).scores.eligibility - scorePair(pb, eventInfo(evMx), { role: "staff" }, ctx).scores.eligibility;
    expect(spain).toBeGreaterThan(mexico);
    expect(mexico).toBeGreaterThan(0);
  });
});

describe("Gemini", () => {
  const coaches = [person({ id: "a", name: "Alice Secret" }), person({ id: "b", name: "Bob Secret" })];
  const evs = [event({ id: "x" })];
  const availability = { a: [avail(FRI.jan15)], b: [avail(FRI.jan15)] };

  it("adjustments are clamped to ±0.15 and explanations are used (6.3)", async () => {
    const llm: LlmClient = {
      async complete() {
        return JSON.stringify({ candidates: [{ id: "C2", adjustment: 0.9, explanation: "Strong fit." }] });
      },
    };
    const r = await run(coaches, evs, availability, { llm });
    const pick = slotsOf(r, "x")[0].score!;
    expect(pick.llmAdjustment).toBe(0.15);
    expect(pick.explanation).toMatch(/Strong fit/);
    expect(r.flags.map((f) => f.code)).not.toContain("llm_unavailable");
  });

  it("falls back to deterministic ranking when Gemini fails (6.5)", async () => {
    const llm: LlmClient = { complete: async () => Promise.reject(new Error("down")) };
    const r = await run(coaches, evs, availability, { llm });
    expect(staffOf(r, "x")[0]).not.toBeNull();
    expect(r.flags.map((f) => f.code)).toContain("llm_unavailable");
  });

  it("never sends names to Gemini", () => {
    const ctx = buildContext({ targetMonth: "2027-01", runDate: "2026-12-07", coaches, events: evs, availability });
    const info = eventInfo(evs[0]);
    const prompt = buildRerankPrompt(evs[0], ctx.people.map((p) => ({ person: p, score: scorePair(p, info, { role: "staff" }, ctx) })));
    expect(prompt).not.toMatch(/Secret/);
    expect(prompt).not.toMatch(/"a"|"b"/);
  });
});

describe("monthly scale (37–40 events)", () => {
  it("40 events / 80 people: no double-booking, cap respected, training order kept", async () => {
    let seed = 42;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    const fridays = [FRI.jan8, FRI.jan15, FRI.jan22, FRI.jan29];
    const airports = ["JFK", "BOS", "ORD", "SFO", "AUS", "LHR", "YYZ", "MAD"];
    const stages = ["none", "cohort", "paired", "debut", "first_solo", "first_solo", "first_solo"] as const;
    const people = Array.from({ length: 80 }, (_, i) =>
      person({
        id: `p${i}`,
        type: i % 10 === 0 ? "Event Staff" : "Coach",
        airport: airports[i % airports.length],
        events: Math.floor(rand() * 25),
        stamina: Math.floor(rand() * 100),
        stage: stages[i % stages.length],
        canTrain: i % 6 === 0,
        license: rand() > 0.2,
      }),
    );
    const availability = Object.fromEntries(
      people.map((p) => [
        p.profile.id,
        fridays.filter(() => rand() > 0.4).map((f) => avail(f, rand() > 0.5 ? ["fri", "sat", "sun"] : ["sat", "sun"])),
      ]),
    );
    const events = Array.from({ length: 40 }, (_, i) =>
      event({
        id: `ev${i}`,
        friday: fridays[i % 4],
        kind: i % 3 === 0 ? "2-day" : "3-day",
        leaguePriority: ((i % 5) + 1) as 1 | 2 | 3 | 4 | 5,
        attendees: 150 + Math.floor(rand() * 900),
        staffRequired: i % 4 === 0 ? 2 : 1,
        airport: airports[(i * 3) % airports.length],
        drivingRequired: i % 7 === 0,
        ...(i === 5 ? { trainingType: "paired" as const, attendees: 300, staffRequired: 2 as const } : {}),
      }),
    );
    const started = Date.now();
    const r = await run(people, events, availability);
    expect(Date.now() - started).toBeLessThan(5000);

    const perWeekend = new Map<string, number>();
    const perMonth = new Map<string, number>();
    for (const prop of r.proposals) {
      const ev = events.find((e) => e.id === prop.eventId)!;
      const friday = eventInfo(ev).friday!;
      for (const s of prop.slots.filter((s) => s.coachId)) {
        const k = `${s.coachId}:${friday}`;
        perWeekend.set(k, (perWeekend.get(k) ?? 0) + 1);
        perMonth.set(s.coachId!, (perMonth.get(s.coachId!) ?? 0) + 1);
        const p = people.find((x) => x.profile.id === s.coachId)!;
        if (s.role === "staff") expect(["debut", "first_solo", null]).toContain(p.allocation.completedTrainingStage);
      }
    }
    expect(Math.max(...perWeekend.values())).toBe(1);
    for (const [id, n] of perMonth) {
      const p = people.find((x) => x.profile.id === id)!;
      if (p.profile.zoho.staffType === "Coach") expect(n).toBeLessThanOrEqual(2);
    }
    const filled = r.proposals.flatMap((p) => p.slots).filter((s) => s.coachId).length;
    expect(filled).toBeGreaterThan(20);
  });
});

describe("availability source", () => {
  it("reads profile.app.availability when no override is passed", async () => {
    const c = person({ id: "c" });
    c.profile.app.availability = [
      { weekendStart: FRI.jan15, days: ["fri", "sat", "sun"], homeBy: { mode: "flexible" }, note: "", submittedAt: "2026-12-01T00:00:00Z" },
    ];
    const r = await runAllocation({ targetMonth: "2027-01", runDate: "2026-12-07", coaches: [c], events: [event({ id: "x" })] });
    expect(staffOf(r, "x")).toEqual(["c"]);
  });
});

describe("commitments (assignments made outside this run)", () => {
  it("block that weekend and count toward the monthly cap", async () => {
    const c = person({ id: "c" });
    const other = person({ id: "other", events: 1, stamina: 10, monthsSinceLast: 0 });
    const sameWeekend = event({ id: "same", friday: FRI.jan15 });
    const laterWeekend = event({ id: "later", friday: FRI.jan29 });
    const availability = { c: [avail(FRI.jan15), avail(FRI.jan29)], other: [avail(FRI.jan15), avail(FRI.jan29)] };

    const blocked = await runAllocation({
      targetMonth: "2027-01", runDate: "2026-12-07", coaches: [c, other], events: [sameWeekend], availability,
      commitments: [{ coachId: "c", eventId: "elsewhere", friday: FRI.jan15 }],
    });
    expect(staffOf(blocked, "same")).toEqual(["other"]);

    const capped = await runAllocation({
      targetMonth: "2027-01", runDate: "2026-12-07", coaches: [c, other], events: [laterWeekend], availability,
      commitments: [
        { coachId: "c", eventId: "a", friday: FRI.jan8 },
        { coachId: "c", eventId: "b", friday: FRI.jan22 },
      ],
    });
    expect(staffOf(capped, "later")).toEqual(["other"]);
  });
});
