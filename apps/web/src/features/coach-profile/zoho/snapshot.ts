import type { ZohoAssignmentRow, ZohoStaffRow } from "./mapZohoProfile";

/**
 * What `scripts/sync-zoho-profiles.mjs` writes and what the app reads. The
 * snapshot is the raw Zoho report rows, not our model: mapping stays in one
 * place (`mapZohoProfile`), so the sync script never has to know our types.
 */
export interface ZohoSyncSnapshot {
  generatedAt: string;
  /** Report links this snapshot came from, for debugging a stale file. */
  reports: {
    staff: string;
    assignments: string;
  };
  staff: ZohoStaffRow[];
  assignments: ZohoAssignmentRow[];
}
