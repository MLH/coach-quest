import { describe, expect, it } from "vitest";
import { hashToken, recordIdForToken } from "./access.mjs";

const tokens = {
  "synthetic-1001": hashToken("a".repeat(32)),
  "synthetic-1002": hashToken("b".repeat(32)),
};

describe("recordIdForToken", () => {
  it("finds the coaCh whose link this is", () => {
    expect(recordIdForToken(tokens, "b".repeat(32))).toBe("synthetic-1002");
  });

  it("refuses a token that is not on file", () => {
    expect(recordIdForToken(tokens, "c".repeat(32))).toBeNull();
  });

  it("refuses an empty, short or missing token", () => {
    expect(recordIdForToken(tokens, "")).toBeNull();
    expect(recordIdForToken(tokens, "short")).toBeNull();
    expect(recordIdForToken(tokens, undefined)).toBeNull();
  });

  it("does not match on a prefix or a truncated token", () => {
    expect(recordIdForToken(tokens, "a".repeat(31))).toBeNull();
    expect(recordIdForToken(tokens, "a".repeat(33))).toBeNull();
  });

  it("keeps only hashes, never the token itself", () => {
    expect(Object.values(tokens).every((hash) => /^[0-9a-f]{64}$/.test(hash))).toBe(true);
    expect(JSON.stringify(tokens)).not.toContain("a".repeat(32));
  });
});
