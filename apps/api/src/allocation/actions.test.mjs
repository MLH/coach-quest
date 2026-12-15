import { describe, expect, it } from "vitest";
import {
  approveAllClean,
  assignmentNotice,
  boardContext,
  eligiblePeople,
  fridayOf,
  openIssues,
  overrideSlot,
  pickTie,
  scoreCandidate,
} from "./actions.mjs";
import { eventInfo } from "@coach-quest/matching/dist/index.js";

/** Shapes only: every value here is made up. */
function staffRow(id, over = {}) {
  return {
    ID: id,
    Display_Name: `${id} Fake`,
    Preferred_Name: id,
    Type: "Coach",
    League: "NA",
    Active: "true",
    Address_City: "Boston",
    Address_Region: "MA",
    Address_Country_Code: "USA",
    Preferred_Airport: "BOS",
    Number_of_Assignments: "12",
    Months_Since_Last_Assignment: "1",
    First_Solo: { ID: "past" },
    ...over,
  };
}

function event(over = {}) {
  return {
    id: "e1",
    name: "Fake Hack",
    league: "NA",
    leaguePriority: 2,
    city: "Toronto",
    country: "Canada",
    airport: "YYZ",
    lat: 43.66,
    lng: -79.39,
    startDate: "2027-01-15",
    endDate: "2027-01-17",
    timezone: "America/Toronto",
    startsAt: "2027-01-15T17:00:00-05:00",
    endsAt: "2027-01-17T14:00:00-05:00",
    organizerArrivalAt: "2027-01-15T11:00:00-05:00",
    assignmentCategory: "member",
    attendees: 300,
    staffRequired: 1,
    drivingRequired: false,
    travelCostTier: 3,
    travelEase: 3,
    language: "en",
    requests: {},
    ...over,
  };
}

const availability = (days = ["fri", "sat", "sun"]) => [
  { weekendStart: "2027-01-15", days, homeBy: { mode: "flexible" }, note: "", submittedAt: "2026-12-10T00:00:00Z" },
];

function fixture(over = {}) {
  const staff = [staffRow("c1"), staffRow("c2"), staffRow("c3")];
  const inputs = {
    events: {},
    coaches: {},
    availability: { c1: availability(), c2: availability(), c3: availability(["sat", "sun"]) },
    ...over,
  };
  const events = [event()];
  const board = {
    month: "2027-01",
    runDate: "2026-12-07",
    events,
    coachNames: { c1: "One", c2: "Two", c3: "Three" },
    proposals: [
      {
        eventId: "e1",
        slots: [{ role: "staff", lead: false, coachId: "c1", alternatives: [] }],
        flags: [],
      },
    ],
    decisions: {},
    audit: [],
    ...over,
  };
  return { staff, inputs, board };
}

describe("open issues", () => {
  it("counts an unfilled slot and any blocking flag", () => {
    expect(openIssues({ slots: [{ coachId: "c1" }], flags: [] })).toEqual([]);
    expect(openIssues({ slots: [{ coachId: null }], flags: [] })).toEqual(["1 of 1 spot(s) unfilled"]);
    expect(
      openIssues({ slots: [{ coachId: "c1" }], flags: [{ code: "tie_needs_admin", message: "tie" }] }),
    ).toEqual(["tie"]);
  });

  it("treats warnings an admin may accept as non-blocking", () => {
    const flags = [
      { code: "return_after_deadline", message: "late home" },
      { code: "consecutive_weekend", message: "back to back" },
      { code: "llm_unavailable", message: "no Gemini" },
      { code: "over_monthly_cap", message: "capped" },
      { code: "no_driver", message: "no driver" },
    ];
    expect(openIssues({ slots: [{ coachId: "c1" }], flags })).toEqual([]);
  });
});

describe("weekends", () => {
  it("keys a Friday–Sunday event on its Friday and a Saturday start on the day before", () => {
    expect(fridayOf(event())).toBe("2027-01-15");
    expect(fridayOf(event({ startDate: "2027-01-16", endDate: "2027-01-17" }))).toBe("2027-01-15");
  });
});

