import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let scratch;
let store;

beforeEach(async () => {
  scratch = await mkdtemp(join(tmpdir(), "allocation-store-"));
  process.env.ALLOCATION_DATA_DIR = scratch;
  vi.resetModules();
  store = await import("./store.mjs");
});

afterEach(async () => {
  delete process.env.ALLOCATION_DATA_DIR;
  await rm(scratch, { recursive: true, force: true });
});

describe("month paths", () => {
  it("only accepts a YYYY-MM month, because it becomes a path segment", () => {
    expect(store.assertMonth("2027-01")).toBe("2027-01");
    for (const bad of ["2027-13", "2027-1", "../../etc", "", null]) {
      expect(() => store.assertMonth(bad)).toThrow(/YYYY-MM/);
    }
    expect(() => store.monthDir("../../secret")).toThrow(/YYYY-MM/);
  });
});

describe("board storage", () => {
  it("round-trips a board and reads nothing for a month with no run", async () => {
    expect(await store.readBoard("2027-01")).toBeNull();
    await store.saveBoard("2027-01", { month: "2027-01", proposals: [], audit: [] });
    expect(await store.readBoard("2027-01")).toMatchObject({ month: "2027-01" });
  });

  it("appends audit entries in order and keeps the earliest timestamp", async () => {
    const first = store.auditEntry({ actor: "a1", action: "run", detail: "first" });
    const second = store.auditEntry({ actor: "a2", action: "approve", eventId: "e1", reason: "checked with the HCM" });
    const board = store.withAudit(store.withAudit({ month: "2027-01", audit: [] }, first), second);
    expect(board.audit.map((entry) => entry.action)).toEqual(["run", "approve"]);
    expect(board.audit[1]).toMatchObject({ actor: "a2", eventId: "e1", reason: "checked with the HCM" });
    expect(board.updatedAt).toBe(board.audit[1].at);

    await store.saveBoard("2027-01", board);
    const stored = await store.readBoard("2027-01");
    expect(stored.audit).toHaveLength(2);
  });

  it("leaves the reason out when the admin wrote none", () => {
    const entry = store.auditEntry({ actor: "a1", action: "approve", eventId: "e1" });
    expect(entry).not.toHaveProperty("reason");
  });
});

describe("inputs", () => {
  it("merges a patch without dropping the other coaches or events", () => {
    const merged = store.mergeInputs(
      { events: { e1: { leaguePriority: 1 } }, coaches: { c1: { languages: ["en"] } }, availability: { c1: [] } },
      { coaches: { c2: { canTrain: true } } },
    );
    expect(merged.events.e1).toEqual({ leaguePriority: 1 });
    expect(merged.coaches).toEqual({ c1: { languages: ["en"] }, c2: { canTrain: true } });
    expect(merged.availability.c1).toEqual([]);
  });

  it("starts from an empty document when nothing is stored yet", async () => {
    expect(await store.readInputs("2027-02")).toBeNull();
    expect(store.mergeInputs(null, {})).toEqual({ events: {}, coaches: {}, availability: {} });
  });
});

describe("decisions", () => {
  it("treats an event with no decision as proposed", () => {
    expect(store.decisionFor({ decisions: {} }, "e1")).toEqual({ status: "proposed" });
    expect(store.decisionFor({ decisions: { e1: { status: "approved" } } }, "e1")).toEqual({ status: "approved" });
    expect(store.decisionFor(null, "e1")).toEqual({ status: "proposed" });
  });
});
