import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { defaultRuleConfig, runAllocation } from "@coach-quest/matching";
import type { AllocationCoach, AllocationRunResult, EventProposal, SlotProposal, TieDecision } from "@coach-quest/shared";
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
import { MascotCompanion } from "./components/MascotCompanion";
import { missionGuidePrompt } from "./mascots";
import {
  AlertTriangleIcon,
  CalendarIcon,
  CheckCircleIcon,
  ChevronIcon,
  EditIcon,
  MapPinIcon,
  NoteIcon,
  RocketIcon,
  RotateCcwIcon,
  SparklesIcon,
  UploadIcon,
  VolumeIcon,
} from "./components/Icons";
import { ProgressRing, XpBar } from "./components/ProgressRing";
import { prefersReducedMotion, sounds } from "./sound";
import { CSV_TEMPLATE, parseEventsCsv, type CsvRowError } from "./csv";
import {
  REGION_TABS,
  STAFFING_REGIONS,
  regionLabel,
  regionOfEvent,
  summarizeRegion,
  type MissionRegion,
} from "./regions";
import { DEMO_LEAGUE_NOTES, DEMO_MONTH, coachesForMonth, demoCoaches, demoEvents, eventsForMonth } from "./syntheticMonth";

const BLOCKING_FLAGS = new Set(["unstaffed", "understaffed", "tie_needs_admin", "training_conflict", "staff_count_mismatch"]);
const RUN_DATE = "2026-12-07";
const WEIGHTS = defaultRuleConfig.weights;

const ROLE_LABELS: Record<string, string> = {
  staff: "Staff",
  trainer: "Trainer",
  trainee: "Trainee",
};

function openIssues(proposal: EventProposal): string[] {
  const hasUnstaffedFlag = proposal.flags.some((flag) => flag.code === "unstaffed");
  const empty = proposal.slots.filter((slot) => !slot.coachId).length;
  const issues =
    empty && !hasUnstaffedFlag
      ? [`${empty} of ${proposal.slots.length} spot${proposal.slots.length > 1 ? "s" : ""} still open.`]
      : [];
  for (const flag of proposal.flags) {
    if (BLOCKING_FLAGS.has(flag.code)) issues.push(friendlyFlag(flag.code, flag.message));
  }
  return [...new Set(issues)];
}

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

