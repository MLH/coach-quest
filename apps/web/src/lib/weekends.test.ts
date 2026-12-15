import { describe, expect, it } from "vitest";
import { DAY_ORDER, dayDate, daysSummary, upcomingFridays } from "./weekends";

describe("upcomingFridays", () => {
  it("starts with the Friday coming up", () => {
    // Wednesday 16 Dec 2026 -> Friday 18 Dec 2026
    expect(upcomingFridays(new Date("2026-12-16T12:00:00Z"), 3)).toEqual(["2026-12-18", "2026-12-25", "2027-01-01"]);
  });

  it("includes today when today is Friday", () => {
    expect(upcomingFridays(new Date("2026-12-18T09:00:00Z"), 1)).toEqual(["2026-12-18"]);
  });

  it("rolls to the next Friday once the weekend has started", () => {
    // Sunday 20 Dec 2026 -> Friday 25 Dec 2026
    expect(upcomingFridays(new Date("2026-12-20T09:00:00Z"), 1)).toEqual(["2026-12-25"]);
  });

  it("crosses a year boundary without drifting", () => {
    expect(upcomingFridays(new Date("2026-12-30T09:00:00Z"), 2)).toEqual(["2027-01-01", "2027-01-08"]);
  });
});

describe("dayDate", () => {
  it("maps Friday as day zero through Monday as day three", () => {
    const friday = "2027-01-15";
    expect(dayDate(friday, "fri")).toBe("2027-01-15");
    expect(dayDate(friday, "sat")).toBe("2027-01-16");
    expect(dayDate(friday, "sun")).toBe("2027-01-17");
    expect(dayDate(friday, "mon")).toBe("2027-01-18");
  });
});

describe("daysSummary", () => {
  it("keeps weekday order regardless of selection order", () => {
    expect(daysSummary(["mon", "fri", "sun"])).toBe("Fri, Sun, Mon");
  });

  it("is empty when nothing is selected", () => {
    expect(daysSummary([])).toBe("");
  });

  it("offers four pickable days, Monday included", () => {
    expect(DAY_ORDER).toEqual(["fri", "sat", "sun", "mon"]);
  });
});
