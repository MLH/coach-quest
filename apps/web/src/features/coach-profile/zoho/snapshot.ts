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
  /**
   * Local copies of the cartoon/reference uploads for a Staff record, keyed by
   * record id and relative to the public directory (e.g. "coach-art/123.png").
   * Zoho serves them only to an authenticated request, so the sync downloads
   * them instead of the browser linking to Zoho.
   */
  cartoons: Record<string, { cartoon?: string; reference?: string }>;
}
