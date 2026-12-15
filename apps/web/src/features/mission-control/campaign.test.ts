import { describe, expect, it } from "vitest";
import type { EventProposal, MlhEvent } from "@coach-quest/shared";
import {
  achievementsFor,
  awardsFor,
  isSlotValid,
  levelFor,
  milestonesBetween,
  progressFor,
  resolvedEvents,
  summaryFor,
  xpTotal,
  type Decisions,
} from "./campaign";

const event = (id: string, over: Partial<MlhEvent> = {}): MlhEvent =>
  ({ id, name: `Mission ${id}`, startDate: "2027-01-15", endDate: "2027-01-17", ...over }) as MlhEvent;

const solo = (id: string, coachId: string | null = "c1", flags: EventProposal["flags"] = []): EventProposal => ({
  eventId: id,
  slots: [{ role: "staff", lead: false, coachId, alternatives: [] }],
  flags,
});

const pair = (id: string, coachA = "c1", coachB = "c2"): EventProposal => ({
  eventId: id,
  slots: [
    { role: "staff", lead: true, coachId: coachA, alternatives: [] },
    { role: "staff", lead: false, coachId: coachB, alternatives: [] },
  ],
  flags: [],
});

const training = (id: string): EventProposal => ({
  eventId: id,
  slots: [
    { role: "trainer", lead: false, coachId: "c1", alternatives: [] },
    { role: "trainee", lead: true, coachId: "c2", alternatives: [] },
  ],
  flags: [],
});

const approved = (ids: string[]): Decisions =>
  Object.fromEntries(ids.map((id) => [id, { status: "approved" as const }]));

describe("what earns XP", () => {
  it("pays nothing for a proposal that has only been generated", () => {
    expect(awardsFor([solo("m1")], [event("m1")], {})).toEqual([]);
  });

  it("pays for an approved, filled spot", () => {
    const awards = awardsFor([solo("m1")], [event("m1")], approved(["m1"]));
    expect(awards).toHaveLength(1);
    expect(awards[0]).toMatchObject({ key: "m1:0:c1", kind: "assignment", xp: 100 });
  });

  it("pays nothing for an empty spot, however approved the mission is", () => {
    expect(awardsFor([solo("m1", null)], [event("m1")], approved(["m1"]))).toEqual([]);
  });

  it("pays nothing when the admin overruled a hard rule to fill it", () => {
    const overruled = solo("m1", "c1", [
      { code: "admin_override", coachId: "c1", message: "Admin override: training not finished (last stage: cohort)." },
    ]);
    expect(isSlotValid(overruled, 0)).toBe(false);
    expect(awardsFor([overruled], [event("m1")], approved(["m1"]))).toEqual([]);
  });

  it("is idempotent: approving twice earns the same once", () => {
    const first = awardsFor([solo("m1")], [event("m1")], approved(["m1"]));
    const second = awardsFor([solo("m1")], [event("m1")], approved(["m1"]));
    expect(xpTotal(first)).toBe(100);
    expect(xpTotal(second)).toBe(100);
    expect(new Set(second.map((award) => award.key)).size).toBe(second.length);
  });

  it("reverses exactly what the approval earned when it is reopened", () => {
    const before = xpTotal(awardsFor([pair("m1")], [event("m1")], approved(["m1"])));
    expect(before).toBeGreaterThan(200);
    expect(xpTotal(awardsFor([pair("m1")], [event("m1")], {}))).toBe(0);
  });

  it("adds a training pairing and a two-person bonus on top", () => {
    const awards = awardsFor([training("t1"), pair("p1")], [event("t1"), event("p1")], approved(["t1", "p1"]));
    expect(awards.filter((award) => award.kind === "training_pair")).toHaveLength(1);
    expect(awards.filter((award) => award.kind === "pair_bonus")).toHaveLength(1);
    expect(xpTotal(awards)).toBe(100 * 4 + 50 + 25);
  });
});

describe("progress", () => {
  it("counts approvals, not proposals, and can go backwards", () => {
    const proposals = [solo("m1"), solo("m2"), solo("m3"), solo("m4")];
    expect(progressFor(proposals, approved(["m1"])).percent).toBe(25);
    expect(progressFor(proposals, approved(["m1", "m2"])).percent).toBe(50);
    expect(progressFor(proposals, approved(["m1"])).percent).toBe(25);
  });

  it("separates fully staffed from merely approved", () => {
    const progress = progressFor([pair("p1"), solo("m2", null)], approved(["p1", "m2"]));
    expect(progress).toMatchObject({ total: 2, approved: 2, staffed: 1, percent: 100 });
  });

  it("handles an empty month without dividing by zero", () => {
    expect(progressFor([], {}).percent).toBe(0);
  });
});

describe("milestones", () => {
  it("fires only the ones a jump actually crosses", () => {
    expect(milestonesBetween(0, 25)).toEqual([25]);
    expect(milestonesBetween(20, 80)).toEqual([25, 50, 75]);
    expect(milestonesBetween(75, 100)).toEqual([100]);
    expect(milestonesBetween(50, 50)).toEqual([]);
    expect(milestonesBetween(100, 60)).toEqual([]);
  });
});

describe("levels", () => {
  it("moves up every 500 XP and names the rank", () => {
    expect(levelFor(0)).toMatchObject({ level: 1, title: "Cadet", into: 0 });
    expect(levelFor(600)).toMatchObject({ level: 2, title: "Quartermaster", into: 100 });
    expect(levelFor(2400).level).toBe(5);
  });
});

describe("achievements", () => {
  it("awards Mentor Match only once a pairing is approved", () => {
    const proposals = [training("t1")];
    expect(achievementsFor({ proposals, decisions: {} })).toEqual([]);
    // A one-mission month also completes itself, so Master Strategist comes with it.
    expect(achievementsFor({ proposals, decisions: approved(["t1"]) }).map((a) => a.key)).toEqual([
      "mentor_match",
      "master_strategist",
    ]);
  });

  it("awards Problem Solver for a resolved exception, and Master Strategist for the whole month", () => {
    const proposals = [solo("m1"), solo("m2")];
    const keys = achievementsFor({
      proposals,
      decisions: approved(["m1", "m2"]),
      resolvedEventIds: ["m1"],
    }).map((achievement) => achievement.key);
    expect(keys).toEqual(["problem_solver", "master_strategist"]);
  });

  it("names an exception as resolved only when it is now approved and fully staffed", () => {
    const proposals = [solo("m1"), solo("m2", "c1")];
    expect(resolvedEvents(proposals, approved(["m1", "m2"]), { m1: true, m2: true })).toEqual(["m1", "m2"]);
    expect(resolvedEvents([solo("m1", null)], approved(["m1"]), { m1: true })).toEqual([]);
  });
});

describe("the completion summary", () => {
  it("counts staffed events, training opportunities, resolves, XP and an estimate", () => {
    const proposals = [pair("p1"), training("t1"), solo("m3", null)];
    const decisions = approved(["p1", "t1", "m3"]);
    const awards = awardsFor(proposals, [event("p1"), event("t1"), event("m3")], decisions);
    const summary = summaryFor({ proposals, decisions, awards, resolvedEventIds: ["m3"] });
    expect(summary).toMatchObject({
      eventsStaffed: 2,
      eventsTotal: 3,
      trainingOpportunities: 1,
      conflictsResolved: 1,
      estimatedMinutesSaved: 36,
    });
    expect(summary.xp).toBe(xpTotal(awards));
  });
});
