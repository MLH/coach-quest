import { describe, expect, it } from "vitest";
import { CSV_TEMPLATE, parseEventsCsv } from "./csv";

describe("CSV import", () => {
  it("reads the template it hands out including optional league notes", () => {
    const { events, notes, errors } = parseEventsCsv(CSV_TEMPLATE, "2027-02");
    expect(errors).toEqual([]);
    expect(events).toHaveLength(2);
    expect(notes[events[0].id]).toContain("Hardware-centric");
    expect(notes[events[1].id]).toContain("training event");
    expect(events[0]).toMatchObject({
      name: "HackMIT",
      city: "Boston",
      airport: "BOS",
      startDate: "2027-02-12",
      endDate: "2027-02-14",
      attendees: 900,
      leaguePriority: 1,
      staffRequired: 2,
    });
    expect(events[1].trainingType).toBe("cohort");
  });

  it("says what is wrong with the header, and adds nothing", () => {
    const { events, errors } = parseEventsCsv("name,city\nHackMIT,Boston");
    expect(events).toEqual([]);
    expect(errors[0].message).toContain("start_date, end_date");
  });

  it("reports the line number for a row it cannot use", () => {
    const { events, errors } = parseEventsCsv(
      ["name,start_date,end_date", "Good,2027-02-12,2027-02-14", "Bad,12/02/2027,2027-02-14", ",2027-02-12,2027-02-14"].join("\n"),
      "2027-02",
    );
    expect(events).toHaveLength(1);
    expect(errors.map((problem) => problem.line)).toEqual([3, 4]);
    expect(errors[1].message).toBe("No event name.");
  });

  it("keeps a quoted comma inside a cell", () => {
    const { events } = parseEventsCsv(
      ['name,city,start_date,end_date', '"Hack, The Sequel","Austin, TX",2027-02-12,2027-02-14'].join("\n"),
      "2027-02",
    );
    expect(events[0]).toMatchObject({ name: "Hack, The Sequel", city: "Austin, TX" });
  });

  it("flags an event outside the month being allocated, because it would not be staffed", () => {
    const { events, errors } = parseEventsCsv(
      ["name,start_date,end_date", "Next Month,2027-03-12,2027-03-14"].join("\n"),
      "2027-02",
    );
    expect(events).toEqual([]);
    expect(errors[0].message).toContain("outside 2027-02");
  });

  it("warns about a weekend that is not Friday–Sunday or Saturday–Sunday", () => {
    const { events, errors } = parseEventsCsv(
      ["name,start_date,end_date", "Midweek,2027-02-09,2027-02-10"].join("\n"),
      "2027-02",
    );
    expect(events).toHaveLength(1);
    expect(errors[0].message).toContain("manual list");
  });
});
