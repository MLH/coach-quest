import { describe, expect, it } from "vitest";
import { MAX_CUSTOM_SKILLS, SKILL_OPTIONS, customSkillError, skillLabel } from "./skills";

describe("skill options", () => {
  it("offers AI beside ML", () => {
    expect(skillLabel("ai")).toBe("AI");
    expect(SKILL_OPTIONS.map((option) => option.key)).toContain("ai");
  });
});

describe("customSkillError", () => {
  it("accepts a skill the coaCh types", () => {
    expect(customSkillError([], "Robotics")).toBeNull();
  });

  it("refuses an empty answer", () => {
    expect(customSkillError([], "   ")).toBe("Type a skill first.");
  });

  it("refuses a fixed skill under another casing", () => {
    expect(customSkillError([], " ai ")).toBe('"ai" is already on the list.');
  });

  it("refuses the same custom skill twice", () => {
    expect(customSkillError(["Robotics"], "robotics")).toBe('"robotics" is already on the list.');
  });

  it("stops at three of their own", () => {
    expect(customSkillError(["One", "Two", "Three"], "Four")).toBe(
      `You can add ${MAX_CUSTOM_SKILLS} skills of your own.`,
    );
  });

  it("refuses a skill long enough to break the card", () => {
    expect(customSkillError([], "a".repeat(25))).toBe("Keep it under 24 characters.");
  });
});
