/**
 * Campaign scoring for the admin: XP, levels, progress, achievements and the
 * completion summary.
 *
 * Two rules keep the game honest. Only an approved assignment counts, and only
 * if the spot is filled by someone the engine considered valid — an override that
 * overruled a hard rule earns nothing, so filling a slot is never rewarded on its
 * own. And every award is keyed by `eventId:slotIndex:coachId`, so approving the
 * same thing twice earns nothing the second time, and reopening a mission
 * removes exactly what that approval earned.
 */
import type { EventProposal, MlhEvent } from "@coach-quest/shared";

export type DecisionStatus = "proposed" | "approved";

export interface Decision {
  status: DecisionStatus;
  at?: string;
}

export type Decisions = Record<string, Decision>;

export const XP = {
  /** One approved, valid coaCh on one mission. */
  assignment: 100,
  /** Both halves of a training pairing approved. */
  trainingPair: 50,
  /** A two-person mission fully staffed and approved. */
  pairBonus: 25,
} as const;

export const XP_PER_LEVEL = 500;

export const LEVEL_TITLES = [
  "Cadet",
  "Quartermaster",
  "Strategist",
  "Mission Lead",
  "Campaign Commander",
] as const;

export interface Award {
  /** `eventId:slotIndex:coachId` — the idempotency key. */
  key: string;
  eventId: string;
  slotIndex: number;
  coachId: string;
  kind: "assignment" | "training_pair" | "pair_bonus";
  xp: number;
  label: string;
}

/** A spot counts only when it is filled and the engine's rules were not overruled for it. */
export function isSlotValid(proposal: EventProposal, slotIndex: number): boolean {
  const slot = proposal.slots[slotIndex];
  if (!slot?.coachId) return false;
  return !proposal.flags.some((flag) => flag.code === "admin_override" && flag.coachId === slot.coachId);
}

export function approvalOf(decisions: Decisions, eventId: string): DecisionStatus {
  return decisions[eventId]?.status === "approved" ? "approved" : "proposed";
}

/**
 * What has been earned right now. Rebuilt from the decisions every time, which is
 * what makes reopening reverse it without any bookkeeping to get out of step.
 */
export function awardsFor(proposals: EventProposal[], events: MlhEvent[], decisions: Decisions): Award[] {
  const awards: Award[] = [];
  const eventById = new Map(events.map((event) => [event.id, event]));

  for (const proposal of proposals) {
    if (approvalOf(decisions, proposal.eventId) !== "approved") continue;

    const valid = proposal.slots
      .map((slot, index) => ({ slot, index }))
      .filter(({ index }) => isSlotValid(proposal, index));

    for (const { slot, index } of valid) {
      awards.push({
        key: `${proposal.eventId}:${index}:${slot.coachId}`,
        eventId: proposal.eventId,
        slotIndex: index,
        coachId: slot.coachId!,
        kind: "assignment",
        xp: XP.assignment,
        label: `Approved assignment at ${eventById.get(proposal.eventId)?.name ?? proposal.eventId}`,
      });
    }

    const training = proposal.slots.some((slot) => slot.role === "trainee" && slot.coachId);
    const trainer = proposal.slots.some((slot) => slot.role === "trainer" && slot.coachId);
    if (training && trainer) {
      awards.push({
        key: `${proposal.eventId}:pair`,
        eventId: proposal.eventId,
        slotIndex: -1,
        coachId: proposal.slots.find((slot) => slot.role === "trainee")?.coachId ?? "",
        kind: "training_pair",
        xp: XP.trainingPair,
        label: `Training pairing confirmed at ${eventById.get(proposal.eventId)?.name ?? proposal.eventId}`,
      });
    }

    // A training pairing has its own reward, so it does not also collect this one.
    const fullyStaffed =
      proposal.slots.length >= 2 &&
      !proposal.slots.some((slot) => slot.role === "trainee") &&
      proposal.slots.every((slot, index) => isSlotValid(proposal, index));
    if (fullyStaffed) {
      awards.push({
        key: `${proposal.eventId}:pair_bonus`,
        eventId: proposal.eventId,
        slotIndex: -1,
        coachId: "",
        kind: "pair_bonus",
        xp: XP.pairBonus,
        label: `Two-person mission fully staffed at ${eventById.get(proposal.eventId)?.name ?? proposal.eventId}`,
      });
    }
  }

  return awards;
}

export function xpTotal(awards: Award[]): number {
  return awards.reduce((total, award) => total + award.xp, 0);
}

export interface Level {
  level: number;
  title: string;
  into: number;
  needed: number;
  ratio: number;
}

export function levelFor(xp: number): Level {
  const level = Math.max(1, Math.floor(xp / XP_PER_LEVEL) + 1);
  const into = xp - (level - 1) * XP_PER_LEVEL;
  return {
    level,
    title: LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)],
    into,
    needed: XP_PER_LEVEL,
    ratio: Math.min(1, into / XP_PER_LEVEL),
  };
}

export interface Progress {
  total: number;
  approved: number;
  staffed: number;
  percent: number;
}

