import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { defaultRuleConfig, runAllocation } from "@coach-quest/matching";
import type { AllocationCoach, AllocationRunResult, EventProposal, SlotProposal } from "@coach-quest/shared";
import { RailNav, type CoachView } from "../coach-profile/components/RailNav";
import {
  achievementsFor,
  awardsFor,
  levelFor,
  milestonesBetween,
  progressFor,
  resolvedEvents,
  summaryFor,
  xpTotal,
  type Decisions,
} from "./campaign";
import { Celebration } from "./components/Celebration";
import { ProgressRing, XpBar } from "./components/ProgressRing";
import { prefersReducedMotion, sounds } from "./sound";
import { CSV_TEMPLATE, parseEventsCsv, type CsvRowError } from "./csv";
import { DEMO_MONTH, coachesForMonth, demoCoaches, demoEvents, eventsForMonth } from "./syntheticMonth";

const BLOCKING_FLAGS = new Set(["unstaffed", "understaffed", "tie_needs_admin", "training_conflict", "staff_count_mismatch"]);
const RUN_DATE = "2026-12-07";

function openIssues(proposal: EventProposal): string[] {
  const empty = proposal.slots.filter((slot) => !slot.coachId).length;
  const issues = empty ? [`${empty} of ${proposal.slots.length} spots still open.`] : [];
  for (const flag of proposal.flags) {
    if (BLOCKING_FLAGS.has(flag.code)) issues.push(friendlyFlag(flag.code, flag.message));
  }
  return [...new Set(issues)];
}

/** Events are grouped the way an admin works: problems first, then the easy yes, then done. */
const EVENT_GROUPS: { key: string; title: string; hint: string; match: (proposal: EventProposal, approved: boolean) => boolean }[] = [
  {
    key: "ready",
    title: "READY TO APPROVE",
    hint: "Fully staffed and nothing open — these are the quick yeses.",
    match: (proposal, approved) => openIssues(proposal).length === 0 && !approved,
  },
  {
    key: "attention",
    title: "NEEDS YOU",
    hint: "An exception is open on these: nobody eligible, a missing coaCh, or a clash to settle.",
    match: (proposal) => openIssues(proposal).length > 0,
  },
  {
    key: "cleared",
    title: "CLEARED",
    hint: "Approved and staffed. Reopen one if something changes.",
    match: (proposal, approved) => openIssues(proposal).length === 0 && approved,
  },
];

const coachName = (id: string | null, coaches: AllocationCoach[] = demoCoaches): string =>
  (id && coaches.find((coach) => coach.profile.id === id)?.profile.zoho.preferredName) || id || "";

/** Applies an admin's swap from the engine's ranked alternatives to a slot. */
function withAdjustments(proposals: EventProposal[], adjustments: Record<string, string>): EventProposal[] {
  return proposals.map((proposal) => ({
    ...proposal,
    slots: proposal.slots.map((slot, index) => {
      const chosen = adjustments[`${proposal.eventId}:${index}`];
      if (!chosen || chosen === slot.coachId) return slot;
      const alternative = slot.alternatives.find((candidate) => candidate.coachId === chosen);
      if (!alternative) return slot;
      const alternatives = [
        ...(slot.score ? [slot.score] : []),
        ...slot.alternatives.filter((candidate) => candidate.coachId !== chosen),
      ];
      return {
        ...slot,
        coachId: chosen,
        score: alternative,
        alternatives,
      };
    }),
  }));
}

/** The next six months, so the picker always has something ahead of it. */
function monthChoices(from: string): { value: string; label: string }[] {
  const [year, index] = from.split("-").map(Number);
  return Array.from({ length: 6 }, (_, offset) => {
    const date = new Date(Date.UTC(year, index - 1 + offset, 1));
    return {
      value: date.toISOString().slice(0, 7),
      label: date.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }),
    };
  });
}

function nextMonthOf(month: string): string {
  const [year, index] = month.split("-").map(Number);
  return new Date(Date.UTC(year, index, 1)).toISOString().slice(0, 7);
}

