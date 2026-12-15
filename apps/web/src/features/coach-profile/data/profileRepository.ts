import type { CoachAppState, CoachProfile, CoachProfileEdits, CoachProfileSnapshot } from "@coach-quest/shared";
import { buildProfile, type ZohoAssignmentRow, type ZohoStaffRow } from "../zoho/mapZohoProfile";
import { buildSyntheticZohoData } from "../zoho/syntheticRows";
import type { ZohoSyncSnapshot } from "../zoho/snapshot";

const EDITS_KEY = "coach-quest:coach-profile-edits:v1";
const SNAPSHOT_PATH = "zoho-profiles.json";

type EditsByCoach = Record<string, CoachProfileEdits>;

function readEdits(): EditsByCoach {
  try {
    const raw = localStorage.getItem(EDITS_KEY);
    return raw ? (JSON.parse(raw) as EditsByCoach) : {};
  } catch {
    return {};
  }
}

function writeEdits(edits: EditsByCoach): void {
  localStorage.setItem(EDITS_KEY, JSON.stringify(edits));
}

/**
 * Local edits persist in the browser until `apps/api` owns them. Only the
 * coach-owned fields are stored, so a Zoho-owned field can never be shadowed by
 * a stale local copy.
 */
export function saveCoachEdits(coachId: string, patch: CoachProfileEdits): CoachProfileEdits {
  const edits = readEdits();
  const merged = { ...edits[coachId], ...patch };
  edits[coachId] = merged;
  writeEdits(edits);
  return merged;
}

function groupBy<T>(rows: T[], key: (row: T) => string | undefined): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const row of rows) {
    const id = key(row);
    if (!id) continue;
    const list = out.get(id);
    if (list) list.push(row);
    else out.set(id, [row]);
  }
  return out;
}

export function buildProfiles(snapshot: ZohoSyncSnapshot, edits: EditsByCoach): CoachProfile[] {
  const assignmentsByStaff = groupBy<ZohoAssignmentRow>(snapshot.assignments, (row) => row.Staff?.ID);

  return snapshot.staff
    .map((staff) => {
      const profile = buildProfile({
        staff,
        assignments: assignmentsByStaff.get(staff.ID) ?? [],
        syncedAt: snapshot.generatedAt,
        cartoon: snapshot.cartoons?.[staff.ID],
      });
      const localEdits = edits[profile.id];
      if (!localEdits) return profile;
      const app: CoachAppState = { ...profile.app };
      for (const [key, value] of Object.entries(localEdits)) {
        if (value === undefined) continue;
        Object.assign(app, { [key]: value });
      }
      return { ...profile, app };
    })
    .sort((a, b) => a.zoho.displayName.localeCompare(b.zoho.displayName));
}

function syntheticSnapshot(): ZohoSyncSnapshot {
  const data = buildSyntheticZohoData();
  return {
    generatedAt: new Date().toISOString(),
    reports: { staff: "synthetic", assignments: "synthetic" },
    cartoons: data.cartoons,
    staff: data.staff,
    assignments: data.assignments,
  };
}

/**
 * A real sync snapshot (dev only, gitignored) wins; otherwise the bundled
 * synthetic coaChes load so the UI is reviewable without live staff data.
 */
export async function loadSnapshot(): Promise<CoachProfileSnapshot> {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}${SNAPSHOT_PATH}`, { cache: "no-store" });
    if (response.ok) {
      const snapshot = (await response.json()) as ZohoSyncSnapshot;
      if (Array.isArray(snapshot.staff) && snapshot.staff.length > 0) {
        return {
          generatedAt: snapshot.generatedAt,
          source: "zoho",
          coaches: buildProfiles(snapshot, readEdits()),
        };
      }
    }
  } catch {
    // A missing snapshot is the normal case; fall through to synthetic coaChes.
  }
  return {
    generatedAt: new Date().toISOString(),
    source: "synthetic",
    coaches: buildProfiles(syntheticSnapshot(), readEdits()),
  };
}

export type { ZohoAssignmentRow, ZohoStaffRow };
