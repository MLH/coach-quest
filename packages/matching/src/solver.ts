// Monthly solver (RULES.md §0, §2, §4, §5). Greedy in rule order:
//   A. admin-designated training events (training keeps its trainer, 5.5)
//   B. other events by league priority, 3-day before 2-day at equal priority (5.1, 1.3)
// then ties (5.3), training conflicts, flags, notes and training suggestions.
import type {
  AllocationFlag,
  AllocationRunResult,
  CandidateScore,
  EventProposal,
  SlotProposal,
  TieDecision,
  TrainingEventType,
  TrainingSuggestion,
} from "@coach-quest/shared";
import {
  buildContext,
  eventInfo,
  isConfident,
  type AllocationRunInput,
  type Context,
  type EventInfo,
  type Person,
} from "./context";
import { checkEligibility, type Assignment } from "./eligibility";
import type { LlmClient } from "./llm/client";
import { rerankEvent, type RerankCandidate } from "./llm/rerank";
import { confirmationNote } from "./notes";
import { scorePair, type PairScore } from "./scoring";
import { addDays } from "./time";
import type { TravelEstimator } from "./travel";

export interface AllocationDeps {
  /** Optional; without it the engine ranks deterministically and flags llm_unavailable. */
  llm?: LlmClient;
  /** Defaults to the mock estimator. */
  travel?: TravelEstimator;
}

interface Cand {
  person: Person;
  score: PairScore;
  total: number;
  llm?: { adjustment: number; explanation: string };
  consecutive: boolean;
}

const CONSECUTIVE_PENALTY = 0.1; // 4.2
const PAIR_MIX_BONUS = 0.1; // 5.6a: one confident + one newer
const ALTERNATIVES = 3;

