/**
 * Regional grouping for Mission Control (All Events, APAC, EU, NA).
 *
 * Filtering is strictly a presentation layer: the allocation engine still runs
 * across all regions together so global capacity, cross-region travel, and
 * same-weekend clashes stay accurate.
 */
import type { EventProposal, MlhEvent } from "@coach-quest/shared";
import { regionForCountry } from "../../lib/geo";
import { approvalOf, type Decisions } from "./campaign";

export type MissionRegion = "all" | "apac" | "eu" | "na";

export interface RegionTab {
  key: MissionRegion;
  label: string;
}

export const REGION_TABS: RegionTab[] = [
  { key: "all", label: "All Events" },
  { key: "apac", label: "APAC" },
  { key: "eu", label: "EU" },
  { key: "na", label: "NA" },
];

export const STAFFING_REGIONS: Exclude<MissionRegion, "all">[] = ["apac", "eu", "na"];

export function regionLabel(region: MissionRegion): string {
  return REGION_TABS.find((tab) => tab.key === region)?.label ?? "All Events";
}

export function regionOfEvent(event: Pick<MlhEvent, "country" | "league">): Exclude<MissionRegion, "all"> {
  const mapped = regionForCountry(event.country ?? "");
  if (mapped === "apac") return "apac";
  if (mapped === "europe") return "eu";
  if (mapped === "north-america") return "na";

  const league = (event.league ?? "").trim().toUpperCase();
  if (league === "APAC") return "apac";
  if (league === "EU" || league === "EUROPE") return "eu";
  return "na";
}

export interface RegionSummary {
  region: MissionRegion;
  label: string;
  total: number;
  approved: number;
  ready: number;
  attention: number;
  percent: number;
  complete: boolean;
}

export function summarizeRegion({
  region,
  proposals,
  eventsById,
  decisions,
  hasOpenIssues,
}: {
  region: MissionRegion;
  proposals: EventProposal[];
  eventsById: Map<string, MlhEvent>;
  decisions: Decisions;
  hasOpenIssues: (proposal: EventProposal) => boolean;
}): RegionSummary {
  const matching = proposals.filter((proposal) => {
    if (region === "all") return true;
    const event = eventsById.get(proposal.eventId);
    return event ? regionOfEvent(event) === region : false;
  });

  const total = matching.length;
  let approved = 0;
  let ready = 0;
  let attention = 0;

  for (const proposal of matching) {
    const open = hasOpenIssues(proposal);
    const isApproved = approvalOf(decisions, proposal.eventId) === "approved";
    if (isApproved) approved += 1;
    if (open) attention += 1;
    else if (!isApproved) ready += 1;
  }

  const percent = total ? Math.round((approved / total) * 100) : 0;
  return {
    region,
    label: regionLabel(region),
    total,
    approved,
    ready,
    attention,
    percent,
    complete: total > 0 && approved === total && attention === 0,
  };
}
