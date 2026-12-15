import type { CoachDirectoryEntry, CoachProfile } from "@coach-quest/shared";
import { buildProfile, type ZohoAssignmentRow, type ZohoStaffRow } from "../zoho/mapZohoProfile";
import { withLocalEdits } from "./profileRepository";

const TOKEN_KEY = "coach-quest:access-token:v1";

/** `/api` unless the API lives on another origin (a deployed web build). */
const API_BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

export type AccessRole = "coach" | "admin";

interface ProfilePayload {
  role: AccessRole;
  generatedAt: string;
  staff: ZohoStaffRow;
  assignments: ZohoAssignmentRow[];
  art: { cartoon?: string; reference?: string } | null;
}

export class AccessError extends Error {}

/**
 * The coaCh's personal link carries `?t=`. Once seen it is kept, so refreshing
 * or reopening the app does not require the link again — but it is never put
 * anywhere in the bundle, and the profile it unlocks is fetched from the API.
 */
export function readAccessToken(search: string = window.location.search): string | null {
  const fromUrl = new URLSearchParams(search).get("t");
  if (fromUrl) {
    localStorage.setItem(TOKEN_KEY, fromUrl);
    return fromUrl;
  }
  return localStorage.getItem(TOKEN_KEY);
}

export function forgetAccessToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

/** Demo mode exists to review the UI; it never asks the API and never shows real people. */
export function demoMode(search: string = window.location.search): boolean {
  return new URLSearchParams(search).get("demo") === "1";
}

/** Art lives behind the gate too, so the browser is handed a URL, not a file path. */
function artUrl(token: string, name: string | undefined): string | null {
  if (!name) return null;
  return `${API_BASE}/api/art?token=${encodeURIComponent(token)}&name=${encodeURIComponent(name)}`;
}

async function getJson<T>(path: string, token: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}${path.includes("?") ? "&" : "?"}token=${encodeURIComponent(token)}`, {
      cache: "no-store",
    });
  } catch {
    throw new Error("The profile service is not reachable. Check your connection and try again.");
  }
  if (response.status === 401) throw new AccessError("That link is not valid. Ask MLH for a new one.");
  if (response.status === 403) throw new AccessError("That link does not have access to this view.");
  if (response.status === 503) throw new Error("The profile service has no data yet. Ask MLH to sync it and try again.");
  if (!response.ok) {
    throw new Error(
      response.status >= 500
        ? "The profile service is not answering right now. Try again in a moment."
        : `The profile service answered ${response.status}.`,
    );
  }
  return (await response.json()) as T;
}

function toProfile(token: string, payload: ProfilePayload): CoachProfile {
  return withLocalEdits(
    buildProfile({
      staff: payload.staff,
      assignments: payload.assignments,
      syncedAt: payload.generatedAt,
      cartoon: {
        cartoon: artUrl(token, payload.art?.cartoon) ?? undefined,
        reference: artUrl(token, payload.art?.reference) ?? undefined,
      },
    }),
  );
}

/** The one profile this link unlocks, plus whether that person also staffs coaChes. */
export async function loadSession(token: string): Promise<{ role: AccessRole; profile: CoachProfile; generatedAt: string }> {
  const payload = await getJson<ProfilePayload>("/api/session", token);
  return { role: payload.role === "admin" ? "admin" : "coach", profile: toProfile(token, payload), generatedAt: payload.generatedAt };
}

/** Admins only: names, league and staffing count for every coaCh. */
export async function loadDirectory(token: string): Promise<CoachDirectoryEntry[]> {
  const payload = await getJson<{ entries: CoachDirectoryEntry[] }>("/api/directory", token);
  return Array.isArray(payload.entries) ? payload.entries : [];
}

/** Admins only: one coaCh's full profile, fetched when they pick someone else. */
export async function loadCoachProfile(token: string, id: string): Promise<CoachProfile> {
  const payload = await getJson<ProfilePayload>(`/api/profile?id=${encodeURIComponent(id)}`, token);
  return toProfile(token, payload);
}