function formatMonthLabel(month: string): string {
  return new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatDateRange(startDate: string, endDate: string): string {
  const start = new Date(`${startDate}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const end = new Date(`${endDate}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  return `${start}–${end}`;
}

/** Works out which event keeps the contested coaCh in each option of a tie. */
function tieOptionLabel(
  tie: TieDecision,
  optionIndex: 0 | 1,
  byId: Map<string, { name: string }>,
  coaches: AllocationCoach[],
): string {
  const optionProposals = tie.options[optionIndex] ?? [];
  const otherProposals = tie.options[optionIndex === 0 ? 1 : 0] ?? [];
  const otherCoachesByEvent = new Map(
    otherProposals.map((proposal) => [proposal.eventId, new Set(proposal.slots.map((slot) => slot.coachId).filter(Boolean))]),
  );

  for (const proposal of optionProposals) {
    for (const slot of proposal.slots) {
      if (!slot.coachId) continue;
      const inOtherOnSameEvent = otherCoachesByEvent.get(proposal.eventId)?.has(slot.coachId);
      const inOtherElsewhere = otherProposals.some(
        (other) => other.eventId !== proposal.eventId && other.slots.some((s) => s.coachId === slot.coachId),
      );
      if (!inOtherOnSameEvent && inOtherElsewhere) {
        const who = coachName(slot.coachId, coaches);
        const where = byId.get(proposal.eventId)?.name ?? proposal.eventId;
        return `Keep ${who} on ${where}`;
      }
    }
  }

  const eventId = tie.eventIds[optionIndex] ?? tie.eventIds[0];
  return `Keep assignment on ${byId.get(eventId)?.name ?? eventId}`;
}

export function MissionControlPage({ view, onView }: { view: CoachView; onView: (view: CoachView) => void }) {
  const [month, setMonth] = useState(DEMO_MONTH);
  const [events, setEvents] = useState(demoEvents);
  const [leagueNotes, setLeagueNotes] = useState<Record<string, string>>(DEMO_LEAGUE_NOTES);
  const [importOpen, setImportOpen] = useState(false);
  const [importMonth, setImportMonth] = useState(DEMO_MONTH);
  const [csvErrors, setCsvErrors] = useState<CsvRowError[]>([]);
  const [result, setResult] = useState<AllocationRunResult | null>(null);
  const [decisions, setDecisions] = useState<Decisions>({});
  const [adjustments, setAdjustments] = useState<Record<string, string>>({});
  const [openAtGeneration, setOpenAtGeneration] = useState<Record<string, boolean>>({});
  const [selectedRegion, setSelectedRegion] = useState<MissionRegion>("all");
  const [running, setRunning] = useState(false);
  const [gained, setGained] = useState<number | null>(null);
  const [banner, setBanner] = useState<{ kind: "milestone" | "region" | "reward" | "note"; text: string } | null>(null);
  const [lastClearedRegion, setLastClearedRegion] = useState<string | null>(null);
  const bannerTimer = useRef<number | null>(null);

  const showBanner = useCallback((next: { kind: "milestone" | "region" | "reward" | "note"; text: string }, autoHideMs?: number) => {
    if (bannerTimer.current) {
      window.clearTimeout(bannerTimer.current);
      bannerTimer.current = null;
    }
    setBanner(next);
    if (autoHideMs) {
      bannerTimer.current = window.setTimeout(() => {
        setBanner(null);
        bannerTimer.current = null;
      }, autoHideMs);
    }
  }, []);
  const [celebrating, setCelebrating] = useState(false);
  const [approvedExpanded, setApprovedExpanded] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const previousXp = useRef(0);
  const previousPercent = useRef(0);
  const previousRegionDone = useRef<Record<string, boolean>>({});

  const monthCoaches = useMemo(() => coachesForMonth(month), [month]);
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

  const regionSummaries = useMemo(() => {
    const hasOpen = (proposal: EventProposal) => openIssues(proposal).length > 0;
    return Object.fromEntries(
      REGION_TABS.map((tab) => [
        tab.key,
        summarizeRegion({
          region: tab.key,
          proposals,
          eventsById: byId,
          decisions,
          hasOpenIssues: hasOpen,
        }),
      ]),
    ) as Record<MissionRegion, ReturnType<typeof summarizeRegion>>;
  }, [proposals, byId, decisions]);

  const grouped = useMemo(() => {
    const withEvent = proposals
      .map((proposal) => ({ proposal, event: byId.get(proposal.eventId)! }))
      .filter(({ event }) => Boolean(event))
      .filter(({ event }) => selectedRegion === "all" || regionOfEvent(event) === selectedRegion)
      .sort((a, b) => (a.event.leaguePriority ?? 9) - (b.event.leaguePriority ?? 9));

    return {
      ready: withEvent.filter(({ proposal }) => openIssues(proposal).length === 0 && decisions[proposal.eventId]?.status !== "approved"),
      attention: withEvent.filter(({ proposal }) => openIssues(proposal).length > 0),
      approved: withEvent.filter(({ proposal }) => openIssues(proposal).length === 0 && decisions[proposal.eventId]?.status === "approved"),
    };
  }, [proposals, byId, decisions, selectedRegion]);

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
    const newlyCleared = STAFFING_REGIONS.filter(
      (region) => regionSummaries[region].complete && !previousRegionDone.current[region],
    );
    for (const region of STAFFING_REGIONS) {
      previousRegionDone.current[region] = regionSummaries[region].complete;
    }

    const crossed = milestonesBetween(previousPercent.current, progress.percent);
    previousPercent.current = progress.percent;
    if (crossed.length) {
      const milestone = crossed[crossed.length - 1];
      showBanner(
        {
          kind: "milestone",
          text:
            milestone === 100
              ? "100% of missions approved — ready to launch!"
              : `${milestone}% of missions approved!`,
        },
        3400,
      );
      if (soundOn) sounds.milestone();
      return;
    }

    if (newlyCleared.length && progress.approved < progress.total) {
      const doneRegion = regionSummaries[newlyCleared[0]];
      setLastClearedRegion(doneRegion.label);
      showBanner(
        {
          kind: "region",
          text: `★ ${doneRegion.label} region cleared (${doneRegion.approved}/${doneRegion.total}) — onward to monthly launch!`,
        },
        3600,
      );
      if (soundOn) sounds.milestone();
    }
  }, [progress.percent, progress.approved, progress.total, regionSummaries, result, soundOn, showBanner]);

  const generate = useCallback(async () => {
    setRunning(true);
    if (bannerTimer.current) {
      window.clearTimeout(bannerTimer.current);
      bannerTimer.current = null;
    }
    setBanner(null);
    setImportOpen(false);
    setDecisions({});
    setAdjustments({});
    setApprovedExpanded(false);
    setCelebrating(false);
    setLastClearedRegion(null);
    previousXp.current = 0;
    previousPercent.current = 0;
    previousRegionDone.current = {};
    try {
      const run = await runAllocation({ targetMonth: month, runDate: RUN_DATE, coaches: monthCoaches, events }, {});
      const open: Record<string, boolean> = {};
      for (const proposal of run.proposals) open[proposal.eventId] = openIssues(proposal).length > 0;
      setOpenAtGeneration(open);
      setResult(run);
      const attentionCount = Object.values(open).filter(Boolean).length;
      const readyCount = run.proposals.length - attentionCount;
      showBanner({
        kind: "note",
        text: `Assignments ready: ${readyCount} quick approval${readyCount === 1 ? "" : "s"}, ${attentionCount} needing your review.`,
      });
    } finally {
      setRunning(false);
    }
  }, [month, monthCoaches, events, showBanner]);

  const approve = useCallback(
    (eventId: string) => {
      const target = proposals.find((proposal) => proposal.eventId === eventId);
      const earned = target ? xpTotal(awardsFor([target], events, { [eventId]: { status: "approved" } })) : 0;
      const eventName = byId.get(eventId)?.name ?? "Mission";
      setDecisions((current) => {
        const next = { ...current, [eventId]: { status: "approved" as const, at: new Date().toISOString() } };
        const nextProgress = progressFor(proposals, next);
        if (nextProgress.approved === nextProgress.total && nextProgress.total > 0) {
          setCelebrating(true);
          if (soundOn) sounds.cleared();
        }
        return next;
      });
      if (earned > 0) {
        showBanner({ kind: "reward", text: `+${earned} XP · ${eventName} cleared!` }, 2400);
      }
      if (soundOn) sounds.approve();
    },
    [proposals, events, byId, soundOn, showBanner],
  );

  const reopen = useCallback((eventId: string) => {
    setDecisions((current) => {
      const next = { ...current };
      delete next[eventId];
      return next;
    });
  }, []);

  const approveAllReady = useCallback(() => {
    const scopeProposals = proposals.filter((proposal) => {
      if (openIssues(proposal).length > 0) return false;
      if (selectedRegion === "all") return true;
      const event = byId.get(proposal.eventId);
      return event ? regionOfEvent(event) === selectedRegion : false;
    });
    const scopeEarned = xpTotal(
      awardsFor(
        scopeProposals,
        events,
        Object.fromEntries(scopeProposals.map((proposal) => [proposal.eventId, { status: "approved" as const }])),
      ),
    );
    setDecisions((current) => {
      const next = { ...current };
      for (const proposal of scopeProposals) {
        next[proposal.eventId] = { status: "approved", at: new Date().toISOString() };
      }
      const nextProgress = progressFor(proposals, next);
      if (nextProgress.approved === nextProgress.total && nextProgress.total > 0) {
        setCelebrating(true);
        if (soundOn) sounds.cleared();
      }
      return next;
    });
    if (selectedRegion !== "all" && scopeProposals.length > 0) {
      showBanner(
        {
          kind: "reward",
          text: `+${scopeEarned} XP · Approved ${scopeProposals.length} in ${regionLabel(selectedRegion)}!`,
        },
        2400,
      );
    }
    if (soundOn) sounds.approve();
  }, [proposals, selectedRegion, byId, events, soundOn, showBanner]);

  const resolveTie = useCallback(
    (tieIndex: number, optionIndex: 0 | 1) => {
      setResult((current) => {
        if (!current) return current;
        const tie = current.ties[tieIndex];
        if (!tie) return current;
        const chosen = tie.options[optionIndex] ?? [];
        const byEvent = new Map(chosen.map((proposal) => [proposal.eventId, proposal]));
        const nextProposals = current.proposals.map((proposal) => {
          const replacement = byEvent.get(proposal.eventId);
          if (!replacement) return proposal;
          return {
            ...replacement,
            flags: replacement.flags.filter((flag) => flag.code !== "tie_needs_admin"),
          };
        });
        return {
          ...current,
          proposals: nextProposals,
          ties: current.ties.filter((_, index) => index !== tieIndex),
        };
      });
      setAdjustments((current) => {
        const next = { ...current };
        const tie = result?.ties[tieIndex];
        if (tie) {
          for (const eventId of tie.eventIds) {
            for (const key of Object.keys(next)) {
              if (key.startsWith(`${eventId}:`)) delete next[key];
            }
          }
        }
        return next;
      });
      if (soundOn) sounds.approve();
      showBanner({ kind: "note", text: "Conflict resolved — the updated mission is ready for your approval." });
    },
    [result, soundOn, showBanner],
  );

  const addMonth = useCallback((target: string) => {
    const incoming = eventsForMonth(target);
    setEvents((current) => [...current.filter((event) => !event.id.startsWith(target)), ...incoming]);
    setMonth(target);
    setImportMonth(target);
    setResult(null);
    setDecisions({});
    setAdjustments({});
    setImportOpen(false);
    setCsvErrors([]);
    showBanner({
      kind: "note",
      text: `Loaded ${incoming.length} events for ${formatMonthLabel(target)}. Click Generate Assignments next.`,
    });
  }, [showBanner]);

  const uploadCsv = useCallback(
    async (file: File) => {
      const text = await file.text();
      const imported = parseEventsCsv(text, month);
      setCsvErrors(imported.errors);
      if (imported.events.length) {
        setEvents((current) => [...current, ...imported.events]);
        if (Object.keys(imported.notes).length) {
          setLeagueNotes((current) => ({ ...current, ...imported.notes }));
        }
        setResult(null);
        setDecisions({});
        showBanner({
          kind: "note",
          text: `Added ${imported.events.length} event(s) from ${file.name}. Click Generate Assignments next.`,
        });
        if (imported.errors.length === 0) setImportOpen(false);
      }
    },
    [month, showBanner],
  );

  const downloadTemplate = useCallback(() => {
    const url = URL.createObjectURL(new Blob([CSV_TEMPLATE], { type: "text/csv" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "coach-quest-events-template.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }, []);

  const activeSummary = regionSummaries[selectedRegion];
  const globalReadyCount = regionSummaries.all.ready;
  const globalAttentionCount = regionSummaries.all.attention;
  const readyCount = grouped.ready.length;
  const attentionCount = grouped.attention.length;
  const approvedCount = grouped.approved.length;
  const visibleTies = useMemo(() => {
    if (!result?.ties.length) return [];
    if (selectedRegion === "all") return result.ties;
    return result.ties.filter((tie) =>
      tie.eventIds.some((eventId) => {
        const event = byId.get(eventId);
        return event ? regionOfEvent(event) === selectedRegion : false;
      }),
    );
  }, [result, selectedRegion, byId]);
  const allApproved = Boolean(result) && progress.total > 0 && progress.approved === progress.total;
  const currentStage = !events.length ? 1 : !result ? 2 : allApproved ? 4 : 3;
  const reduced = prefersReducedMotion();
  const monthLabel = formatMonthLabel(month);
  const activeRegionName = regionLabel(selectedRegion);
  const guide = missionGuidePrompt({
    eventsCount: events.length,
    hasResult: Boolean(result),
    readyCount,
    attentionCount,
    approvedCount: progress.approved,
    totalCount: progress.total,
    tieCount: visibleTies.length,
    levelTitle: level.title,
    recentBannerKind: banner?.kind ?? null,
    activeRegionLabel: activeRegionName,
    clearedRegionLabel: lastClearedRegion,
  });

  const steps = [
    {
      num: 1,
      title: "Load Events",
      meta: `${events.length} in ${monthLabel}`,
      done: events.length > 0 && currentStage > 1,
      active: currentStage === 1,
    },
    {
      num: 2,
      title: "Generate Allocations",
      meta: result ? "Assignments created" : "Ready to match",
      done: Boolean(result),
      active: currentStage === 2,
    },
    {
      num: 3,
      title: "Review Assignments",
      meta: result ? `${globalReadyCount} ready · ${globalAttentionCount} to review` : "Waiting for step 2",
      done: allApproved,
      active: currentStage === 3,
    },
    {
      num: 4,
      title: "Launch Missions",
      meta: allApproved ? "All missions approved!" : `${progress.approved}/${progress.total || events.length} approved`,
      done: false,
      active: currentStage === 4,
    },
  ];

  return (
    <div className="screen mc-page">
      <aside className="rail">
        <div>
          <p className="rail__title">MISSION CONTROL</p>
          <p className="rail__meta">Coach Quest · Admin</p>
        </div>
        <RailNav view={view} onChange={onView} showAllocation />
        <div className="rail__controls">
          <button
            type="button"
            className={`mc-toggle${soundOn ? " mc-toggle--on" : ""}`}
            aria-pressed={soundOn}
            onClick={() => setSoundOn((on) => !on)}
          >
            <VolumeIcon muted={!soundOn} />
            <span>{soundOn ? "Sound On" : "Sound Off"}</span>
          </button>
          <p className="rail__hint">Demo mode · synthetic {monthLabel} roster and events.</p>
          {reduced ? <p className="rail__hint">Reduced motion active — animations paused.</p> : null}
        </div>
      </aside>

      <main className="main">
        {/* Stage 0: Guided 4-step workflow & primary next action */}
        <section className="card mc-header" aria-label="Campaign workflow">
          <nav className="stepper" aria-label="Campaign stages">
            {steps.map((step) => {
              const clickable = step.num === 1 || (step.num === 4 && allApproved);
              const content = (
                <>
                  <span className="stepper__badge" aria-hidden="true">
                    {step.done ? <CheckCircleIcon /> : step.num}
                  </span>
                  <span className="stepper__text">
                    <span className="stepper__title">{step.title}</span>
                    <span className="stepper__meta">{step.meta}</span>
                  </span>
                </>
              );
              const cls = `stepper__item${step.active ? " stepper__item--active" : ""}${step.done ? " stepper__item--done" : ""}`;
              return clickable ? (
                <button
                  key={step.num}
                  type="button"
                  className={`${cls} stepper__item--btn`}
                  aria-current={step.active ? "step" : undefined}
                  onClick={() => {
                    if (step.num === 1) setImportOpen((open) => !open);
                    if (step.num === 4 && allApproved) setCelebrating(true);
                  }}
                >
                  {content}
                </button>
              ) : (
                <div key={step.num} className={cls} aria-current={step.active ? "step" : undefined}>
                  {content}
                </div>
              );
            })}
          </nav>

          <div className="mc-hero">
            <div className="mc-hero__copy">
              <p className="mc-eyebrow">CAMPAIGN</p>
              <h1 className="mc-title">{monthLabel.toUpperCase()}</h1>
              <p className="mc-subtitle">
                {currentStage === 1
                  ? "Load a month's events or upload a test CSV to begin."
                  : currentStage === 2
                    ? `${events.length} events loaded. Run matching to propose coaCh assignments.`
                    : currentStage === 3
                      ? globalReadyCount > 0
                        ? `Step 3: ${globalReadyCount} ready mission${globalReadyCount === 1 ? "" : "s"} and ${globalAttentionCount} exception${globalAttentionCount === 1 ? "" : "s"} across the month. Use regions below to work in smaller chunks.`
                        : `Step 3: Resolve ${globalAttentionCount} remaining exception${globalAttentionCount === 1 ? "" : "s"} to launch this month.`
                      : "All missions are approved! Review your launch summary when ready."}
              </p>
            </div>

            <div className="mc-hero__actions">
              {!result ? (
                <button type="button" className="btn btn--primary" onClick={() => void generate()} disabled={running}>
                  <SparklesIcon />
                  <span>{running ? "Matching CoaChes…" : "Generate Assignments"}</span>
                </button>
              ) : allApproved ? (
                <>
                  <button type="button" className="btn btn--cta" onClick={() => setCelebrating(true)}>
                    <RocketIcon />
                    <span>Launch Missions</span>
                  </button>
                  <button type="button" className="btn btn--neutral" onClick={() => void generate()} disabled={running}>
                    <RotateCcwIcon />
                    <span>{running ? "Matching…" : "Re-run Assignments"}</span>
                  </button>
                </>
              ) : (
                <>
                  {readyCount > 0 ? (
                    <button type="button" className="btn btn--cta" onClick={approveAllReady}>
                      <CheckCircleIcon />
                      <span>
                        {selectedRegion === "all"
                          ? `Approve All ${readyCount} Ready`
                          : `Approve ${readyCount} Ready in ${activeRegionName}`}
                      </span>
                    </button>
                  ) : null}
                  <button type="button" className="btn btn--neutral" onClick={() => void generate()} disabled={running}>
                    <RotateCcwIcon />
                    <span>{running ? "Matching…" : "Re-run Assignments"}</span>
                  </button>
                </>
              )}
              <button
                type="button"
                className="btn btn--ghost"
                aria-expanded={importOpen}
                onClick={() => setImportOpen((open) => !open)}
              >
                <UploadIcon />
                <span>{importOpen ? "Hide Event Loader" : "Change Events / CSV"}</span>
              </button>
            </div>
          </div>

          {/* Collapsed by default once events are loaded */}
          {importOpen ? (
            <div className="import">
              <div className="import__row">
                <label className="import__field">
                  <span>Load synthetic month</span>
                  <select className="field" value={importMonth} onChange={(change) => setImportMonth(change.target.value)}>
                    {monthChoices(month).map((choice) => (
                      <option key={choice.value} value={choice.value}>
                        {choice.label}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="button" className="btn btn--sm btn--secondary" onClick={() => addMonth(importMonth)}>
                  Load Selected Month
                </button>
                <button type="button" className="btn btn--sm btn--neutral" onClick={() => addMonth(nextMonthOf(month))}>
                  Load Next Month
                </button>
              </div>
              <div className="import__row">
                <label className="import__field">
                  <span>Upload test events CSV</span>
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
                  Download CSV Template
                </button>
              </div>
              <p className="mc-hint">
                Required columns: name, start_date, end_date. Optional: city, country, airport, attendees, league_priority,
                timezone, training_type, league_note.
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

          <MascotCompanion variant="guide" mood={guide.mood} message={guide.message} collapsible />

          {banner ? (
            <p
              className={
                banner.kind === "milestone"
                  ? "mission-banner"
                  : banner.kind === "region"
                    ? "mission-banner mission-banner--region"
                    : banner.kind === "reward"
                      ? "mission-banner mission-banner--reward"
                      : "mc-status"
              }
              role="status"
            >
              {banner.text}
            </p>
          ) : null}
        </section>

        {/* Step 2 waiting view vs Campaign Overview + Actionable Lists */}
        {!result ? (
          <section className="card mc-empty">
            <div className="mc-empty__row">
              <div>
                <h2 className="mc-empty__title">Ready to match {events.length} events in {monthLabel}</h2>
                <p className="mc-hint">
                  Each coaCh is checked for availability, training rules, travel distance, and monthly event limits.
                  Quick approvals and exceptions are separated automatically.
                </p>
              </div>
              <button type="button" className="btn btn--primary" onClick={() => void generate()} disabled={running}>
                <SparklesIcon />
                <span>{running ? "Matching CoaChes…" : "Generate Assignments"}</span>
              </button>
            </div>
          </section>
        ) : (
          <>
            {/* Overall Monthly Progress + Regional Navigation Tabs + Regional Breakdown */}
            <section className="card mc-overview" aria-label="Campaign overview">
              <div className="mission-head__meters mission-head__meters--top">
                <ProgressRing
                  percent={progress.percent}
                  label="monthly"
                  caption={`${progress.approved}/${progress.total} overall`}
                />
                <div className="overview-progress">
                  <XpBar {...level} xp={xp} gained={gained} />
                  <div className="region-badges" aria-label="Regional campaign milestones">
                    {STAFFING_REGIONS.map((region) => {
                      const summary = regionSummaries[region];
                      return (
                        <span
                          key={region}
                          className={`region-pill${summary.complete ? " region-pill--done" : ""}`}
                        >
                          {summary.complete ? <CheckCircleIcon /> : null}
                          <span>
                            {summary.label}: {summary.approved}/{summary.total}
                          </span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="region-tabs" role="tablist" aria-label="Filter missions by region">
                {REGION_TABS.map((tab) => {
                  const summary = regionSummaries[tab.key];
                  const active = selectedRegion === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`region-tab${active ? " region-tab--active" : ""}${summary.complete ? " region-tab--done" : ""}`}
                      onClick={() => setSelectedRegion(tab.key)}
                    >
                      <span className="region-tab__name">{tab.label}</span>
                      <span className="region-tab__count">
                        {summary.complete ? "✓ " : ""}
                        {summary.approved}/{summary.total}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="stats-grid">
                <div className="stat stat--neutral">
                  <span className="stat__label">
                    {selectedRegion === "all" ? "Total Missions" : `${activeRegionName} Missions`}
                  </span>
                  <strong className="stat__value">{activeSummary.total}</strong>
                </div>
                <div className="stat stat--ready">
                  <span className="stat__label">Ready to Approve</span>
                  <strong className="stat__value">{activeSummary.ready}</strong>
                </div>
                <div className={`stat ${activeSummary.attention > 0 ? "stat--attention" : "stat--done"}`}>
                  <span className="stat__label">Needs Attention</span>
                  <strong className="stat__value">{activeSummary.attention}</strong>
                </div>
                <div className="stat stat--done">
                  <span className="stat__label">Approved</span>
                  <strong className="stat__value">{activeSummary.approved}</strong>
                </div>
              </div>

              {selectedRegion !== "all" ? (
                <div className="region-progress">
                  <div className="region-progress__head">
                    <span>
                      {activeRegionName} progress: {activeSummary.approved} of {activeSummary.total} approved (
                      {activeSummary.percent}%)
                    </span>
                    {activeSummary.complete ? (
                      <span className="region-progress__badge">★ Region Cleared!</span>
                    ) : null}
                  </div>
                  <div className="region-progress__track" aria-hidden="true">
                    <div className="region-progress__fill" style={{ width: `${activeSummary.percent}%` }} />
                  </div>
                </div>
              ) : null}
            </section>

            {activeSummary.total === 0 ? (
              <section className="card mc-empty">
                <p className="mc-empty__title">No {activeRegionName} missions this month</p>
                <p className="mc-hint">Switch tabs above to review other regions or All Events.</p>
              </section>
            ) : null}

            {/* Section 1: Quick Wins (Ready to Approve) */}
            {readyCount > 0 ? (
              <section className="mc-section mc-section--ready" aria-label="Ready to Approve">
                <header className="mc-section__head">
                  <div className="mc-section__title-row">
                    <span className="mc-section__icon mc-section__icon--ready" aria-hidden="true">
                      <SparklesIcon />
                    </span>
                    <div>
                      <div className="mc-section__heading-line">
                        <h2 className="mc-section__title">READY TO APPROVE</h2>
                        <span className="mc-section__count">{readyCount}</span>
                      </div>
                      <p className="mc-section__hint">Staffed with no conflicts — approve all at once or check individually.</p>
                    </div>
                  </div>
                  <button type="button" className="btn btn--sm btn--cta" onClick={approveAllReady}>
                    <CheckCircleIcon />
                    <span>
                      {selectedRegion === "all"
                        ? `Approve All ${readyCount} Ready`
                        : `Approve ${readyCount} in ${activeRegionName}`}
                    </span>
                  </button>
                </header>

                <div className="missions">
                  {grouped.ready.map(({ proposal, event }) => (
                    <MissionCard
                      key={proposal.eventId}
                      proposal={proposal}
                      event={event}
                      leagueNote={leagueNotes[event.id]}
                      coaches={monthCoaches}
                      approved={false}
                      onApprove={() => approve(proposal.eventId)}
                      onReopen={() => reopen(proposal.eventId)}
                      onAdjust={(slotIndex, coachId) =>
                        setAdjustments((current) => ({ ...current, [`${proposal.eventId}:${slotIndex}`]: coachId }))
                      }
                    />
                  ))}
                </div>
              </section>
            ) : null}

            {/* Section 2: Exceptions Requiring Manual Review (Needs Attention) */}
            {attentionCount > 0 ? (
              <section className="mc-section mc-section--attention" aria-label="Needs Attention">
                <header className="mc-section__head">
                  <div className="mc-section__title-row">
                    <span className="mc-section__icon mc-section__icon--attention" aria-hidden="true">
                      <AlertTriangleIcon />
                    </span>
                    <div>
                      <div className="mc-section__heading-line">
                        <h2 className="mc-section__title">NEEDS ATTENTION</h2>
                        <span className="mc-section__count">{attentionCount}</span>
                      </div>
                      <p className="mc-section__hint">Resolve open spots or scheduling conflicts before launching.</p>
                    </div>
                  </div>
                </header>

                {visibleTies.length ? (
                  <div className="ties-list">
                    {result.ties.map((tie, tieIndex) => {
                      if (!visibleTies.includes(tie)) return null;
                      const names = tie.eventIds.map((eventId) => byId.get(eventId)?.name ?? eventId);
                      const coach = /both need ([^;.,]+)/.exec(tie.explanation)?.[1] ?? /over ([^;.,]+)/.exec(tie.explanation)?.[1];
                      return (
                        <div key={tie.eventIds.join("-")} className="tie">
                          <div className="tie__copy">
                            <p className="tie__title">
                              Scheduling conflict: {names[0]} and {names[1]} both need {coach ?? "the same coaCh"}
                            </p>
                            <p className="tie__why">
                              Same priority on the same weekend — choose which event keeps {coach ?? "them"}. The other stays open until another coaCh is found.
                            </p>
                          </div>
                          <div className="tie__actions">
                            <button
                              type="button"
                              className="btn btn--sm btn--secondary"
                              onClick={() => resolveTie(tieIndex, 0)}
                            >
                              {tieOptionLabel(tie, 0, byId, monthCoaches)}
                            </button>
                            <button
                              type="button"
                              className="btn btn--sm btn--secondary"
                              onClick={() => resolveTie(tieIndex, 1)}
                            >
                              {tieOptionLabel(tie, 1, byId, monthCoaches)}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : null}

                <div className="missions">
                  {grouped.attention.map(({ proposal, event }) => (
                    <MissionCard
                      key={proposal.eventId}
                      proposal={proposal}
                      event={event}
                      leagueNote={leagueNotes[event.id]}
                      coaches={monthCoaches}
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
            ) : null}

            {/* Section 3: Approved Missions (collapsed while work remains to cut scrolling) */}
            {approvedCount > 0 ? (
              <section className="mc-section mc-section--done" aria-label="Approved Missions">
                <header className="mc-section__head">
                  <div className="mc-section__title-row">
                    <span className="mc-section__icon mc-section__icon--done" aria-hidden="true">
                      <CheckCircleIcon />
                    </span>
                    <div>
                      <div className="mc-section__heading-line">
                        <h2 className="mc-section__title">APPROVED</h2>
                        <span className="mc-section__count">{approvedCount}</span>
                      </div>
                      <p className="mc-section__hint">
                        {allApproved
                          ? "All staffed missions approved — ready to launch."
                          : "Done for this month. Reopen any mission if plans change."}
                      </p>
                    </div>
                  </div>
                  <div className="mc-section__actions">
                    {allApproved ? (
                      <button type="button" className="btn btn--sm btn--cta" onClick={() => setCelebrating(true)}>
                        <RocketIcon />
                        <span>Launch Missions</span>
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="btn btn--sm btn--ghost"
                      aria-expanded={approvedExpanded || allApproved}
                      onClick={() => setApprovedExpanded((open) => !open)}
                    >
                      <span>{approvedExpanded || allApproved ? "Collapse" : `Show ${approvedCount} Approved`}</span>
                      <ChevronIcon className={`chevron${approvedExpanded || allApproved ? " chevron--open" : ""}`} />
                    </button>
                  </div>
                </header>

                {approvedExpanded || allApproved ? (
                  <div className="missions">
                    {grouped.approved.map(({ proposal, event }) => (
                      <MissionCard
                        key={proposal.eventId}
                        proposal={proposal}
                        event={event}
                        leagueNote={leagueNotes[event.id]}
                        coaches={monthCoaches}
                        approved
                        onApprove={() => approve(proposal.eventId)}
                        onReopen={() => reopen(proposal.eventId)}
                        onAdjust={(slotIndex, coachId) =>
                          setAdjustments((current) => ({ ...current, [`${proposal.eventId}:${slotIndex}`]: coachId }))
                        }
                      />
                    ))}
                  </div>
                ) : null}
              </section>
            ) : null}
          </>
        )}
      </main>

      {celebrating ? (
        <Celebration summary={summary} achievements={achievements} onClose={() => setCelebrating(false)} />
      ) : null}
    </div>
  );
}

/**
 * Translates internal solver codes into plain, human-friendly explanations.
 */
function friendlyFlag(code: string, message: string): string {
  const coach = /over ([^;.,]+)/.exec(message)?.[1] ?? /need ([^;.,]+)/.exec(message)?.[1];
  switch (code) {
    case "tie_needs_admin":
      return coach
        ? `Scheduling conflict: another event on the same weekend also needs ${coach}.`
        : message;
    case "over_monthly_cap":
      return coach ? `${coach} is available but already has two events this month.` : message;
    case "unstaffed":
      return "No eligible coaCh is free for this weekend.";
    case "understaffed":
      return message.replace(/^(\d+) of (\d+) spots unfilled\.$/, "$1 of $2 spots still open.");
    case "staff_count_mismatch":
      return "Needs confirmation: this training event uses 2 spots (Trainer + Trainee) instead of 1.";
    default:
      return message;
  }
}

/** "Priya: available Fri–Sun; local, no flight; speaks en." → clean bullet points. */
function reasonsOf(explanation: string): string[] {
  const withoutName = explanation.replace(/^[^:]+:\s*/, "").replace(/\.$/, "");
  return withoutName
    .split("; ")
    .map((reason) => reason.trim())
    .filter((reason) => Boolean(reason) && !/^speaks\s+en$/i.test(reason));
}

function ScoreBar({ label, weight, value }: { label: string; weight: number; value: number }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div className="score">
      <span className="score__label">
        {label} <span className="score__weight">({Math.round(weight * 100)}%)</span>
      </span>
      <span className="score__track">
        <span className="score__fill" style={{ width: `${pct}%` }} />
      </span>
      <span className="score__value">{pct}%</span>
    </div>
  );
}

function LeagueNoteIcon({ eventName, note }: { eventName: string; note: string }) {
  const [pinned, setPinned] = useState(false);
  return (
    <span className={`note-trigger${pinned ? " note-trigger--open" : ""}`}>
      <button
        type="button"
        className="note-icon"
        aria-label={`HCMS league note for ${eventName}: ${note}`}
        aria-expanded={pinned}
        onClick={() => setPinned((open) => !open)}
      >
        <NoteIcon />
      </button>
      <span className="note-popover" role="tooltip">
        <span className="note-popover__label">League note · HCMS</span>
        <span className="note-popover__body">{note}</span>
      </span>
    </span>
  );
}

function MissionCard({
  proposal,
  event,
  leagueNote,
  coaches,
  approved,
  onApprove,
  onReopen,
  onAdjust,
}: {
  proposal: EventProposal;
  leagueNote?: string;
  coaches: AllocationCoach[];
  event: {
    id: string;
    name: string;
    city: string;
    country: string;
    startDate: string;
    endDate: string;
    attendees: number;
    leaguePriority: number;
    trainingType?: string;
  };
  approved: boolean;
  onApprove: () => void;
  onReopen: () => void;
  onAdjust: (slotIndex: number, coachId: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const issues = openIssues(proposal);
  const state = issues.length ? (approved ? "warn" : "exception") : approved ? "cleared" : "ready";
  const dates = formatDateRange(event.startDate, event.endDate);
  const primaryIssue = issues[0] ?? null;
  const nonBlockingFlags = proposal.flags.filter((flag) => !BLOCKING_FLAGS.has(flag.code));
  const canEdit = proposal.slots.some((slot) => slot.alternatives.length > 0);
  const hasDetails =
    proposal.slots.some((slot) => Boolean(slot.score)) ||
    issues.length > 1 ||
    nonBlockingFlags.length > 0 ||
    Boolean(proposal.confirmationNote);

  return (
    <article className={`mission mission--${state}`}>
      <header className="mission__head">
        <span className={`planet planet--${state}`} aria-hidden="true" />
        <div className="mission__id">
          <div className="mission__name-row">
            <h3 className="mission__name">{event.name}</h3>
            {leagueNote ? <LeagueNoteIcon eventName={event.name} note={leagueNote} /> : null}
          </div>
          <p className="mission__meta">
            <span className="mission__meta-item">
              <CalendarIcon />
              <span>{dates}</span>
            </span>
            <span className="mission__meta-dot" aria-hidden="true">·</span>
            <span className="mission__meta-item">
              <MapPinIcon />
              <span>{event.city}, {event.country}</span>
            </span>
          </p>
        </div>
        <span className={`mc-badge mc-badge--${state}`}>
          {state === "cleared"
            ? "Approved"
            : state === "exception"
              ? "Needs CoaCh"
              : state === "warn"
                ? "Approved · Open"
                : "Ready"}
        </span>
      </header>

      {primaryIssue ? (
        <p className="mission__blocker">
          <AlertTriangleIcon />
          <span>
            {primaryIssue}
            {issues.length > 1 ? ` (+${issues.length - 1} more in Details)` : ""}
          </span>
        </p>
      ) : null}

      {/* Compact at-a-glance slot summary — no duplicate coaCh names */}
      <ul className="mission__slots">
        {proposal.slots.map((slot: SlotProposal, index: number) => {
          const name = slot.coachId ? coachName(slot.coachId, coaches) : null;
          const matchPct = slot.score ? Math.round(slot.score.scores.total * 100) : null;
          return (
            <li key={index} className="mission__slot">
              <span className={`role-pill role-pill--${slot.role}`}>{ROLE_LABELS[slot.role] ?? slot.role}</span>
              <span className={`mission__who${name ? "" : " mission__who--empty"}`}>{name ?? "Unassigned"}</span>
              {slot.lead ? <span className="lead-pill">Lead</span> : null}
              {matchPct !== null ? (
                <span className="mission__score" title="Match score out of 100">
                  {matchPct}% match
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>

      {/* Edit mode: alternative coaCh selection */}
      {editing && canEdit ? (
        <div className="mission__drawer" aria-label={`Edit coaChes for ${event.name}`}>
          <p className="mission__drawer-title">Swap coaCh assignment</p>
          {proposal.slots.map((slot: SlotProposal, index: number) =>
            slot.alternatives.length ? (
              <label key={index} className="mission__edit-row">
                <span className="mission__edit-label">
                  {ROLE_LABELS[slot.role] ?? slot.role} spot
                </span>
                <select
                  className="field"
                  value={slot.coachId ?? ""}
                  onChange={(change) => onAdjust(index, change.target.value)}
                  aria-label={`CoaCh for the ${slot.role} spot at ${event.name}`}
                >
                  {slot.coachId ? (
                    <option value={slot.coachId}>{coachName(slot.coachId, coaches)} (current)</option>
                  ) : null}
                  {slot.alternatives.map((alternative) => (
                    <option key={alternative.coachId} value={alternative.coachId}>
                      {coachName(alternative.coachId, coaches)} — {Math.round(alternative.scores.total * 100)}% match
                    </option>
                  ))}
                </select>
              </label>
            ) : null,
          )}
        </div>
      ) : null}

      {/* Expandable details: technical reasoning, score breakdown, flight estimates, notes */}
      {detailsOpen && hasDetails ? (
        <div className="mission__drawer">
          <p className="mission__drawer-context">
            {event.attendees} hackers · Priority {event.leaguePriority}
            {event.trainingType ? ` · ${event.trainingType} training` : ""}
          </p>

          {proposal.slots.map((slot: SlotProposal, index: number) =>
            slot.score ? (
              <div key={index} className="mission__detail-slot">
                <p className="mission__detail-head">
                  <strong>{slot.coachId ? coachName(slot.coachId, coaches) : "Unassigned"}</strong>
                  <span className="mc-hint">({ROLE_LABELS[slot.role] ?? slot.role})</span>
                </p>
                <ul className="mission__reasons">
                  {reasonsOf(slot.score.explanation).map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
                <div className="scores">
                  <ScoreBar label="Availability" weight={WEIGHTS.allocation} value={slot.score.scores.allocation} />
                  <ScoreBar label="Travel" weight={WEIGHTS.travel} value={slot.score.scores.travel} />
                  <ScoreBar label="Fit & fairness" weight={WEIGHTS.eligibility} value={slot.score.scores.eligibility} />
                </div>
              </div>
            ) : null,
          )}

          {issues.length > 1 ? (
            <ul className="flags">
              {issues.slice(1).map((issue) => (
                <li key={issue} className="flag flag--blocking">
                  {issue}
                </li>
              ))}
            </ul>
          ) : null}

          {nonBlockingFlags.length ? (
            <ul className="flags">
              {nonBlockingFlags.map((flag) => (
                <li key={`${flag.code}-${flag.coachId ?? ""}`} className="flag">
                  {friendlyFlag(flag.code, flag.message)}
                </li>
              ))}
            </ul>
          ) : null}

          {proposal.confirmationNote ? (
            <div className="mission__note-box">
              <p className="mission__drawer-title">What coaChes receive</p>
              <p className="mc-hint">{proposal.confirmationNote}</p>
            </div>
          ) : null}
        </div>
      ) : null}

      <footer className="mission__foot">
        {approved ? (
          <button type="button" className="btn btn--sm btn--neutral" onClick={onReopen}>
            <RotateCcwIcon />
            <span>Reopen</span>
          </button>
        ) : (
          <button type="button" className="btn btn--sm btn--primary" onClick={onApprove}>
            <CheckCircleIcon />
            <span>Approve</span>
          </button>
        )}

        <div className="mission__foot-secondary">
          {canEdit ? (
            <button
              type="button"
              className={`btn btn--sm btn--ghost${editing ? " btn--ghost-active" : ""}`}
              aria-expanded={editing}
              onClick={() => setEditing((open) => !open)}
            >
              <EditIcon />
              <span>{editing ? "Done" : "Edit"}</span>
            </button>
          ) : null}
          {hasDetails ? (
            <button
              type="button"
              className={`btn btn--sm btn--ghost${detailsOpen ? " btn--ghost-active" : ""}`}
              aria-expanded={detailsOpen}
              onClick={() => setDetailsOpen((open) => !open)}
            >
              <span>Details</span>
              <ChevronIcon className={`chevron${detailsOpen ? " chevron--open" : ""}`} />
            </button>
          ) : null}
        </div>
      </footer>
    </article>
  );
}