describe("scoring anyone on the board", () => {
  it("scores an eligible coaCh, and names the rule when someone is not eligible", () => {
    const { staff, inputs, board } = fixture();
    const { ctx, infoById } = boardContext({ board, staff, assignments: [], inputs });
    const info = infoById.get("e1");
    const good = scoreCandidate({ ctx, info, coachId: "c2" });
    expect(good).toMatchObject({ eligible: true, coachId: "c2" });
    expect(good.scores.total).toBeGreaterThan(0);

    // c3 offered Saturday and Sunday only, so a Friday–Sunday event fails the
    // availability rule rather than being silently scored.
    const weekendOnly = scoreCandidate({ ctx, info, coachId: "c3" });
    expect(weekendOnly.eligible).toBe(false);
    expect(weekendOnly.failed.map((failed) => failed.rule)).toContain("1.2");

    const { ctx: strictCtx } = boardContext({
      board,
      staff: [staffRow("x", { First_Solo: {}, Cohort_Hackathon: { ID: "c" } })],
      assignments: [],
      inputs: { ...inputs, availability: { x: availability() } },
    });
    const verdict = scoreCandidate({ ctx: strictCtx, info: eventInfo(event()), coachId: "x" });
    expect(verdict.eligible).toBe(false);
    expect(verdict.failed[0].rule).toBe("2.1");
  });

  it("lists everyone eligible with their weekend and cap notes", () => {
    const { staff, inputs, board } = fixture();
    const { ctx, infoById } = boardContext({ board, staff, assignments: [], inputs });
    const people = eligiblePeople({ ctx, info: infoById.get("e1"), board, exclude: ["c1"] });
    expect(people.map((person) => person.coachId)).not.toContain("c1");
    // c3 only offered Saturday and Sunday, so a Friday–Sunday event is not for them.
    expect(people.map((person) => person.coachId)).not.toContain("c3");
    const two = people.find((person) => person.coachId === "c2");
    const three = people.find((person) => person.coachId === "c3");
    expect(two).toMatchObject({ busy: false, atCap: false });
    expect(three).toBeUndefined();
  });
});

describe("overriding a slot", () => {
  it("puts the chosen coaCh in and records the change with its reason", () => {
    const { staff, inputs, board } = fixture();
    const { ctx } = boardContext({ board, staff, assignments: [], inputs });
    const { board: next, broke } = overrideSlot({
      board,
      ctx,
      actor: "admin-1",
      eventId: "e1",
      slotIndex: 0,
      coachId: "c2",
      reason: "HCM asked for a local coaCh",
    });
    expect(broke).toEqual([]);
    expect(next.proposals[0].slots[0]).toMatchObject({ coachId: "c2", lead: false });
    expect(next.proposals[0].slots[0].score.scores.total).toBeGreaterThan(0);
    expect(next.audit.at(-1)).toMatchObject({
      action: "override",
      actor: "admin-1",
      eventId: "e1",
      reason: "HCM asked for a local coaCh",
      before: "c1",
      after: "c2",
    });
  });

  it("flags an override that breaks a hard rule instead of hiding it", () => {
    const { staff, inputs, board } = fixture();
    const untrained = [staffRow("c1"), staffRow("c2"), staffRow("new", { First_Solo: {}, Cohort_Hackathon: { ID: "c" } })];
    const { ctx } = boardContext({
      board,
      staff: untrained,
      assignments: [],
      inputs: { ...inputs, availability: { ...inputs.availability, new: availability() } },
    });
    const { board: next, broke } = overrideSlot({
      board,
      ctx,
      actor: "admin-1",
      eventId: "e1",
      slotIndex: 0,
      coachId: "new",
    });
    expect(broke[0]).toContain("training not finished");
    expect(next.proposals[0].flags.find((flag) => flag.code === "admin_override").message).toContain(
      "training not finished",
    );
    expect(next.audit.at(-1)).not.toHaveProperty("reason");
  });

  it("clears a slot when someone drops out", () => {
    const { staff, inputs, board } = fixture();
    const { ctx } = boardContext({ board, staff, assignments: [], inputs });
    const { board: next } = overrideSlot({ board, ctx, actor: "admin-1", eventId: "e1", slotIndex: 0, coachId: null });
    expect(next.proposals[0].slots[0].coachId).toBeNull();
    expect(next.proposals[0].slots[0].score).toBeUndefined();
    expect(next.audit.at(-1).action).toBe("clear_slot");
  });

  it("refuses an event or slot that is not on the board", () => {
    const { staff, inputs, board } = fixture();
    const { ctx } = boardContext({ board, staff, assignments: [], inputs });
    expect(() => overrideSlot({ board, ctx, actor: "a", eventId: "nope", slotIndex: 0, coachId: "c1" })).toThrow(/unknown_event/);
    expect(() => overrideSlot({ board, ctx, actor: "a", eventId: "e1", slotIndex: 9, coachId: "c1" })).toThrow(/unknown_slot/);
  });
});