export async function runAllocation(input: AllocationRunInput, deps: AllocationDeps = {}): Promise<AllocationRunResult> {
  const ctx = buildContext(input, deps.travel);
  const globalFlags: AllocationFlag[] = [];

  const infos = input.events
    .filter((e) => e.assignmentCategory === "member" && e.startDate.startsWith(input.targetMonth))
    .map(eventInfo);
  const standard = infos.filter((i) => i.friday && i.kind);

  // ---- Gemini soft re-rank of eligible staff candidates (6.3, 6.5) ----
  const llmAdj = new Map<string, { adjustment: number; explanation: string }>();
  const key = (eventId: string, personId: string) => `${eventId}:${personId}`;
  if (!deps.llm) {
    globalFlags.push({ code: "llm_unavailable", message: "Gemini not configured; deterministic ranking used." });
  } else {
    const llm = deps.llm;
    let failures = 0;
    const jobs = standard
      .filter((i) => !i.event.trainingType)
      .map((info) => async () => {
        const top: RerankCandidate[] = ctx.people
          .filter((p) => checkEligibility(p, info, { role: "staff" }, ctx).eligible)
          .map((p) => ({ person: p, score: scorePair(p, info, { role: "staff" }, ctx) }))
          .sort((a, b) => b.score.scores.total - a.score.scores.total)
          .slice(0, ctx.config.llmTopK);
        if (top.length < 2) return;
        try {
          const result = await rerankEvent(llm, info.event, top, ctx.config.llmMaxAdjustment);
          for (const [personId, value] of result.byCoach) llmAdj.set(key(info.event.id, personId), value);
        } catch {
          failures++;
        }
      });
    await runLimited(jobs, 4);
    if (failures)
      globalFlags.push({
        code: "llm_unavailable",
        message: `Gemini failed for ${failures} event(s); deterministic ranking used there.`,
      });
  }

  // ---- Booking state ----
  const booked = new Map<string, Map<string, string>>(); // person → friday → eventId
  const monthCount = new Map<string, number>();
  const isFree = (p: Person, friday: string) => !booked.get(p.id)?.has(friday);
  const underCap = (p: Person) => p.staffType === "event_staff" || (monthCount.get(p.id) ?? 0) < ctx.config.coachMonthlySoftCap;
  const isConsecutive = (p: Person, friday: string) =>
    !!booked.get(p.id)?.has(addDays(friday, 7)) || !!booked.get(p.id)?.has(addDays(friday, -7));
  const book = (p: Person, info: EventInfo) => {
    if (!booked.has(p.id)) booked.set(p.id, new Map());
    booked.get(p.id)!.set(info.friday!, info.event.id);
    monthCount.set(p.id, (monthCount.get(p.id) ?? 0) + 1);
  };
  for (const c of input.commitments ?? []) {
    if (!booked.has(c.coachId)) booked.set(c.coachId, new Map());
    booked.get(c.coachId)!.set(c.friday, c.eventId);
    monthCount.set(c.coachId, (monthCount.get(c.coachId) ?? 0) + 1);
  }
  const unbook = (p: Person, info: EventInfo) => {
    booked.get(p.id)?.delete(info.friday!);
    monthCount.set(p.id, (monthCount.get(p.id) ?? 1) - 1);
  };

  function candidates(info: EventInfo, a: Assignment, opts: { ignoreCap?: boolean; exclude?: Set<string> } = {}): Cand[] {
    const out: Cand[] = [];
    for (const p of ctx.people) {
      if (opts.exclude?.has(p.id)) continue;
      if (!isFree(p, info.friday!)) continue;
      if (!opts.ignoreCap && !underCap(p)) continue;
      if (!checkEligibility(p, info, a, ctx).eligible) continue;
      const score = scorePair(p, info, a, ctx);
      const llm = a.role === "staff" ? llmAdj.get(key(info.event.id, p.id)) : undefined;
      const consecutive = isConsecutive(p, info.friday!);
      const total = clamp(score.scores.total + (llm?.adjustment ?? 0) - (consecutive ? CONSECUTIVE_PENALTY : 0));
      out.push({ person: p, score, total, llm, consecutive });
    }
    return out.sort((x, y) => y.total - x.total || x.person.id.localeCompare(y.person.id));
  }

  const proposals = new Map<string, EventProposal>();
  const chosen = new Map<string, { person: Person; slot: SlotProposal }[]>(); // eventId → filled
  const trainersByFriday = new Map<string, Person[]>();
  const traineesAssigned = new Set<string>();

  const toCandidateScore = (c: Cand): CandidateScore => ({
    coachId: c.person.id,
    scores: { ...c.score.scores, total: c.total },
    ...(c.llm ? { llmAdjustment: c.llm.adjustment } : {}),
    explanation: c.llm?.explanation
      ? `${c.person.name}: ${c.llm.explanation}`
      : `${c.person.name}: ${c.score.reasons.join("; ") || "meets all requirements"}.`,
  });

  function fill(info: EventInfo, pool: Cand[], role: SlotProposal["role"], lead: boolean, flags: AllocationFlag[]): SlotProposal {
    const pick = pool[0];
    const alternatives = pool.slice(1, 1 + ALTERNATIVES).map(toCandidateScore);
    if (!pick) return { role, lead: false, coachId: null, alternatives };
    book(pick.person, info);
    const slot: SlotProposal = { role, lead, coachId: pick.person.id, score: toCandidateScore(pick), alternatives };
    personFlags(pick, info, flags);
    if (!chosen.has(info.event.id)) chosen.set(info.event.id, []);
    chosen.get(info.event.id)!.push({ person: pick.person, slot });
    return slot;
  }

  function personFlags(c: Cand, info: EventInfo, flags: AllocationFlag[]) {
    const base = { eventId: info.event.id, coachId: c.person.id };
    if (c.consecutive) flags.push({ ...base, code: "consecutive_weekend", message: `${c.person.name} is also staffing an adjacent weekend.` });
    if (c.score.facts.returnAfterDeadline)
      flags.push({ ...base, code: "return_after_deadline", message: `${c.person.name} likely gets home after their "home by" time.` });
    if (c.score.facts.homeByMissing)
      flags.push({ ...base, code: "deadline_missing_assumed_flexible", message: `${c.person.name} gave no "home by"; flexibility assumed.` });
  }

  // ---- Phase A: designated training events ----
  const byPriority = (a: EventInfo, b: EventInfo) =>
    a.event.leaguePriority - b.event.leaguePriority ||
    (a.kind === b.kind ? 0 : a.kind === "3-day" ? -1 : 1) ||
    a.event.startDate.localeCompare(b.event.startDate);

  for (const info of standard.filter((i) => i.event.trainingType).sort(byPriority)) {
    const training = info.event.trainingType as TrainingEventType;
    const flags: AllocationFlag[] = [];
    const slots: SlotProposal[] = [];
    const trainerSlot = fill(info, candidates(info, { role: "trainer", training }), "trainer", training !== "debut", flags);
    slots.push(trainerSlot);
    const trainer = trainerSlot.coachId ? ctx.byId.get(trainerSlot.coachId)! : null;
    if (trainer) trainersByFriday.set(info.friday!, [...(trainersByFriday.get(info.friday!) ?? []), trainer]);

    const traineeCount = training === "cohort" ? ctx.config.cohortMaxTrainees : 1;
    for (let i = 0; i < traineeCount; i++) {
      const pool = candidates(info, { role: "trainee", training });
      if (!pool.length && i > 0) break; // cohort: fill up to 3, keep at least one slot
      const slot = fill(info, pool, "trainee", training === "debut", flags);
      slots.push(slot);
      if (slot.coachId) {
        traineesAssigned.add(slot.coachId);
        const p = ctx.byId.get(slot.coachId)!;
        if (training === "debut" && p.workshopTrained !== true)
          flags.push({ code: "workshop_training_pending", eventId: info.event.id, coachId: p.id, message: `${p.name} must finish workshop training before their Debut.` });
      }
    }
    if (slots.length !== info.event.staffRequired)
      flags.push({
        code: "staff_count_mismatch",
        eventId: info.event.id,
        message: `Zoho lists ${info.event.staffRequired} staff, but this ${training} event has ${slots.length} roles; staffed the training roles.`,
      });
    proposals.set(info.event.id, { eventId: info.event.id, slots, flags });
  }

  // ---- Phase B: everything else, by priority ----
  for (const info of standard.filter((i) => !i.event.trainingType).sort(byPriority)) {
    const flags: AllocationFlag[] = [];
    const slots: SlotProposal[] = [];
    for (let i = 0; i < info.event.staffRequired; i++) {
      let pool = candidates(info, { role: "staff" });
      const first = chosen.get(info.event.id)?.[0]?.person;
      if (first) {
        const firstConfident = isConfident(first, ctx.config);
        pool = pool
          .map((c) => (isConfident(c.person, ctx.config) !== firstConfident ? { ...c, total: clamp(c.total + PAIR_MIX_BONUS) } : c))
          .sort((x, y) => y.total - x.total || x.person.id.localeCompare(y.person.id));
      }
      const slot = fill(info, pool, "staff", false, flags);
      if (!slot.coachId) {
        // Soft cap (4.3a): show capped people as alternatives, never auto-assign.
        const capped = candidates(info, { role: "staff" }, { ignoreCap: true }).filter((c) => !underCap(c.person));
        for (const c of capped.slice(0, ALTERNATIVES)) {
          slot.alternatives.push(toCandidateScore(c));
          flags.push({ code: "over_monthly_cap", eventId: info.event.id, coachId: c.person.id, message: `${c.person.name} is available but already at ${ctx.config.coachMonthlySoftCap} events this month.` });
        }
      }
      slots.push(slot);
    }
    setLead(slots);
    proposals.set(info.event.id, { eventId: info.event.id, slots, flags });
  }

  // ---- Non-standard dates: manual (0.1) ----
  for (const info of infos.filter((i) => !i.friday || !i.kind)) {
    proposals.set(info.event.id, {
      eventId: info.event.id,
      slots: Array.from({ length: info.event.staffRequired }, () => ({ role: "staff" as const, lead: false, coachId: null, alternatives: [] })),
      flags: [{ code: "unstaffed", eventId: info.event.id, message: "Dates aren't a Fri–Sun or Sat–Sun weekend; allocate manually." }],
    });
  }

  // ---- Post-pass: staffing gaps, training conflicts, ties, drivers, notes ----
  const ties: TieDecision[] = [];
  const infoById = new Map(infos.map((i) => [i.event.id, i]));
  for (const info of standard) {
    const proposal = proposals.get(info.event.id)!;
    const empty = proposal.slots.filter((s) => !s.coachId).length;
    if (empty && !info.event.trainingType) {
      proposal.flags.push(
        empty === proposal.slots.length
          ? { code: "unstaffed", eventId: info.event.id, message: "No eligible, available person found." }
          : { code: "understaffed", eventId: info.event.id, message: `${empty} of ${proposal.slots.length} spots unfilled.` },
      );
      // Training keeps its trainer (5.5): say so when it cost a P1/P2 event.
      if (info.event.leaguePriority <= 2) {
        for (const t of trainersByFriday.get(info.friday!) ?? []) {
          if (checkEligibility(t, info, { role: "staff" }, ctx).eligible)
            proposal.flags.push({ code: "training_conflict", eventId: info.event.id, coachId: t.id, message: `${t.name} could staff this but is leading a training event the same weekend.` });
        }
      }
      const tie = findTie(info);
      if (tie) ties.push(tie);
    }
    // Driving (3.1, 3.2): flag unless someone assigned has a license on record.
    const people = (chosen.get(info.event.id) ?? []).map((c) => c.person);
    if (info.event.drivingRequired && people.length && !people.some((p) => p.hasLicense === true))
      proposal.flags.push({ code: "no_driver", eventId: info.event.id, message: "Driving required: confirm who will drive (no license on record for anyone assigned)." });
    // Confirmation note (5.11)
    const note = confirmationNote(info.event, proposal.slots, ctx.byId);
    if (note) proposal.confirmationNote = note;
  }

  // Ties (5.3): same-priority event holds a person this one needs.
  function findTie(info: EventInfo): TieDecision | null {
    for (const p of ctx.people) {
      const otherId = booked.get(p.id)?.get(info.friday!);
      const other = otherId ? infoById.get(otherId) : undefined;
      if (!other || other.event.trainingType || other.event.leaguePriority !== info.event.leaguePriority) continue;
      if (!checkEligibility(p, info, { role: "staff" }, ctx).eligible) continue;
      const otherProposal = proposals.get(other.event.id)!;
      const proposal = proposals.get(info.event.id)!;
      // Option B: move p to this event, refill the other with its next best.
      unbook(p, other);
      const refill = candidates(other, { role: "staff" }, { exclude: new Set([p.id]) })[0];
      book(p, other);
      const pScore = scorePair(p, info, { role: "staff" }, ctx);
      const swapIn = (prop: EventProposal, removeId: string | null, add: SlotProposal | null): EventProposal => {
        const slots = prop.slots.map((s) => ({ ...s }));
        const idx = removeId ? slots.findIndex((s) => s.coachId === removeId) : slots.findIndex((s) => !s.coachId);
        if (idx >= 0) slots[idx] = add ?? { role: "staff", lead: false, coachId: null, alternatives: [] };
        setLead(slots);
        return { ...prop, slots, flags: [...prop.flags] };
      };
      const optionB = [
        swapIn(proposal, null, {
          role: "staff",
          lead: false,
          coachId: p.id,
          score: { coachId: p.id, scores: pScore.scores, explanation: `${p.name}: ${pScore.reasons.join("; ")}.` },
          alternatives: [],
        }),
        swapIn(otherProposal, p.id, refill ? { role: "staff", lead: false, coachId: refill.person.id, score: toCandidateScore(refill), alternatives: [] } : null),
      ];
      const tieFlag = (eventId: string): AllocationFlag => ({ code: "tie_needs_admin", eventId, message: `Same-priority conflict over ${p.name}; see the two options.` });
      proposal.flags.push(tieFlag(info.event.id));
      otherProposal.flags.push(tieFlag(other.event.id));
      return {
        eventIds: [other.event.id, info.event.id],
        options: [[otherProposal, proposal], optionB],
        explanation: `${other.event.name} and ${info.event.name} are both P${info.event.leaguePriority} and both need ${p.name}. Option 1 keeps ${p.name} at ${other.event.name}; option 2 moves them to ${info.event.name}${refill ? ` and sends ${refill.person.name} to ${other.event.name}` : `, leaving a gap at ${other.event.name}`}.`,
      };
    }
    return null;
  }

  // ---- Training suggestions (2.2, 2.9): admin decides ----
  const trainingSuggestions: TrainingSuggestion[] = [];
  const next: Record<string, TrainingEventType | undefined> = { none: "cohort", cohort: "paired", paired: "debut" };
  for (const p of ctx.people) {
    const stage = next[p.stage];
    if (!stage || !p.active || traineesAssigned.has(p.id) || !underCap(p)) continue;
    const options = standard
      .filter((i) => !i.event.trainingType && isFree(p, i.friday!))
      .filter((i) => checkEligibility(p, i, { role: "trainee", training: stage }, ctx).eligible)
      .map((i) => {
        const { idealMin, idealMax } = ctx.config.trainingEventSize;
        const ideal = i.event.attendees >= idealMin && i.event.attendees <= idealMax;
        const s = scorePair(p, i, { role: "trainee", training: stage }, ctx);
        return { info: i, rank: (ideal ? 1 : 0) + s.scores.travel - (isConsecutive(p, i.friday!) ? CONSECUTIVE_PENALTY : 0), ideal };
      })
      .sort((a, b) => b.rank - a.rank)
      .slice(0, 2);
    for (const o of options) {
      const trainer =
        stage === "cohort"
          ? undefined
          : candidates(o.info, { role: "trainer", training: stage })[0]?.person;
      if (stage !== "cohort" && !trainer) continue;
      trainingSuggestions.push({
        traineeId: p.id,
        stage,
        eventId: o.info.event.id,
        ...(trainer ? { trainerId: trainer.id } : {}),
        explanation: `${p.name} → ${stage} at ${o.info.event.name} (${o.info.event.attendees} attendees${o.ideal ? ", in the ideal 150–450 range" : ""})${trainer ? ` with ${trainer.name}` : ", led by Event Staff"}.`,
      });
    }
  }

  return {
    targetMonth: input.targetMonth,
    runDate: input.runDate,
    proposals: infos.map((i) => proposals.get(i.event.id)!),
    ties,
    trainingSuggestions,
    flags: globalFlags,
  };

  function setLead(slots: SlotProposal[]) {
    const filled = slots.filter((s) => s.coachId);
    for (const s of slots) s.lead = false;
    if (filled.length < 2) return;
    // 5.10: most completed events, ties by XP.
    const best = filled
      .map((s) => ctx.byId.get(s.coachId!)!)
      .sort((a, b) => b.eventsCompleted - a.eventsCompleted || b.experience - a.experience)[0];
    filled.find((s) => s.coachId === best.id)!.lead = true;
  }
}

function clamp(x: number): number {
  return Math.max(0, Math.min(1, x));
}

async function runLimited(jobs: (() => Promise<void>)[], limit: number): Promise<void> {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, jobs.length) }, async () => {
    while (next < jobs.length) await jobs[next++]();
  });
  await Promise.all(workers);
}
