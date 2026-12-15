import { describe, expect, it } from "vitest";
import { mapZohoEvents, offsetFor, type ZohoApplicationRow, type ZohoEventRow } from "./mapZohoEvents";

/** Shapes only: every value here is made up. */
function eventRow(over: Partial<ZohoEventRow> = {}): ZohoEventRow {
  return {
    ID: "e1",
    Identifier: "Fake Hack - s2027",
    League_Allocations_Priority: "2",
    "Member_Event_Application.ID": "a1",
    "Member_Event_Application.hackathon_name": "Fake Hack",
    "Member_Event_Application.hackathon_league": "NA",
    "Member_Event_Application.start_date": "2027-01-15",
    "Member_Event_Application.end_date": "2027-01-17",
    "Member_Event_Application.attendee_estimate": "300",
    "Member_Event_Application.section1_city": "Toronto",
    "Member_Event_Application.section1_region": "ON",
    "Member_Event_Application.section1_hackathon_country": "Canada",
    ...over,
  };
}

function applicationRow(over: Partial<ZohoApplicationRow> = {}): ZohoApplicationRow {
  return {
    ID: "a1",
    hackathon_name: "Fake Hack",
    start_date: "2027-01-15",
    end_date: "2027-01-17",
    hacker_check_in_start_date_time: "2027-01-15 17:00",
    hackathon_end_date_time: "2027-01-17 14:00",
    organizer_arrival_date_time: "2027-01-15 11:00",
    attendee_estimate: "300",
    section1_city: "Toronto",
    section1_hackathon_country: "Canada",
    section1_time_zone: "America/Toronto",
    ...over,
  };
}

function map(rows: ZohoEventRow[], applications: ZohoApplicationRow[] = [], overrides = {}) {
  return mapZohoEvents({ targetMonth: "2027-01", events: rows, applications, overrides });
}

describe("mapZohoEvents", () => {
  it("maps a Fri–Sun member event with the venue zone on every time", () => {
    const result = map([eventRow()], [applicationRow()]);
    expect(result.events).toHaveLength(1);
    const event = result.events[0];
    expect(event).toMatchObject({
      id: "e1",
      name: "Fake Hack",
      league: "NA",
      leaguePriority: 2,
      city: "Toronto",
      country: "Canada",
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
      language: "en",
    });
    expect(result.issues.map((issue) => issue.code)).toEqual(["missing_airport"]);
  });

  it("needs two staff at 750 attendees and above, one below", () => {
    const [small, large] = map(
      [
        eventRow({ ID: "small", "Member_Event_Application.attendee_estimate": "749" }),
        eventRow({ ID: "large", "Member_Event_Application.attendee_estimate": "750" }),
      ],
      [],
    ).events;
    expect(small.staffRequired).toBe(1);
    expect(large.staffRequired).toBe(2);
  });

  it("blocks an event Zoho has no priority for, and keeps it on the board", () => {
    const result = map([eventRow({ League_Allocations_Priority: "" })]);
    expect(result.events).toHaveLength(1);
    expect(result.events[0].leaguePriority).toBe(5);
    expect(result.issues).toContainEqual(
      expect.objectContaining({ code: "missing_priority", blocking: true, eventName: "Fake Hack" }),
    );
  });

  it("flags a weekend that is neither Fri–Sun nor Sat–Sun", () => {
    const result = map([
      eventRow({
        "Member_Event_Application.start_date": "2027-01-22",
        "Member_Event_Application.end_date": "2027-01-31",
      }),
    ]);
    expect(result.issues).toContainEqual(expect.objectContaining({ code: "non_standard_weekend", blocking: true }));
  });

  it("keeps Zoho's clock time when the venue zone is missing, and asks for the zone", () => {
    const result = map([eventRow()], [applicationRow({ section1_time_zone: "" })]);
    expect(result.events[0].startsAt).toBe("2027-01-15T17:00:00");
    expect(result.issues).toContainEqual(expect.objectContaining({ code: "missing_timezone", blocking: true }));
  });

  it("falls back to a placeholder time when Zoho has none, without blocking", () => {
    const result = map([
      eventRow(),
    ], [
      applicationRow({
        hacker_check_in_start_date_time: "",
        hackathon_end_date_time: "",
        organizer_arrival_date_time: "",
      }),
    ]);
    expect(result.events[0].startsAt).toBe("2027-01-15T17:00:00-05:00");
    expect(result.issues).toContainEqual(expect.objectContaining({ code: "missing_ceremony_times", blocking: false }));
  });

  it("lets an admin override anything Zoho gets wrong or omits", () => {
    const result = map([eventRow({ League_Allocations_Priority: "" })], [], {
      e1: {
        leaguePriority: 1,
        staffRequired: 2,
        airport: "yyz",
        coordinates: { lat: 43.66, lng: -79.39 },
        timezone: "America/Toronto",
        language: "fr",
        drivingRequired: true,
        trainingType: "paired",
      },
    });
    expect(result.events[0]).toMatchObject({
      leaguePriority: 1,
      staffRequired: 2,
      airport: "YYZ",
      lat: 43.66,
      lng: -79.39,
      language: "fr",
      drivingRequired: true,
      trainingType: "paired",
    });
    expect(result.issues.map((issue) => issue.code)).not.toContain("missing_priority");
    expect(result.issues.map((issue) => issue.code)).not.toContain("missing_airport");
  });

  it("leaves events from another month out of the run", () => {
    const result = map([
      eventRow({ ID: "feb", "Member_Event_Application.start_date": "2027-02-05", "Member_Event_Application.end_date": "2027-02-07" }),
    ]);
    expect(result.events).toHaveLength(0);
    expect(result.skipped).toEqual([
      expect.objectContaining({ eventId: "feb", reason: "starts outside the month being allocated" }),
    ]);
  });

  it("prefers the application row's own fields, falling back to the joined event row", () => {
    const result = map(
      [eventRow({ "Member_Event_Application.attendee_estimate": "" })],
      [applicationRow({ attendee_estimate: "1000" })],
    );
    expect(result.events[0].attendees).toBe(1000);
    expect(result.events[0].staffRequired).toBe(2);
  });
});