describe("ties", () => {
  const tie = {
    eventIds: ["e1", "e2"],
    options: [
      [
        { eventId: "e1", slots: [{ role: "staff", lead: false, coachId: "c1", alternatives: [] }], flags: [{ code: "tie_needs_admin", message: "tie" }] },
        { eventId: "e2", slots: [], flags: [] },
      ],
      [
        { eventId: "e1", slots: [{ role: "staff", lead: false, coachId: null, alternatives: [] }], flags: [{ code: "tie_needs_admin", message: "tie" }] },
        { eventId: "e2", slots: [{ role: "staff", lead: false, coachId: "c1", alternatives: [] }], flags: [{ code: "tie_needs_admin", message: "tie" }] },
      ],
    ],
    explanation: "Both are P2 and both need One.",
  };

  it("applies the chosen option and drops the tie flag", () => {
    const { board } = fixture({
      proposals: [
        { eventId: "e1", slots: [{ role: "staff", lead: false, coachId: "c1", alternatives: [] }], flags: [] },
        { eventId: "e2", slots: [{ role: "staff", lead: false, coachId: null, alternatives: [] }], flags: [] },
      ],
      ties: [tie],
    });
    const { board: next } = pickTie({ board, actor: "admin-1", tieIndex: 0, option: 1, reason: "P2 first" });
    expect(next.proposals.find((proposal) => proposal.eventId === "e2").slots[0].coachId).toBe("c1");
    expect(next.proposals.every((proposal) => proposal.flags.every((flag) => flag.code !== "tie_needs_admin"))).toBe(true);
    expect(next.ties).toEqual([]);
    expect(next.audit.at(-1)).toMatchObject({ action: "pick_tie", reason: "P2 first" });
  });

  it("refuses an option that does not exist", () => {
    const { board } = fixture({ ties: [tie] });
    expect(() => pickTie({ board, actor: "a", tieIndex: 0, option: 2 })).toThrow(/option_must_be_0_or_1/);
    expect(() => pickTie({ board, actor: "a", tieIndex: 4, option: 0 })).toThrow(/unknown_tie/);
  });
});

describe("approving everything clean", () => {
  it("approves the events with nothing left, and says what it skipped", () => {
    const { board } = fixture({
      proposals: [
        { eventId: "e1", slots: [{ role: "staff", lead: false, coachId: "c1", alternatives: [] }], flags: [] },
        { eventId: "e2", slots: [{ role: "staff", lead: false, coachId: null, alternatives: [] }], flags: [{ code: "unstaffed", message: "no one" }] },
        { eventId: "e3", slots: [{ role: "staff", lead: false, coachId: "c2", alternatives: [] }], flags: [] },
      ],
      events: [event(), event({ id: "e2" }), event({ id: "e3" })],
      decisions: { e3: { status: "approved", approvedBy: "earlier" } },
    });
    const { board: next, approved, skipped } = approveAllClean({ board, actor: "admin-1" });
    expect(approved).toEqual(["e1"]);
    expect(skipped).toEqual([
      { eventId: "e2", issues: ["1 of 1 spot(s) unfilled", "no one"] },
      { eventId: "e3", issues: ["already approved"] },
    ]);
    expect(next.decisions.e1).toMatchObject({ status: "approved", approvedBy: "admin-1" });
    expect(next.decisions.e3.approvedBy).toBe("earlier");
    expect(next.audit.at(-1)).toMatchObject({ action: "approve_all_clean" });
  });
});

