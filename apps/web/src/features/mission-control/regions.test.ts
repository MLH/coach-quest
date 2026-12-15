import { describe, expect, it } from "vitest";
import type { EventProposal, MlhEvent } from "@coach-quest/shared";
import { regionOfEvent, summarizeRegion } from "./regions";

function event(id: string, country: string, league = "Major League Hacking"): MlhEvent {
  return {
    id,
    name: id,
    league,
    leaguePriority: 1,
    city: "",
    country,
    airport: "JFK",
    lat: 0,
    lng: 0,
    startDate: "2027-01-15",
    endDate: "2027-01-17",
    timezone: "UTC",
    startsAt: "2027-01-15T17:00:00Z",
    endsAt: "2027-01-17T14:00:00Z",
    organizerArrivalAt: "2027-01-15T11:00:00Z",
    assignmentCategory: "member",
    attendees: 300,
    staffRequired: 1,
    drivingRequired: false,
    travelCostTier: 3,
    travelEase: 3,
    language: "en",
    requests: {},
  };
}

function proposal(eventId: string, open = false): EventProposal {
  return {
    eventId,
    slots: [{ role: "staff", coachId: open ? null : "c-1", lead: false, alternatives: [] }],
    flags: open ? [{ code: "unstaffed", eventId, message: "open" }] : [],
  };
}

describe("regionOfEvent", () => {
  it("maps event countries to APAC, EU, and NA", () => {
    expect(regionOfEvent(event("1", "Japan"))).toBe("apac");
    expect(regionOfEvent(event("2", "India"))).toBe("apac");
    expect(regionOfEvent(event("3", "UK"))).toBe("eu");
    expect(regionOfEvent(event("4", "Germany"))).toBe("eu");
    expect(regionOfEvent(event("5", "USA"))).toBe("na");
    expect(regionOfEvent(event("6", "Canada"))).toBe("na");
  });

  it("falls back to league when country is unrecognized", () => {
    expect(regionOfEvent(event("7", "", "APAC"))).toBe("apac");
    expect(regionOfEvent(event("8", "", "EU"))).toBe("eu");
  });
});

describe("summarizeRegion", () => {
  const events = [event("a", "Japan"), event("b", "UK"), event("c", "USA"), event("d", "Canada")];
  const byId = new Map(events.map((item) => [item.id, item]));
  const proposals = [proposal("a"), proposal("b", true), proposal("c"), proposal("d")];

  it("computes counts and completion per region without altering global state", () => {
    const apac = summarizeRegion({
      region: "apac",
      proposals,
      eventsById: byId,
      decisions: { a: { status: "approved" } },
      hasOpenIssues: (p) => p.flags.length > 0,
    });
    expect(apac).toMatchObject({ total: 1, approved: 1, ready: 0, attention: 0, percent: 100, complete: true });

    const eu = summarizeRegion({
      region: "eu",
      proposals,
      eventsById: byId,
      decisions: { a: { status: "approved" } },
      hasOpenIssues: (p) => p.flags.length > 0,
    });
    expect(eu).toMatchObject({ total: 1, approved: 0, ready: 0, attention: 1, percent: 0, complete: false });

    const na = summarizeRegion({
      region: "na",
      proposals,
      eventsById: byId,
      decisions: { a: { status: "approved" }, c: { status: "approved" } },
      hasOpenIssues: (p) => p.flags.length > 0,
    });
    expect(na).toMatchObject({ total: 2, approved: 1, ready: 1, attention: 0, percent: 50, complete: false });
  });
});