describe("offsetFor", () => {
  it("returns the zone's offset at that local moment", () => {
    expect(offsetFor("2027-01-15T17:00:00", "America/Toronto")).toBe("-05:00");
    expect(offsetFor("2027-07-15T17:00:00", "America/Toronto")).toBe("-04:00");
    expect(offsetFor("2027-01-15T17:00:00", "Europe/Berlin")).toBe("+01:00");
  });

  it("returns null for a zone the runtime does not know", () => {
    expect(offsetFor("2027-01-15T17:00:00", "Mars/Olympus_Mons")).toBeNull();
  });
});

describe("applications from both reports", () => {
  it("takes the city from one report and the ceremony times from the other", () => {
    const result = map(
      [eventRow()],
      [
        applicationRow({
          section1_city: "Toronto",
          section1_time_zone: "",
          hacker_check_in_start_date_time: "",
        }),
        applicationRow({ section1_city: "", section1_time_zone: "America/Toronto" }),
      ],
    );
    expect(result.events[0]).toMatchObject({
      city: "Toronto",
      timezone: "America/Toronto",
      startsAt: "2027-01-15T17:00:00-05:00",
    });
    expect(result.issues.map((issue) => issue.code)).not.toContain("missing_location");
    expect(result.issues.map((issue) => issue.code)).not.toContain("missing_timezone");
  });
});

describe("location fallbacks", () => {
  it("uses the confirmed venue address when section1 is blank", () => {
    const result = map(
      [eventRow({ "Member_Event_Application.section1_city": "", "Member_Event_Application.section1_hackathon_country": "" })],
      [applicationRow({ section1_city: "", section1_hackathon_country: "", venue_address_city: "Toronto", venue_address_country: "Canada" })],
    );
    expect(result.events[0]).toMatchObject({ city: "Toronto", country: "Canada" });
    expect(result.issues.map((issue) => issue.code)).not.toContain("missing_location");
  });

  it("falls back to the shipping address as a last resort", () => {
    const result = map(
      [eventRow({ "Member_Event_Application.section1_city": "", "Member_Event_Application.section1_hackathon_country": "" })],
      [applicationRow({ section1_city: "", section1_hackathon_country: "", Organizer_Shipping_Address_City: "Ottawa", Organizer_Shipping_Address_Country: "Canada" })],
    );
    expect(result.events[0]).toMatchObject({ city: "Ottawa", country: "Canada" });
  });
});
