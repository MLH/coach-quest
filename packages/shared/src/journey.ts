/**
 * The journey a coaCh travels: the allocation lifecycle plus the per-allocation
 * checklist from `docs/project-plan.md`. The map draws these as checkpoints
 * along the route from home to the event, so they live here as data rather than
 * being hard-coded in the map component.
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
  | "shipments"
  | "t_shirts"
  | "cartoons"
  | "sponsor_activations"
  | "paired_reminders";

/** The nine items the plan lists, in the order a coaCh meets them. */
export const JOURNEY_CHECKLIST: { key: ChecklistKey; label: string }[] = [
  { key: "travel_approval", label: "Travel approval" },
  { key: "allocation_approval", label: "Allocation approval" },
  { key: "pre_event_call", label: "Pre-event call" },
  { key: "print_checklist", label: "Print hackathon checklist" },
  { key: "shipments", label: "Shipments" },
  { key: "t_shirts", label: "T-shirts" },
  { key: "cartoons", label: "MLHer cartoons" },
  { key: "sponsor_activations", label: "Sponsor activations" },
  { key: "paired_reminders", label: "Paired-coaCh reminders" },
];

/** One step on the map's path: a stage or a checklist item, and whether it is done. */
export interface JourneyCheckpoint {
  key: AllocationStage | ChecklistKey;
  label: string;
  kind: "stage" | "checklist";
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
      done: done.includes(stage.key),
    })),
    ...JOURNEY_CHECKLIST.map<JourneyCheckpoint>((item) => ({
      key: item.key,
      label: item.label,
      kind: "checklist",
      done: done.includes(item.key),
    })),
  ];
}
