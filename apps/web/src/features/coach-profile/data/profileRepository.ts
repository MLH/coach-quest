import type { CoachAppState, CoachProfile, CoachProfileEdits, CoachProfileSnapshot } from "@coach-quest/shared";
import { buildProfile, type ZohoAssignmentRow, type ZohoAvailabilityRow, type ZohoStaffRow } from "../zoho/mapZohoProfile";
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
 * `app` half is stored, so a Zoho-owned field can never be shadowed by a stale
 * local copy.
 */
export function saveCoachEdits(coachId: string, patch: CoachProfileEdits): CoachProfileEdits {
  const edits = readEdits();
  const merged = { ...edits[coachId], ...patch };
  edits[coachId] = merged;
  writeEdits(edits);
  return merged;
}

export function readCoachEdits(coachId: string): CoachProfileEdits {
  return readEdits()[coachId] ?? {};
}

function groupBy<T>(rows: T[], key: (row: T) => string | undefined): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const row of rows) {
    const k = key(row);
    if (!k) continue;
    const list = out.get(k);
    if (list) list.push(row);
    else out.set(k, [row]);
  }
  return out;
}

export function buildProfiles(snapshot: ZohoSyncSnapshot, edits: EditsByCoach): CoachProfile[] {
  const assignmentsByStaff = groupBy<ZohoAssignmentRow>(snapshot.assignments, (a) => a.Staff?.ID);
  const availabilityByStaff = groupBy<ZohoAvailabilityRow>(snapshot.availability, (a) => a.Staff?.ID);
  // A sync records what the report returned; a synthetic run reports every field.
  const reportedFields = snapshot.staffFields ? new Set(snapshot.staffFields) : undefined;

  return snapshot.staff
    .map((staff) => {
      const profile = buildProfile({
        staff,
        assignments: assignmentsByStaff.get(staff.ID) ?? [],
        availability: availabilityByStaff.get(staff.ID) ?? [],
        syncedAt: snapshot.generatedAt,
        reportedFields,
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
    reports: { staff: "synthetic", assignments: "synthetic", availability: "synthetic" },
    staffFields: [...new Set(data.staff.flatMap((row) => Object.keys(row)))],
    ...data,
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
    // Fall through to synthetic data; a missing snapshot is the normal case.
  }
  return {
    generatedAt: new Date().toISOString(),
    source: "synthetic",
    coaches: buildProfiles(syntheticSnapshot(), readEdits()),
  };
}

export type { ZohoAssignmentRow, ZohoAvailabilityRow, ZohoStaffRow };
