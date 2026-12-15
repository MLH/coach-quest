/**
 * Seasonal MLH mascots for Coach Quest.
 *
 * Kept as a season-keyed registry so each new MLH season can swap in its
 * mascot (and future iterations can unlock historical mascots via achievements)
 * without touching component logic.
 */

export type MascotMood = "guide" | "encourage" | "nudge" | "celebrate";

export interface SeasonMascot {
  id: string;
  name: string;
  season: string;
  title: string;
  imageSrc: string;
  alt: string;
}

export const CURRENT_SEASON = "2027";

export const SEASON_MASCOTS: Record<string, SeasonMascot> = {
  "2027": {
    id: "keyboard-koala",
    name: "Keyboard Koala",
    season: "2027",
    title: "2027 Season Companion",
    imageSrc: "/mascots/keyboard-koala-2027.png",
    alt: "Keyboard Koala holding a blue mechanical keyboard and wearing a yellow MLH t-shirt",
  },
};

export function activeMascot(season: string = CURRENT_SEASON): SeasonMascot {
  return SEASON_MASCOTS[season] ?? SEASON_MASCOTS[CURRENT_SEASON];
}

export interface GuideState {
  eventsCount: number;
  hasResult: boolean;
  readyCount: number;
  attentionCount: number;
  approvedCount: number;
  totalCount: number;
  tieCount: number;
  levelTitle: string;
  recentBannerKind?: "milestone" | "region" | "reward" | "note" | null;
  activeRegionLabel?: string | null;
  clearedRegionLabel?: string | null;
}

export function missionGuidePrompt(state: GuideState): { mood: MascotMood; message: string } {
  if (state.eventsCount === 0) {
    return {
      mood: "nudge",
      message: "Load a month or upload a CSV to get your missions on the board.",
    };
  }

  if (!state.hasResult) {
    return {
      mood: "guide",
      message: `${state.eventsCount} events ready! Click Generate Assignments and I'll sort quick wins from conflicts.`,
    };
  }

  if (state.totalCount > 0 && state.approvedCount === state.totalCount) {
    return {
      mood: "celebrate",
      message: `All ${state.totalCount} missions cleared! Hit Launch Missions whenever you're ready, ${state.levelTitle}.`,
    };
  }

  if (state.recentBannerKind === "region" && state.clearedRegionLabel) {
    return {
      mood: "celebrate",
      message: `${state.clearedRegionLabel} region cleared! Pick another region tab to keep marching toward monthly launch.`,
    };
  }

  if (state.recentBannerKind === "milestone") {
    return {
      mood: "encourage",
      message: "Awesome momentum! Keep clearing missions to unlock your next rank.",
    };
  }

  if (state.readyCount > 0) {
    const scope = state.activeRegionLabel && state.activeRegionLabel !== "All Events" ? ` in ${state.activeRegionLabel}` : "";
    return {
      mood: "encourage",
      message: `${state.readyCount} mission${state.readyCount === 1 ? " is" : "s are"} conflict-free${scope} — approve for fast XP!`,
    };
  }

  if (state.tieCount > 0) {
    return {
      mood: "nudge",
      message: "Two events want the same coaCh this weekend — pick which one keeps them under Needs Attention.",
    };
  }

  if (state.attentionCount > 0) {
    return {
      mood: "nudge",
      message: `${state.attentionCount} item${state.attentionCount === 1 ? "" : "s"} left in Needs Attention — review the warning or Edit to swap coaChes.`,
    };
  }

  return {
    mood: "guide",
    message: "Review your assignments below and approve when they look good.",
  };
}
