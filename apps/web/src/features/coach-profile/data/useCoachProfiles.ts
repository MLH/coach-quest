import { useCallback, useEffect, useState } from "react";
import type { CoachDirectoryEntry, CoachProfile, CoachProfileEdits } from "@coach-quest/shared";
import { loadDemoSnapshot, saveCoachEdits } from "./profileRepository";
import { AccessError, demoMode, loadCoachProfile, loadDirectory, loadSession, readAccessToken, type AccessRole } from "./session";

interface ProfileState {
  status: "locked" | "loading" | "ready" | "error";
  role: AccessRole | null;
  /** The profile on screen: the link holder's own, or the one an admin picked. */
  coach: CoachProfile | null;
  /** Admins only; null for a coaCh, who has nobody to browse. */
  directory: CoachDirectoryEntry[] | null;
  source: "zoho" | "synthetic";
  generatedAt: string;
  error: string | null;
  /** True when the page is a single coaCh behind their personal link. */
  gated: boolean;
  /** The link holder's own record, so an admin browsing another card stays read-only. */
  ownId: string | null;
}

export interface CoachProfilesController extends ProfileState {
  selectCoach: (id: string) => void;
  updateCoach: (coachId: string, patch: CoachProfileEdits) => void;
}

const initial: ProfileState = {
  status: "loading",
  role: null,
  coach: null,
  directory: null,
  source: "zoho",
  generatedAt: "",
  error: null,
  gated: true,
  ownId: null,
};

/**
 * One coaCh unlocked by the token in their link, or — for a Full Time MLHer —
 * the whole directory. Nothing is bundled: without a valid link the app has
 * nobody to show.
 */
/** The synthetic set, kept so the review build can switch cards without an API. */
let demoCoaches: CoachProfile[] = [];

export function useCoachProfiles(): CoachProfilesController {
  const [state, setState] = useState<ProfileState>(initial);

  useEffect(() => {
    let cancelled = false;
    const settle = (next: ProfileState) => {
      if (!cancelled) setState(next);
    };

    if (demoMode()) {
      const snapshot = loadDemoSnapshot();
      const first =
        snapshot.coaches.reduce<CoachProfile | null>(
          (best, coach) => (!best || coach.zoho.metrics.assignments > best.zoho.metrics.assignments ? coach : best),
          null,
        ) ?? null;
      settle({
        ...initial,
        status: "ready",
        role: "admin",
        coach: first,
        directory: snapshot.coaches.map((coach) => ({
          id: coach.id,
          displayName: coach.zoho.displayName,
          preferredName: coach.zoho.preferredName,
          league: coach.zoho.league,
          assignments: coach.zoho.metrics.assignments,
          countryCode: coach.zoho.location.country,
          subdivision: coach.zoho.location.region,
        })),
        source: "synthetic",
        generatedAt: snapshot.generatedAt,
        gated: false,
        ownId: first?.id ?? null,
      });
      demoCoaches = snapshot.coaches;
      return;
    }

    const token = readAccessToken();
    if (!token) {
      settle({ ...initial, status: "locked" });
      return;
    }

    Promise.all([loadSession(token), loadDirectory(token).catch(() => null)])
      .then(([session, directory]) =>
        settle({
          ...initial,
          status: "ready",
          role: session.role,
          coach: session.profile,
          directory,
          generatedAt: session.generatedAt,
          gated: session.role !== "admin",
          ownId: session.profile.id,
        }),
      )
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : "Could not load your profile.";
        settle({
          ...initial,
          status: error instanceof AccessError ? "locked" : "error",
          error: message,
        });
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const selectCoach = useCallback((id: string) => {
    const demo = demoCoaches.find((coach) => coach.id === id);
    if (demo) {
      setState((prev) => ({ ...prev, coach: demo }));
      return;
    }
    const token = readAccessToken();
    if (!token) return;
    void loadCoachProfile(token, id)
      .then((coach) => setState((prev) => (prev.role === "admin" ? { ...prev, coach } : prev)))
      .catch(() => setState((prev) => ({ ...prev, error: "Could not open that coaCh." })));
  }, []);

  const updateCoach = useCallback((coachId: string, patch: CoachProfileEdits) => {
    saveCoachEdits(coachId, patch);
    setState((prev) => {
      if (!prev.coach || prev.coach.id !== coachId) return prev;
      return { ...prev, coach: { ...prev.coach, app: { ...prev.coach.app, ...patch, updatedAt: new Date().toISOString() } } };
    });
  }, []);

  return { ...state, selectCoach, updateCoach };
}
