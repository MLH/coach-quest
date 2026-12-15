/**
 * Board decisions: what an admin does to the engine's proposal.
 *
 * The engine only proposes. Everything here takes its output, applies a human
 * decision on top, records it, and never silently rewrites the proposal it was
 * given: the audit entry carries the before and after, and the written reason is
 * optional because the brief makes it so.
 *
 * A person who is not in the engine's ranked alternatives is still scored here —
 * with the same `scorePair` and `checkEligibility` the engine uses — so an
 * override that breaks a hard rule says which rule, instead of looking harmless.
 */
import {
  buildContext,
  checkEligibility,
  eventInfo,
  scorePair,
} from "@coach-quest/matching/dist/index.js";
import { auditEntry, decisionFor, withAudit } from "./store.mjs";
import { buildCoaches } from "./coaches.mjs";
import { firstMondayOf, monthBefore } from "./run.mjs";

/**
 * Flags that mean an event still needs a person's attention, so a bulk approval
 * must skip it. Everything not listed here is a warning the admin may accept:
 * a missing "home by", a late return, back-to-back weekends, a capped coaCh
 * offered as an alternative, or Gemini being unavailable.
 */
export const BLOCKING_FLAGS = new Set([
  "unstaffed",
  "understaffed",
  "tie_needs_admin",
  "training_conflict",
  "staff_count_mismatch",
]);

/** Why an event cannot be approved in bulk, or an empty list. */
export function openIssues(proposal) {
  const issues = [];
  const empty = (proposal?.slots ?? []).filter((slot) => !slot.coachId).length;
  if (empty) issues.push(`${empty} of ${proposal.slots.length} spot(s) unfilled`);
  for (const flag of proposal?.flags ?? []) {
    if (BLOCKING_FLAGS.has(flag.code)) issues.push(flag.message);
  }
  return [...new Set(issues)];
}

