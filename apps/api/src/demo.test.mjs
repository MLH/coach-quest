import { describe, expect, it } from "vitest";
import { DEMO_RECORD_ID, DEMO_TOKEN, demoSnapshot, isDemoToken } from "./demo.mjs";

describe("the demo account", () => {
  it("is one invented coaCh, not a Zoho record", () => {
    const snapshot = demoSnapshot();
    const [staff] = snapshot.staff;
    expect(staff.ID).toBe(DEMO_RECORD_ID);
    expect(staff.Display_Name).toBe("Keyboard Koala");
    expect(snapshot.assignments.every((row) => row.Staff.ID === DEMO_RECORD_ID)).toBe(true);
    expect(snapshot.assignments.every((row) => row.ID.startsWith(DEMO_RECORD_ID))).toBe(true);
  });

  it("has an event ahead with a pack on its way", () => {
    const snapshot = demoSnapshot();
    const today = new Date().toISOString().slice(0, 10);
    const upcoming = snapshot.assignments.find((row) => row.Member_Event_Application.end_date >= today);
    expect(upcoming).toBeDefined();
    expect(upcoming.Event_Pack_Status).toBe("in_transit");
    expect(typeof upcoming.Event_Lat).toBe("number");
  });

  it("only answers to its own token", () => {
    expect(isDemoToken(DEMO_TOKEN)).toBe(true);
    expect(isDemoToken("another-token-entirely")).toBe(false);
    expect(isDemoToken("")).toBe(false);
  });
});
