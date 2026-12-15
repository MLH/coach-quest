/**
 * The journey a coaCh travels: the allocation lifecycle plus the tasks they
 * actually act on. The map draws these as signposts along the route from home
 * to the event, so they live here as data rather than in the map component.
 *
 * Two kinds of work are deliberately kept apart. The tasks below move the coaCh
 * along the route and belong to whoever can close them — a coaCh ticks their
 * own, MLH staff close theirs. Equipment for the event does not travel with the
 * coaCh at all: the event pack ships on its own road, tracked separately.
 */
export type AllocationStage =
  | "proposed"
  | "approved"
  | "travel_booked"
  | "call_booked"
  | "staffed"
  | "completed";

export const ALLOCATION_STAGES: { key: AllocationStage; label: string }[] = [
  { key: "proposed", label: "Proposed" },
  { key: "approved", label: "Approved" },
  { key: "travel_booked", label: "Travel booked" },
  { key: "call_booked", label: "Pre-call booked" },
  { key: "staffed", label: "Staffed" },
  { key: "completed", label: "Completed" },
];

export type ChecklistKey =
  | "travel_approval"
  | "allocation_approval"
  | "pre_event_call"
  | "print_checklist"
  | "sponsor_activations";

/**
 * Who closes a task. A coaCh can tick their own; MLH's are shown as theirs to
 * close, so nobody marks work done that they do not own.
 */
export type ChecklistOwner = "coach" | "staff";

export interface JourneyTask {
  key: ChecklistKey;
  label: string;
  owner: ChecklistOwner;
  /** What the coaCh has to do, shown under the label. */
  detail: string;
}

/**
 * The tasks on the route, in the order a coaCh meets them. T-shirts, MLHer
 * cartoons and paired-coaCh reminders were removed: they are neither the
 * coaCh's work nor the event's, and equipment ships as an event pack instead.
 */
export const JOURNEY_CHECKLIST: JourneyTask[] = [
  {
    key: "travel_approval",
    label: "Travel booked",
    owner: "staff",
    detail: "Zoho shows the trip booked for this coaCh on this event.",
  },
  {
    key: "allocation_approval",
    label: "Allocation approval",
    owner: "staff",
    detail: "MLH confirms the coaCh on the event's staff list.",
  },
  {
    key: "pre_event_call",
    label: "Pre-event call",
    owner: "coach",
    detail: "Join the call with the event organizer before travel.",
  },
  {
    key: "print_checklist",
    label: "Print hackathon checklist",
    owner: "coach",
    detail: "Print and pack the run-of-show checklist for the event.",
  },
  {
    key: "sponsor_activations",
    label: "Sponsor activations",
    owner: "coach",
    detail: "Confirm the sponsor activations you are running on site.",
  },
];

/** What Zoho already knows about one assignment, so the journey can start part-done. */
export interface JourneySignals {
  startDate: string;
  endDate: string;
  /** Zoho's `Travel_Confirmation` or `Travel_Details` says travel is arranged. */
  travelBooked: boolean;
  /** A pre-event call has been held. Nothing records it yet; Core will. */
  callBooked?: boolean;
}

/**
 * The stages an assignment has already passed, from what Zoho holds about it.
 *
 * A booked trip is not just "travel arranged": MLH only books once the coaCh is
 * confirmed on the event, so travel booked means the allocation was approved and
 * the coaCh is staffed. That is why three stages close together.
 */
export function stagesCompleted(
  signals: JourneySignals,
  today: string = new Date().toISOString().slice(0, 10),
): AllocationStage[] {
  const done: AllocationStage[] = ["proposed"];
  if (signals.travelBooked) done.push("approved", "travel_booked", "staffed");
  if (signals.callBooked) done.push("call_booked");
  if (signals.endDate < today) done.push("completed");
  return done;
}

/** One step on the map's path: a stage or a checklist item, and whether it is done. */
export interface JourneyCheckpoint {
  key: AllocationStage | ChecklistKey;
  label: string;
  kind: "stage" | "checklist";
  owner: ChecklistOwner | null;
  done: boolean;
}

/**
 * The checkpoints for one assignment. Nothing records progress against them yet
 * — Core's allocation status and checklist are the source when they land — so
 * this returns them unstarted rather than guessing.
 */
export function journeyCheckpoints(done: (AllocationStage | ChecklistKey)[]) {
  return [
    ...ALLOCATION_STAGES.map<JourneyCheckpoint>((stage) => ({
      key: stage.key,
      label: stage.label,
      kind: "stage",
      owner: null,
      done: done.includes(stage.key),
    })),
    ...JOURNEY_CHECKLIST.map<JourneyCheckpoint>((item) => ({
      key: item.key,
      label: item.label,
      kind: "checklist",
      owner: item.owner,
      done: done.includes(item.key),
    })),
  ];
}

/**
 * The event pack: the box of equipment an event needs, which travels from MLH's
 * store to the venue on its own road and is tracked by its own status rather
 * than by the coaCh's checklist.
 */
export type EventPackStatus =
  | "not_started"
  | "packing"
  | "shipped"
  | "in_transit"
  | "delivered";

export const EVENT_PACK_STATUSES: { key: EventPackStatus; label: string }[] = [
  { key: "not_started", label: "Not started" },
  { key: "packing", label: "Packing" },
  { key: "shipped", label: "Shipped" },
  { key: "in_transit", label: "In transit" },
  { key: "delivered", label: "Delivered at the venue" },
];

/** How far along its road the parcel has travelled, 0 to 1. */
export function eventPackProgress(status: EventPackStatus): number {
  const index = EVENT_PACK_STATUSES.findIndex((entry) => entry.key === status);
  const total = EVENT_PACK_STATUSES.length - 1;
  return index <= 0 ? 0 : index / total;
}

export function eventPackStatusLabel(status: EventPackStatus): string {
  return EVENT_PACK_STATUSES.find((entry) => entry.key === status)?.label ?? "Not started";
}