/** The Friday of an event's weekend, which is how commitments are keyed. */
export function fridayOf(event) {
  const date = new Date(`${event.startDate}T00:00:00Z`);
  if (date.getUTCDay() === 6) date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

/**
 * Everything needed to score anybody on the board: the same context, events and
 * coaches the run used.
 */
export function boardContext({ board, staff, assignments, inputs }) {
  const { coaches } = buildCoaches({ staff, assignments, inputs });
  const events = board.events ?? [];
  const ctx = buildContext({
    targetMonth: board.month,
    runDate: board.runDate ?? firstMondayOf(monthBefore(board.month)),
    events,
    coaches,
  });
  const infoById = new Map(events.map((event) => [event.id, eventInfo(event)]));
  return { ctx, coaches, infoById, byId: new Map(coaches.map((coach) => [coach.profile.id, coach])) };
}

export function peopleOf(coaches) {
  return new Map(
    coaches.map((coach) => [
      coach.profile.id,
      coach.profile.zoho.preferredName || coach.profile.zoho.displayName || coach.profile.id,
    ]),
  );
}

/**
 * What the engine's solver would have enforced but `checkEligibility` cannot
 * see, because it is a whole-board constraint rather than a per-person rule: a
 * second event on the same weekend, or a third event in the month. An admin may
 * still do it — but they are told what they are doing.
 */
export function boardConflicts({ board, eventId, coachId, cap }) {
  const notes = [];
  const target = (board.events ?? []).find((event) => event.id === eventId);
  const friday = target ? fridayOf(target) : null;
  let monthCount = 0;
  for (const proposal of board.proposals ?? []) {
    const assigned = (proposal.slots ?? []).some((slot) => slot.coachId === coachId);
    if (!assigned) continue;
    if (proposal.eventId !== eventId) {
      monthCount += 1;
      const other = (board.events ?? []).find((event) => event.id === proposal.eventId);
      if (friday && other && fridayOf(other) === friday) {
        notes.push(`already staffing ${other.name} that same weekend`);
      }
    }
  }
  if (cap && monthCount + 1 > cap) notes.push(`that makes ${monthCount + 1} events this month, over the cap of ${cap}`);
  return notes;
}

/** The score and eligibility the engine would have given this person. */
export function scoreCandidate({ ctx, info, coachId }) {
  const person = ctx.byId.get(coachId);
  if (!person) return { coachId, eligible: false, failed: [{ rule: "-", reason: "unknown coaCh" }], scores: null, explanation: "" };
  const verdict = checkEligibility(person, info, { role: "staff" }, ctx);
  const score = scorePair(person, info, { role: "staff" }, ctx);
  return {
    coachId,
    eligible: verdict.eligible,
    failed: verdict.failed,
    scores: score.scores,
    explanation: `${person.name}: ${score.reasons.join("; ") || "meets all requirements"}.`,
  };
}

/**
 * Who else could take this spot, beyond the engine's top three: everyone the
 * engine would allow, with the two things an admin actually weighs — already
 * staffing that weekend, and already at the monthly cap.
 */
export function eligiblePeople({ ctx, info, board, exclude = [], cap = ctx.config.coachMonthlySoftCap }) {
  const busyWeekend = new Map();
  const monthCount = new Map();
  for (const proposal of board.proposals ?? []) {
    // The slot being filled is not a competing commitment for whoever takes it.
    if (proposal.eventId === info.event.id) continue;
    const event = ctx.input.events.find((item) => item.id === proposal.eventId);
    if (!event) continue;
    const friday = fridayOf(event);
    for (const slot of proposal.slots) {
      if (!slot.coachId) continue;
      monthCount.set(slot.coachId, (monthCount.get(slot.coachId) ?? 0) + 1);
      const weekends = busyWeekend.get(slot.coachId) ?? new Set();
      weekends.add(friday);
      busyWeekend.set(slot.coachId, weekends);
    }
  }
  const friday = fridayOf(info.event);
  return ctx.people
    .filter((person) => !exclude.includes(person.id))
    .filter((person) => checkEligibility(person, info, { role: "staff" }, ctx).eligible)
    .map((person) => {
      const count = monthCount.get(person.id) ?? 0;
      const busy = busyWeekend.get(person.id)?.has(friday) ?? false;
      const capped = person.staffType !== "event_staff" && count >= cap;
      const score = scorePair(person, info, { role: "staff" }, ctx);
      const notes = [
        busy ? "already staffing another event that weekend" : "",
        capped ? `already at ${cap} events this month` : "",
      ].filter(Boolean);
      return {
        coachId: person.id,
        name: person.name,
        total: score.scores.total,
        busy,
        atCap: capped,
        note: notes.join("; "),
      };
    })
    .sort((a, b) => Number(a.busy) - Number(b.busy) || Number(a.atCap) - Number(b.atCap) || b.total - a.total);
}

/** Lead rules (RULES.md 5.10): most completed events wins, ties broken by XP. */
function reassignLead(ctx, slots) {
  const filled = slots.filter((slot) => slot.coachId);
  for (const slot of slots) slot.lead = false;
  if (filled.length < 2) return;
  const best = filled
    .map((slot) => ctx.byId.get(slot.coachId))
    .filter(Boolean)
    .sort((a, b) => b.eventsCompleted - a.eventsCompleted || b.experience - a.experience)[0];
  const match = filled.find((slot) => slot.coachId === best.id);
  if (match) match.lead = true;
}

/**
 * Put a chosen person in a slot, over a hard rule if that is what it takes, and
 * record it. `reason` is optional.
 */
export function overrideSlot({ board, ctx, actor, eventId, slotIndex, coachId, reason = "" }) {
  const index = (board.proposals ?? []).findIndex((proposal) => proposal.eventId === eventId);
  if (index < 0) throw Object.assign(new Error("unknown_event"), { status: 404 });
  const proposal = board.proposals[index];
  if (slotIndex < 0 || slotIndex >= proposal.slots.length) {
    throw Object.assign(new Error("unknown_slot"), { status: 400 });
  }

  const info = eventInfo(board.events.find((event) => event.id === eventId));
  const before = proposal.slots[slotIndex].coachId;
  const scored = coachId ? scoreCandidate({ ctx, info, coachId }) : null;
  const slots = proposal.slots.map((slot, at) =>
    at === slotIndex
      ? {
          ...slot,
          coachId: coachId ?? null,
          ...(scored
            ? { score: { coachId, scores: scored.scores, explanation: scored.explanation } }
            : { score: undefined }),
        }
      : { ...slot },
  );
  for (const slot of slots) if (!slot.coachId) delete slot.score;
  reassignLead(ctx, slots);

  const broke = scored && !scored.eligible ? scored.failed.map((failed) => failed.reason) : [];
  const conflicts = coachId ? boardConflicts({ board, eventId, coachId, cap: ctx.config.coachMonthlySoftCap }) : [];
  const warnings = [...broke, ...conflicts];
  const flags = [
    ...proposal.flags.filter((flag) => flag.code !== "admin_override"),
    ...(warnings.length
      ? [{ code: "admin_override", eventId, coachId: coachId ?? undefined, message: `Admin override: ${warnings.join("; ")}.` }]
      : []),
  ];
  const nextProposal = { ...proposal, slots, flags };
  const boardNext = withAudit(
    { ...board, proposals: board.proposals.map((item, at) => (at === index ? nextProposal : item)) },
    auditEntry({
      actor,
      action: coachId ? "override" : "clear_slot",
      eventId,
      detail: `${coachId ? `Slot ${slotIndex + 1} set to a coaCh` : `Slot ${slotIndex + 1} cleared`}${warnings.length ? `, overruling: ${warnings.join("; ")}` : ""}.`,
      reason,
      before,
      after: coachId ?? null,
    }),
  );
  return { board: boardNext, proposal: nextProposal, broke };
}

/** Take one of the two options the engine offered for a same-priority conflict. */
export function pickTie({ board, actor, tieIndex, option, reason = "" }) {
  const tie = (board.ties ?? [])[tieIndex];
  if (!tie) throw Object.assign(new Error("unknown_tie"), { status: 404 });
  if (option !== 0 && option !== 1) throw Object.assign(new Error("option_must_be_0_or_1"), { status: 400 });
  const chosen = tie.options[option];
  const chosenIds = new Set(chosen.map((proposal) => proposal.eventId));

  const proposals = (board.proposals ?? []).map((proposal) => {
    const replacement = chosen.find((item) => item.eventId === proposal.eventId);
    if (!replacement) return proposal;
    return {
      ...replacement,
      flags: [...replacement.flags.filter((flag) => flag.code !== "tie_needs_admin")],
    };
  });

  const boardNext = withAudit(
    {
      ...board,
      proposals,
      ties: (board.ties ?? []).filter((_, at) => at !== tieIndex),
    },
    auditEntry({
      actor,
      action: "pick_tie",
      detail: `Chose option ${option + 1} for ${tie.eventIds.join(" and ")}: ${tie.explanation}`,
      reason,
      after: [...chosenIds].join(","),
    }),
  );
  return { board: boardNext };
}

/**
 * Approve every event that has nothing left to settle, and report exactly what
 * it skipped and why. An approval is per event, even when one click made them.
 */
export function approveAllClean({ board, actor, reason = "" }) {
  const approved = [];
  const skipped = [];
  const decisions = { ...(board.decisions ?? {}) };
  const now = new Date().toISOString();
  for (const proposal of board.proposals ?? []) {
    const issues = openIssues(proposal);
    if (issues.length) {
      skipped.push({ eventId: proposal.eventId, issues });
      continue;
    }
    if (decisionFor(board, proposal.eventId).status === "approved") {
      skipped.push({ eventId: proposal.eventId, issues: ["already approved"] });
      continue;
    }
    decisions[proposal.eventId] = { status: "approved", approvedBy: actor, approvedAt: now };
    approved.push(proposal.eventId);
  }

  const boardNext = withAudit(
    { ...board, decisions },
    auditEntry({
      actor,
      action: "approve_all_clean",
      detail: `Approved ${approved.length} event(s) with no open issues; skipped ${skipped.length}.`,
      reason,
      after: approved.join(","),
    }),
  );
  return { board: boardNext, approved, skipped };
}

/**
 * What one coaCh reads the day their assignment lands: the event, their partner,
 * who leads, and the next steps that apply to them — nothing about travel
 * approval or booking, which happens on other platforms.
 */
export function assignmentNotice({ board, coachId }) {
  const notices = [];
  for (const proposal of board.proposals ?? []) {
    const event = (board.events ?? []).find((item) => item.id === proposal.eventId);
    if (!event) continue;
    const slot = (proposal.slots ?? []).find((item) => item.coachId === coachId);
    if (!slot) continue;

    const partner = (proposal.slots ?? []).find((item) => item.coachId && item.coachId !== coachId);
    const leadId = (proposal.slots ?? []).find((item) => item.lead)?.coachId ?? null;
    const names = peopleOfFromBoard(board);
    const status = decisionFor(board, proposal.eventId).status;

    const nextSteps = [];
    if (partner) {
      nextSteps.push(
        `Confirm staffing and the same hotel with ${names.get(partner.coachId) ?? "your partner"} before booking anything.`,
      );
      if (leadId === coachId) nextSteps.push("You are the lead for this event.");
    }
    if (slot.role === "trainee" && event.trainingType === "debut") {
      nextSteps.push("Finish workshop training before your Debut.");
    }
    if ((proposal.flags ?? []).some((flag) => flag.coachId === coachId && flag.code === "deadline_missing_assumed_flexible")) {
      nextSteps.push("Tell us when you need to be home that weekend — we assumed you are flexible.");
    }
    if ((proposal.flags ?? []).some((flag) => flag.coachId === coachId && flag.code === "workshop_training_pending")) {
      nextSteps.push("Workshop training is still outstanding for you; sort it before the event.");
    }
    nextSteps.push("Travel is approved and booked through Ops, not here.");

    notices.push({
      eventId: proposal.eventId,
      coachId,
      status,
      event: {
        name: event.name,
        city: event.city,
        country: event.country,
        startDate: event.startDate,
        endDate: event.endDate,
        timezone: event.timezone,
      },
      role: slot.role,
      lead: slot.lead === true,
      partnerId: partner?.coachId ?? null,
      partnerName: partner ? (names.get(partner.coachId) ?? null) : null,
      confirmationNote: proposal.confirmationNote ?? null,
      nextSteps,
    });
  }
  return notices;
}

function peopleOfFromBoard(board) {
  return new Map(Object.entries(board.coachNames ?? {}));
}
