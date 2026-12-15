import type { CoachProfile } from "@coach-quest/shared";
import { buildProfile, type ZohoAssignmentRow, type ZohoStaffRow } from "../zoho/mapZohoProfile";
import { withLocalEdits } from "./profileRepository";

const TOKEN_KEY = "coach-quest:access-token:v1";

/** `/api` unless the API lives on another origin (a deployed web build). */
const API_BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

interface SessionPayload {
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

/**
 * The one profile this link unlocks. Nothing else comes back from the API, so
 * there is no directory to leak and no other coaCh's data on the wire.
 */
export async function loadSessionProfile(token: string): Promise<{ profile: CoachProfile; generatedAt: string }> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}/api/session?token=${encodeURIComponent(token)}`, { cache: "no-store" });
  } catch {
    throw new Error("The profile service is not reachable. Check your connection and try again.");
  }
  if (response.status === 401) throw new AccessError("That link is not valid. Ask MLH for a new one.");
  if (response.status === 503) throw new Error("The profile service has no data yet. Ask MLH to sync it and try again.");
  if (!response.ok) {
    throw new Error(
      response.status >= 500
        ? "The profile service is not answering right now. Try again in a moment."
        : `The profile service answered ${response.status}.`,
    );
  }

  const payload = (await response.json()) as SessionPayload;
  const profile = buildProfile({
    staff: payload.staff,
    assignments: payload.assignments,
    syncedAt: payload.generatedAt,
    cartoon: {
      cartoon: artUrl(token, payload.art?.cartoon) ?? undefined,
      reference: artUrl(token, payload.art?.reference) ?? undefined,
    },
  });

  return { profile: withLocalEdits(profile), generatedAt: payload.generatedAt };
}