/** Progress follows approvals, so it can move backwards when a mission is reopened. */
export function progressFor(proposals: EventProposal[], decisions: Decisions): Progress {
  const total = proposals.length;
  const approved = proposals.filter((proposal) => approvalOf(decisions, proposal.eventId) === "approved").length;
  const staffed = proposals.filter(
    (proposal) =>
      approvalOf(decisions, proposal.eventId) === "approved" &&
      proposal.slots.length > 0 &&
      proposal.slots.every((slot, index) => isSlotValid(proposal, index)),
  ).length;
  return { total, approved, staffed, percent: total ? Math.round((approved / total) * 100) : 0 };
}

export const MILESTONES = [25, 50, 75, 100] as const;

/** Which milestones a jump from one percentage to another crossed. */
export function milestonesBetween(previousPercent: number, nextPercent: number): number[] {
  return MILESTONES.filter((milestone) => previousPercent < milestone && nextPercent >= milestone);
}

export type AchievementKey = "mentor_match" | "problem_solver" | "master_strategist";

export interface Achievement {
  key: AchievementKey;
  label: string;
  description: string;
  earnedAt: string;
}

export const ACHIEVEMENT_COPY: Record<AchievementKey, { label: string; description: string }> = {
  mentor_match: { label: "Mentor Match", description: "Confirmed a training pairing." },
  problem_solver: { label: "Problem Solver", description: "Cleared a mission that had an exception." },
  master_strategist: { label: "Master Strategist", description: "Completed the whole month." },
};

/**
 * Earned achievements, keyed so they are never awarded twice. `resolvedEventIds`
 * is the set of missions that had an open exception when the run happened and
 * have since been approved — solving a real problem, not merely approving.
 */
export function achievementsFor({
  proposals,
  decisions,
  resolvedEventIds = [],
}: {
  proposals: EventProposal[];
  decisions: Decisions;
  resolvedEventIds?: string[];
}): Achievement[] {
  const earned: Achievement[] = [];
  const at = new Date().toISOString();

  const mentor = proposals.some(
    (proposal) =>
      approvalOf(decisions, proposal.eventId) === "approved" &&
      proposal.slots.some((slot) => slot.role === "trainee" && slot.coachId) &&
      proposal.slots.some((slot) => slot.role === "trainer" && slot.coachId),
  );
  if (mentor) earned.push({ key: "mentor_match", ...ACHIEVEMENT_COPY.mentor_match, earnedAt: at });

  if (resolvedEventIds.length > 0) {
    earned.push({ key: "problem_solver", ...ACHIEVEMENT_COPY.problem_solver, earnedAt: at });
  }

  const allApproved = proposals.length > 0 && proposals.every((proposal) => approvalOf(decisions, proposal.eventId) === "approved");
  if (allApproved) earned.push({ key: "master_strategist", ...ACHIEVEMENT_COPY.master_strategist, earnedAt: at });

  return earned;
}

export interface CampaignSummary {
  eventsStaffed: number;
  eventsTotal: number;
  trainingOpportunities: number;
  conflictsResolved: number;
  xp: number;
  /** Rough saving, labelled as an estimate wherever it is shown. */
  estimatedMinutesSaved: number;
}

export function summaryFor({
  proposals,
  decisions,
  awards,
  resolvedEventIds = [],
}: {
  proposals: EventProposal[];
  decisions: Decisions;
  awards: Award[];
  resolvedEventIds?: string[];
}): CampaignSummary {
  const approved = proposals.filter((proposal) => approvalOf(decisions, proposal.eventId) === "approved");
  const eventsStaffed = approved.filter(
    (proposal) => proposal.slots.length > 0 && proposal.slots.every((slot, index) => isSlotValid(proposal, index)),
  ).length;
  const trainingOpportunities = approved.filter(
    (proposal) =>
      proposal.slots.some((slot) => slot.role === "trainee" && slot.coachId) &&
      proposal.slots.some((slot) => slot.role === "trainer" && slot.coachId),
  ).length;

  return {
    eventsStaffed,
    eventsTotal: proposals.length,
    trainingOpportunities,
    conflictsResolved: resolvedEventIds.length,
    xp: xpTotal(awards),
    // 12 minutes per event is an order-of-magnitude guess for manually staffing
    // one hackathon (pick a coaCh, check flights, write the note); it is labelled
    // as an estimate in the UI and must never be presented as a measurement.
    estimatedMinutesSaved: approved.length * 12,
  };
}

/** Missions whose exception is gone: they had open issues at generation and are now approved. */
export function resolvedEvents(
  proposals: EventProposal[],
  decisions: Decisions,
  openAtGeneration: Record<string, boolean>,
): string[] {
  return proposals
    .filter(
      (proposal) =>
        openAtGeneration[proposal.eventId] === true &&
        approvalOf(decisions, proposal.eventId) === "approved" &&
        proposal.slots.every((slot, index) => isSlotValid(proposal, index)),
    )
    .map((proposal) => proposal.eventId);
}