export function EventAllocationPage({ view, onView }: { view: CoachView; onView: (view: CoachView) => void }) {
  const [month, setMonth] = useState(DEMO_MONTH);
  const [events, setEvents] = useState(demoEvents);
  const [importOpen, setImportOpen] = useState(false);
  const [importMonth, setImportMonth] = useState(DEMO_MONTH);
  const [csvErrors, setCsvErrors] = useState<CsvRowError[]>([]);
  const [result, setResult] = useState<AllocationRunResult | null>(null);
  const [decisions, setDecisions] = useState<Decisions>({});
  const [adjustments, setAdjustments] = useState<Record<string, string>>({});
  const [openAtGeneration, setOpenAtGeneration] = useState<Record<string, boolean>>({});
  const [running, setRunning] = useState(false);
  const [gained, setGained] = useState<number | null>(null);
  const [banner, setBanner] = useState<{ kind: "milestone" | "note"; text: string } | null>(null);
  const [celebrating, setCelebrating] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const previousXp = useRef(0);
  const previousPercent = useRef(0);

  const proposals = useMemo(() => (result ? withAdjustments(result.proposals, adjustments) : []), [result, adjustments]);
  const awards = useMemo(() => awardsFor(proposals, events, decisions), [proposals, events, decisions]);
  const xp = xpTotal(awards);
  const level = levelFor(xp);
  const progress = progressFor(proposals, decisions);
  const resolved = useMemo(
    () => resolvedEvents(proposals, decisions, openAtGeneration),
    [proposals, decisions, openAtGeneration],
  );
  const achievements = useMemo(
    () => achievementsFor({ proposals, decisions, resolvedEventIds: resolved }),
    [proposals, decisions, resolved],
  );
  const byId = useMemo(() => new Map(events.map((event) => [event.id, event])), [events]);
  const summary = useMemo(
    () => summaryFor({ proposals, decisions, awards, resolvedEventIds: resolved }),
    [proposals, decisions, awards, resolved],
  );

  useEffect(() => {
    if (xp > previousXp.current) {
      setGained(xp - previousXp.current);
      const timer = window.setTimeout(() => setGained(null), 1600);
      previousXp.current = xp;
      return () => window.clearTimeout(timer);
    }
    previousXp.current = xp;
    return undefined;
  }, [xp]);

  useEffect(() => {
    if (!result) return;
    const crossed = milestonesBetween(previousPercent.current, progress.percent);
    previousPercent.current = progress.percent;
    if (!crossed.length) return;
    const milestone = crossed[crossed.length - 1];
    setBanner({ kind: "milestone", text: `${milestone}% of the month staffed${milestone === 100 ? " — campaign cleared!" : "!"}` });
    if (soundOn) sounds.milestone();
    const timer = window.setTimeout(() => setBanner(null), 3200);
    return () => window.clearTimeout(timer);
  }, [progress.percent, result, soundOn]);

  const generate = useCallback(async () => {
    setRunning(true);
    setBanner(null);
    setDecisions({});
    setAdjustments({});
    setCelebrating(false);
    previousXp.current = 0;
    previousPercent.current = 0;
    try {
      const run = await runAllocation({ targetMonth: month, runDate: RUN_DATE, coaches: coachesForMonth(month), events }, {});
      const open: Record<string, boolean> = {};
      for (const proposal of run.proposals) open[proposal.eventId] = openIssues(proposal).length > 0;
      setOpenAtGeneration(open);
      setResult(run);
      setBanner({ kind: "note", text: `${run.proposals.length} events proposed · ${Object.values(open).filter(Boolean).length} need a human` });
    } finally {
      setRunning(false);
    }
  }, [month, events]);

  const approve = useCallback(
    (eventId: string) => {
      setDecisions((current) => {
        const next = { ...current, [eventId]: { status: "approved" as const, at: new Date().toISOString() } };
        const nextProgress = progressFor(proposals, next);
        if (nextProgress.approved === nextProgress.total && nextProgress.total > 0) {
          setCelebrating(true);
          if (soundOn) sounds.cleared();
        }
        return next;
      });
      if (soundOn) sounds.approve();
    },
    [proposals, soundOn],
  );

  const reopen = useCallback((eventId: string) => {
    setDecisions((current) => {
      const next = { ...current };
      delete next[eventId];
      return next;
    });
  }, []);

  const approveAllClean = useCallback(() => {
    setDecisions((current) => {
      const next = { ...current };
      for (const proposal of proposals) {
        if (openIssues(proposal).length === 0) next[proposal.eventId] = { status: "approved", at: new Date().toISOString() };
      }
      const nextProgress = progressFor(proposals, next);
      if (nextProgress.approved === nextProgress.total && nextProgress.total > 0) {
        setCelebrating(true);
        if (soundOn) sounds.cleared();
      }
      return next;
    });
    if (soundOn) sounds.approve();
  }, [proposals, soundOn]);

  const addMonth = useCallback(
    (target: string) => {
      const incoming = eventsForMonth(target);
      setEvents((current) => [...current.filter((event) => !event.id.startsWith(target)), ...incoming]);
      setMonth(target);
      setImportMonth(target);
      setResult(null);
      setDecisions({});
      setAdjustments({});
      setImportOpen(false);
      setCsvErrors([]);
      setBanner({ kind: "note", text: `Loaded ${incoming.length} events for ${target}. Press Generate to allocate.` });
    },
    [],
  );

  const uploadCsv = useCallback(async (file: File) => {
    const text = await file.text();
    const imported = parseEventsCsv(text, month);
    setCsvErrors(imported.errors);
    if (imported.events.length) {
      setEvents((current) => [...current, ...imported.events]);
      setResult(null);
      setDecisions({});
      setBanner({ kind: "note", text: `Added ${imported.events.length} event(s) from ${file.name}. Press Generate to allocate.` });
      if (imported.errors.length === 0) setImportOpen(false);
    }
  }, [month]);

  const downloadTemplate = useCallback(() => {
    const url = URL.createObjectURL(new Blob([CSV_TEMPLATE], { type: "text/csv" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "coach-quest-events-template.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }, []);

  const cleanCount = proposals.filter(
    (proposal) => openIssues(proposal).length === 0 && decisions[proposal.eventId]?.status !== "approved",
  ).length;
  const reduced = prefersReducedMotion();

  return (
    <div className="screen">
      <aside className="rail">
        <div>
          <p className="rail__title">EVENT ALLOCATION</p>
          <p className="rail__meta">Coach Quest · admin</p>
        </div>
        <RailNav view={view} onChange={onView} showAllocation />
        <p className="card__note">
          Synthetic month: no live Zoho data, and the allocation engine runs in the browser. Gemini is server-side, so
          this run is deterministic.
        </p>
        <button
          type="button"
          className={`chip chip--button${soundOn ? " chip--on" : ""}`}
          aria-pressed={soundOn}
          onClick={() => setSoundOn((on) => !on)}
        >
          {soundOn ? "SOUND ON" : "SOUND OFF"}
        </button>
        {reduced ? <p className="card__note">Reduced motion is on, so the bursts and confetti are off.</p> : null}
      </aside>

      <main className="main">
        <section className="card allocation-head" aria-label="Campaign">
          <div className="allocation-head__top">
            <div>
              <p className="card__label">CAMPAIGN</p>
              <h1 className="card__title">{new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).toUpperCase()}</h1>
              <p className="card__hint">
                {result
                  ? `${progress.approved} of ${progress.total} events approved · ${progress.staffed} fully staffed`
                  : "Run the engine to propose who staffs each event this month."}
              </p>
            </div>
            <div className="allocation-head__actions">
              <button type="button" className="btn btn--primary" onClick={() => void generate()} disabled={running}>
                {running ? "SCANNING…" : result ? "REGENERATE EVENTS" : "GENERATE EVENT ASSIGNMENTS"}
              </button>
              {result ? (
                <button type="button" className="btn btn--neutral" onClick={approveAllClean} disabled={cleanCount === 0}>
                  APPROVE {cleanCount} CLEAN
                </button>
              ) : null}
              <button type="button" className="btn btn--neutral" onClick={() => setImportOpen((open) => !open)}>
                + ADD EVENTS
              </button>
            </div>
          </div>

          {importOpen ? (
            <div className="import">
              <div className="import__row">
                <label className="import__field">
                  <span>Bring in a month&rsquo;s events</span>
                  <select
                    className="field"
                    value={importMonth}
                    onChange={(change) => setImportMonth(change.target.value)}
                  >
                    {monthChoices(month).map((choice) => (
                      <option key={choice.value} value={choice.value}>
                        {choice.label}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="button" className="btn btn--sm btn--secondary" onClick={() => addMonth(importMonth)}>
                  ADD THESE EVENTS
                </button>
                <button type="button" className="btn btn--sm btn--neutral" onClick={() => addMonth(nextMonthOf(month))}>
                  ADD NEXT MONTH&rsquo;S EVENTS
                </button>
              </div>
              <div className="import__row">
                <label className="import__field">
                  <span>Or upload a CSV of test events</span>
                  <input
                    className="field"
                    type="file"
                    accept=".csv,text/csv"
                    onChange={(change) => {
                      const file = change.target.files?.[0];
                      if (file) void uploadCsv(file);
                    }}
                  />
                </label>
                <button type="button" className="btn btn--sm btn--neutral" onClick={downloadTemplate}>
                  DOWNLOAD TEMPLATE
                </button>
              </div>
              <p className="card__hint">
                Columns: name, city, country, airport, start_date, end_date, attendees, league_priority, timezone,
                training_type. Only name and the two dates are required.
              </p>
              {csvErrors.length ? (
                <ul className="flags">
                  {csvErrors.map((problem) => (
                    <li key={`${problem.line}-${problem.message}`} className="flag flag--blocking">
                      Line {problem.line}: {problem.message}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          {result ? (
            <div className="allocation-head__meters">
              <ProgressRing percent={progress.percent} label="staffed" caption={`${progress.approved}/${progress.total} events`} />
              <XpBar {...level} xp={xp} gained={gained} />
            </div>
          ) : null}

          {banner ? (
            <p className={banner.kind === "milestone" ? "allocation-banner allocation-banner--milestone" : "note"} role="status">
              {banner.text}
            </p>
          ) : null}
        </section>

        {!result ? (
          <section className="card">
            <p className="card__label">HOW THIS WORKS</p>
            <ul className="checklist">
              <li className="checklist__item">Generate runs the real allocation engine over a synthetic month.</li>
              <li className="checklist__item">Every event comes with its reasoning, its alternatives and any exception.</li>
              <li className="checklist__item">Approving a valid assignment earns XP; reopening it takes that XP back.</li>
            </ul>
          </section>
        ) : (
          <>
            {result.ties.length ? (
              <section className="card" aria-label="Ties">
                <p className="card__label">ONE COACH, TWO EVENTS</p>
                {result.ties.map((tie) => {
                  const names = tie.eventIds.map((eventId) => byId.get(eventId)?.name ?? eventId);
                  const coach = /both need ([^;.,]+)/.exec(tie.explanation)?.[1] ?? /over ([^;.,]+)/.exec(tie.explanation)?.[1];
                  return (
                    <div key={tie.eventIds.join("-")} className="tie">
                      <p className="tie__why">
                        {names[0]} and {names[1]} are the same priority on the same weekend, and {coach ?? "the same coaCh"} is
                        the only coaCh who can take either.
                      </p>
                      <p className="card__note">
                        Pick which one keeps {coach ?? "her"} — the other goes back to needing someone. Approving the event
                        you choose records the decision either way.
                      </p>
                    </div>
                  );
                })}
              </section>
            ) : null}

            {EVENT_GROUPS.map((group) => {
              const events = proposals
                .map((proposal) => ({ proposal, event: byId.get(proposal.eventId)! }))
                .filter(({ proposal }) => group.match(proposal, decisions[proposal.eventId]?.status === "approved"))
                .sort((a, b) => (a.event.leaguePriority ?? 9) - (b.event.leaguePriority ?? 9));
              if (!events.length) return null;
              return (
                <section key={group.key} className="allocation-group" aria-label={group.title}>
                  <header className="allocation-group__head">
                    <h2 className="allocation-group__title">{group.title}</h2>
                    <span className="allocation-group__count">{events.length}</span>
                    <p className="allocation-group__hint">{group.hint}</p>
                  </header>
                  <div className="allocations">
                    {events.map(({ proposal, event }) => (
                      <EventCard
                        key={proposal.eventId}
                        proposal={proposal}
                        event={event}
                        coaches={coachesForMonth(month)}
                        approved={decisions[proposal.eventId]?.status === "approved"}
                        onApprove={() => approve(proposal.eventId)}
                        onReopen={() => reopen(proposal.eventId)}
                        onAdjust={(slotIndex, coachId) =>
                          setAdjustments((current) => ({ ...current, [`${proposal.eventId}:${slotIndex}`]: coachId }))
                        }
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </>
        )}
      </main>

      {celebrating ? (
        <Celebration summary={summary} achievements={achievements} onClose={() => setCelebrating(false)} />
      ) : null}
    </div>
  );
}

const WEIGHTS = defaultRuleConfig.weights;

/**
 * The engine's flag copy is written for a log, not for a person: it says an event
 * "needs" a named coaCh, when what actually happened is that one coaCh was the
 * only person who could take either of two events. Say that instead.
 */
function friendlyFlag(code: string, message: string): string {
  const coach = /over ([^;.,]+)/.exec(message)?.[1] ?? /need ([^;.,]+)/.exec(message)?.[1];
  switch (code) {
    case "tie_needs_admin":
      return coach
        ? `Another event the same weekend wants ${coach} too. Pick which one keeps ${coach}; the other stays here until someone else is found.`
        : message;
    case "over_monthly_cap":
      return coach ? `${coach} is available but already has two events this month.` : message;
    case "unstaffed":
      return "Nobody eligible is free for this one.";
    case "understaffed":
      return message.replace(/^(\d+) of (\d+) spots unfilled\.$/, "$1 of $2 spots still open.");
    default:
      return message;
  }
}

/** "Priya: available Fri–Sun; local, no flight." → the reasons, without the name. */
function reasonsOf(explanation: string): string[] {
  const withoutName = explanation.replace(/^[^:]+:\s*/, "").replace(/\.$/, "");
  return withoutName
    .split("; ")
    .map((reason) => reason.trim())
    .filter(Boolean);
}

function ScoreBar({ label, weight, value }: { label: string; weight: number; value: number }) {
  return (
    <div className="score">
      <span className="score__label">
        {label} <span className="score__weight">{Math.round(weight * 100)}% of the score</span>
      </span>
      <span className="score__track">
        <span className="score__fill" style={{ width: `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%` }} />
      </span>
      <span className="score__value">{Math.round(value * 100)}</span>
    </div>
  );
}

function EventCard({
  proposal,
  event,
  coaches,
  approved,
  onApprove,
  onReopen,
  onAdjust,
}: {
  proposal: EventProposal;
  coaches: AllocationCoach[];
  event: { id: string; name: string; city: string; country: string; startDate: string; endDate: string; attendees: number; leaguePriority: number; trainingType?: string };
  approved: boolean;
  onApprove: () => void;
  onReopen: () => void;
  onAdjust: (slotIndex: number, coachId: string) => void;
}) {
  const issues = openIssues(proposal);
  // Approving an event with an exception keeps the exception visible: clearing
  // your list is not the same as staffing the event.
  const state = issues.length ? (approved ? "warn" : "exception") : approved ? "cleared" : "ready";
  const dates = `${new Date(`${event.startDate}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}–${new Date(`${event.endDate}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`;
  const blocked = issues[0] ?? null;

  return (
    <article className={`allocation allocation--${state}`}>
      <header className="allocation__head">
        <span className={`planet planet--${state}`} aria-hidden="true" />
        <div className="allocation__id">
          <h3 className="allocation__name">{event.name}</h3>
          <p className="allocation__meta">
            {dates} · {event.city}, {event.country} · {event.attendees} hackers · priority {event.leaguePriority}
            {event.trainingType ? ` · ${event.trainingType} training` : ""}
          </p>
        </div>
        <span className={`chip chip--badge allocation__state allocation__state--${state}`}>
          {state === "cleared"
            ? "CLEARED"
            : state === "exception"
              ? "NEEDS A COACH"
              : state === "warn"
                ? "APPROVED · STILL OPEN"
                : "READY"}
        </span>
      </header>

      {blocked ? (
        <p className={`allocation__blocker${issues.length > 1 ? " allocation__blocker--more" : ""}`}>
          {blocked}
          {issues.length > 1 ? ` (+${issues.length - 1} more below)` : ""}
        </p>
      ) : null}

      <ul className="allocation__slots">
        {proposal.slots.map((slot: SlotProposal, index: number) => {
          const reasons = slot.score ? reasonsOf(slot.score.explanation) : [];
          return (
            <li key={index} className="allocation__slot">
              <div className="allocation__slot-row">
                <span className={`allocation__role allocation__role--${slot.role}`}>{slot.role}</span>
                <span className="allocation__who">{slot.coachId ? coachName(slot.coachId, coaches) : "nobody yet"}</span>
                {slot.lead ? <span className="chip chip--lead">LEAD</span> : null}
                {slot.score ? (
                  <span className="allocation__score" title="How well this coaCh fits the event, out of 100">
                    {Math.round(slot.score.scores.total * 100)}
                    <span className="allocation__score-label">fit</span>
                  </span>
                ) : null}
              </div>

              {slot.score && reasons.length ? (
                <ul className="allocation__reasons">
                  {reasons.slice(0, 2).map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>

      <details className="alts allocation__detail">
        <summary>Why these coaChes</summary>
        <div className="allocation__detail-body">
          {proposal.slots.map((slot: SlotProposal, index: number) => (
            <div key={index} className="allocation__detail-slot">
              <p className="allocation__detail-head">
                <span className={`allocation__role allocation__role--${slot.role}`}>{slot.role}</span>
                <strong>{slot.coachId ? coachName(slot.coachId, coaches) : "nobody yet"}</strong>
                {slot.score ? <span className="allocation__score">{Math.round(slot.score.scores.total * 100)} fit</span> : null}
              </p>
              {slot.score ? (
                <>
                  <ul className="allocation__reasons">
                    {reasonsOf(slot.score.explanation).map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                  <div className="scores">
                    <ScoreBar label="Dates and availability" weight={WEIGHTS.allocation} value={slot.score.scores.allocation} />
                    <ScoreBar label="Travel" weight={WEIGHTS.travel} value={slot.score.scores.travel} />
                    <ScoreBar label="Fit and fairness" weight={WEIGHTS.eligibility} value={slot.score.scores.eligibility} />
                  </div>
                </>
              ) : null}
              {slot.alternatives.length ? (
                <label className="allocation__detail-swap">
                  <span>Choose someone else</span>
                  <select
                    className="field"
                    value={slot.coachId ?? ""}
                    onChange={(change) => onAdjust(index, change.target.value)}
                    aria-label={`CoaCh for the ${slot.role} spot at ${event.name}`}
                  >
                    {slot.coachId ? <option value={slot.coachId}>{coachName(slot.coachId, coaches)} (currently chosen)</option> : null}
                    {slot.alternatives.map((alternative) => (
                      <option key={alternative.coachId} value={alternative.coachId}>
                        {coachName(alternative.coachId, coaches)} — fit {Math.round(alternative.scores.total * 100)}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
            </div>
          ))}
          <p className="card__hint">
            The engine applies its hard rules first — availability for every event day, the training order, one event per
            weekend and the two-event monthly cap — then scores what is left on the three parts above. Gemini can nudge a
            score by at most 0.15 and writes the wording; it never overrules a rule.
          </p>
        </div>
      </details>

      {issues.length > 1 ? (
        <ul className="flags">
          {issues.slice(1).map((issue) => (
            <li key={issue} className="flag flag--blocking">
              {issue}
            </li>
          ))}
        </ul>
      ) : null}

      {proposal.flags.filter((flag) => !BLOCKING_FLAGS.has(flag.code)).length ? (
        <details className="alts">
          <summary>Worth knowing ({proposal.flags.filter((flag) => !BLOCKING_FLAGS.has(flag.code)).length})</summary>
          <ul className="flags">
            {proposal.flags
              .filter((flag) => !BLOCKING_FLAGS.has(flag.code))
              .map((flag) => (
                <li key={`${flag.code}-${flag.coachId ?? ""}`} className="flag">
                  {friendlyFlag(flag.code, flag.message)}
                </li>
              ))}
          </ul>
        </details>
      ) : null}

      {proposal.confirmationNote ? (
        <details className="alts">
          <summary>What both coaChes are told</summary>
          <p className="card__hint">{proposal.confirmationNote}</p>
        </details>
      ) : null}

      <footer className="allocation__foot">
        {approved ? (
          <button type="button" className="btn btn--sm btn--neutral" onClick={onReopen}>
            REOPEN
          </button>
        ) : (
          <button type="button" className="btn btn--sm btn--primary" onClick={onApprove}>
            APPROVE
          </button>
        )}
      </footer>
    </article>
  );
}