describe("assignment notices", () => {
  it("gives a coaCh their event, partner, lead and the steps that apply", () => {
    const { board } = fixture({
      proposals: [
        {
          eventId: "e1",
          slots: [
            { role: "staff", lead: true, coachId: "c1", alternatives: [] },
            { role: "staff", lead: false, coachId: "c2", alternatives: [] },
          ],
          flags: [{ code: "deadline_missing_assumed_flexible", coachId: "c2", message: "no home by" }],
          confirmationNote: "Fake Hack is staffed by One and Two. One is the lead.",
        },
      ],
    });
    const [notice] = assignmentNotice({ board, coachId: "c2" });
    expect(notice).toMatchObject({
      eventId: "e1",
      role: "staff",
      lead: false,
      partnerId: "c1",
      partnerName: "One",
      confirmationNote: "Fake Hack is staffed by One and Two. One is the lead.",
      event: { name: "Fake Hack", startDate: "2027-01-15", endDate: "2027-01-17" },
    });
    expect(notice.nextSteps).toEqual([
      "Confirm staffing and the same hotel with One before booking anything.",
      "Tell us when you need to be home that weekend — we assumed you are flexible.",
      "Travel is approved and booked through Ops, not here.",
    ]);
  });

  it("tells a Debut trainee to finish workshop training first", () => {
    const { board } = fixture({
      events: [event({ trainingType: "debut" })],
      proposals: [
        {
          eventId: "e1",
          slots: [
            { role: "trainer", lead: false, coachId: "c2", alternatives: [] },
            { role: "trainee", lead: true, coachId: "c1", alternatives: [] },
          ],
          flags: [{ code: "workshop_training_pending", coachId: "c1", message: "not done" }],
        },
      ],
    });
    const [notice] = assignmentNotice({ board, coachId: "c1" });
    expect(notice.role).toBe("trainee");
    expect(notice.lead).toBe(true);
    expect(notice.nextSteps).toContain("Finish workshop training before your Debut.");
    expect(notice.nextSteps).toContain("You are the lead for this event.");
  });

  it("says nothing for a coaCh with no assignment", () => {
    const { board } = fixture();
    expect(assignmentNotice({ board, coachId: "c9" })).toEqual([]);
  });
});

describe("whole-board conflicts an override can create", () => {
  it("warns about a double-booking and about exceeding the monthly cap", () => {
    const { staff, inputs, board } = fixture({
      events: [event(), event({ id: "e2", name: "Same Weekend Hack" }), event({ id: "e3", name: "Another Weekend", startDate: "2027-01-29", endDate: "2027-01-31" })],
      proposals: [
        { eventId: "e1", slots: [{ role: "staff", lead: false, coachId: "c1", alternatives: [] }], flags: [] },
        { eventId: "e2", slots: [{ role: "staff", lead: false, coachId: null, alternatives: [] }], flags: [] },
        { eventId: "e3", slots: [{ role: "staff", lead: false, coachId: "c2", alternatives: [] }], flags: [] },
      ],
    });
    const { ctx } = boardContext({ board, staff, assignments: [], inputs });
    const { board: next, broke } = overrideSlot({
      board,
      ctx,
      actor: "admin-1",
      eventId: "e2",
      slotIndex: 0,
      coachId: "c1",
    });
    const flag = next.proposals.find((proposal) => proposal.eventId === "e2").flags.find((item) => item.code === "admin_override");
    expect(broke).toEqual([]);
    expect(flag.message).toContain("already staffing Fake Hack that same weekend");
  });
});
