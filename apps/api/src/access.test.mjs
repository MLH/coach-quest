import { describe, expect, it } from "vitest";
import { ADMIN, COACH, accessForToken, hashToken, recordIdForToken, roleForStaffRow } from "./access.mjs";

const coachToken = "a".repeat(32);
const adminToken = "b".repeat(32);

const tokens = {
  "synthetic-1001": { hash: hashToken(coachToken), role: COACH },
  "synthetic-9000": { hash: hashToken(adminToken), role: ADMIN },
};

describe("accessForToken", () => {
  it("finds the coaCh whose link this is, and their role", () => {
    expect(accessForToken(tokens, coachToken)).toEqual({ recordId: "synthetic-1001", role: COACH });
  });

  it("carries the admin role for a Full Time MLHer", () => {
    expect(accessForToken(tokens, adminToken)).toEqual({ recordId: "synthetic-9000", role: ADMIN });
  });

  it("refuses a token that is not on file", () => {
    expect(accessForToken(tokens, "c".repeat(32))).toBeNull();
  });

  it("refuses an empty, short or missing token", () => {
    expect(accessForToken(tokens, "")).toBeNull();
    expect(accessForToken(tokens, "short")).toBeNull();
    expect(accessForToken(tokens, undefined)).toBeNull();
  });

  it("does not match on a prefix or a truncated token", () => {
    expect(accessForToken(tokens, "a".repeat(31))).toBeNull();
    expect(accessForToken(tokens, "a".repeat(33))).toBeNull();
  });

  it("reads a bare hash from an older file as a coaCh link", () => {
    expect(accessForToken({ "synthetic-1001": hashToken(coachToken) }, coachToken)).toEqual({
      recordId: "synthetic-1001",
      role: COACH,
    });
  });

  it("keeps only hashes, never the token itself", () => {
    expect(JSON.stringify(tokens)).not.toContain(coachToken);
    expect(recordIdForToken(tokens, coachToken)).toBe("synthetic-1001");
  });
});

describe("roleForStaffRow", () => {
  it("makes a Full Time MLHer an admin from Types even when the employee number is blank", () => {
    expect(roleForStaffRow({ Types: ["Event Staff", "Full-Time MLHer"], Full_Time_Employee_Number: "" })).toBe(ADMIN);
  });

  it("also makes an admin from the employee number alone", () => {
    expect(roleForStaffRow({ Full_Time_Employee_Number: "1" })).toBe(ADMIN);
  });

  it("leaves a coaCh a coaCh", () => {
    expect(roleForStaffRow({ Types: ["Coach"], Full_Time_Employee_Number: "" })).toBe(COACH);
    expect(roleForStaffRow({})).toBe(COACH);
  });
});
