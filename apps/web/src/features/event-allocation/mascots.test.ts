import { describe, expect, it } from "vitest";
import { activeMascot, allocationGuidePrompt } from "./mascots";

describe("activeMascot", () => {
  it("returns Keyboard Koala for the 2027 season and falls back safely", () => {
    expect(activeMascot("2027").name).toBe("Keyboard Koala");
    expect(activeMascot("2099").id).toBe("keyboard-koala");
  });
});

describe("allocationGuidePrompt", () => {
  it("guides the admin before allocations run", () => {
    const res = allocationGuidePrompt({
      eventsCount: 11,
      hasResult: false,
      readyCount: 0,
      attentionCount: 0,
      approvedCount: 0,
      totalCount: 0,
      tieCount: 0,
      levelTitle: "Cadet",
    });
    expect(res.mood).toBe("guide");
    expect(res.message).toContain("Generate Assignments");
  });

  it("encourages quick wins when ready events are available", () => {
    const res = allocationGuidePrompt({
      eventsCount: 11,
      hasResult: true,
      readyCount: 5,
      attentionCount: 6,
      approvedCount: 0,
      totalCount: 11,
      tieCount: 1,
      levelTitle: "Cadet",
    });
    expect(res.mood).toBe("encourage");
    expect(res.message).toContain("conflict-free");
    expect(res.message).toContain("fast XP");
  });

  it("celebrates when a region is cleared", () => {
    const res = allocationGuidePrompt({
      eventsCount: 12,
      hasResult: true,
      readyCount: 5,
      attentionCount: 6,
      approvedCount: 1,
      totalCount: 12,
      tieCount: 1,
      levelTitle: "Cadet",
      recentBannerKind: "region",
      clearedRegionLabel: "APAC",
    });
    expect(res.mood).toBe("celebrate");
    expect(res.message).toContain("APAC region cleared!");
  });

  it("nudges on unresolved ties once quick wins are cleared", () => {
    const res = allocationGuidePrompt({
      eventsCount: 11,
      hasResult: true,
      readyCount: 0,
      attentionCount: 5,
      approvedCount: 6,
      totalCount: 11,
      tieCount: 1,
      levelTitle: "Strategist",
    });
    expect(res.mood).toBe("nudge");
    expect(res.message).toContain("same coaCh");
  });

  it("celebrates when all events are approved", () => {
    const res = allocationGuidePrompt({
      eventsCount: 11,
      hasResult: true,
      readyCount: 0,
      attentionCount: 0,
      approvedCount: 11,
      totalCount: 11,
      tieCount: 0,
      levelTitle: "Event Lead",
    });
    expect(res.mood).toBe("celebrate");
    expect(res.message).toContain("Launch Allocations");
  });
});
