// Assignment confirmation notes (RULES.md 5.11).
import type { MlhEvent, SlotProposal } from "@coach-quest/shared";
import type { Person } from "./context";

const LEAD_REASON: Record<string, string> = {
  paired: "the senior coaCh leads paired training",
  debut: "the coaCh in training leads their Debut",
  cohort: "Event Staff lead cohort training",
  staff: "most events completed",
};

export function confirmationNote(event: MlhEvent, slots: SlotProposal[], byId: Map<string, Person>): string | undefined {
  const filled = slots.filter((s) => s.coachId).map((s) => ({ slot: s, person: byId.get(s.coachId!)! }));
  if (filled.length < 2) return undefined;
  const names = filled.map((f) => f.person.name);
  const lead = filled.find((f) => f.slot.lead)?.person.name;
  const reason = LEAD_REASON[event.trainingType ?? "staff"];
  return [
    `${event.name} (${event.city}, ${event.startDate} to ${event.endDate}) is staffed by ${joinNames(names)}.`,
    lead ? `${lead} is the lead (${reason}).` : "",
    "Please confirm with each other who you're staffing with, and agree on the same hotel before booking.",
  ]
    .filter(Boolean)
    .join(" ");
}

function joinNames(names: string[]): string {
  return names.length <= 2 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}
