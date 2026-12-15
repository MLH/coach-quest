import { useCallback, useEffect, useState } from "react";
import type { CoachProfile, CoachProfileEdits, CoachProfileSnapshot } from "@coach-quest/shared";
import { loadDemoSnapshot, saveCoachEdits } from "./profileRepository";
import { AccessError, demoMode, loadSessionProfile, readAccessToken } from "./session";

interface ProfileState {
  status: "locked" | "loading" | "ready" | "error";
  snapshot: CoachProfileSnapshot | null;
  error: string | null;
  /** True when the page is a single coaCh behind their personal link. */
  gated: boolean;
}

export interface CoachProfilesController extends ProfileState {
  updateCoach: (coachId: string, patch: CoachProfileEdits) => void;
}

/**
 * One coaCh, unlocked by the token in their link. There is no directory and no
 * bundled snapshot: without a valid link the app has nobody to show.
 */
export function useCoachProfiles(): CoachProfilesController {
  const [state, setState] = useState<ProfileState>({ status: "loading", snapshot: null, error: null, gated: true });

  useEffect(() => {
    let cancelled = false;
    const settle = (next: ProfileState) => {
      if (!cancelled) setState(next);
    };

    if (demoMode()) {
      settle({ status: "ready", snapshot: loadDemoSnapshot(), error: null, gated: false });
      return;
    }

    const token = readAccessToken();
    if (!token) {
      settle({ status: "locked", snapshot: null, error: null, gated: true });
      return;
    }

    loadSessionProfile(token)
      .then(({ profile, generatedAt }) =>
        settle({
          status: "ready",
          error: null,
          gated: true,
          snapshot: { generatedAt, source: "zoho", coaches: [profile] },
        }),
      )
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : "Could not load your profile.";
        settle({
          status: error instanceof AccessError ? "locked" : "error",
          snapshot: null,
          error: message,
          gated: true,
        });
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const updateCoach = useCallback((coachId: string, patch: CoachProfileEdits) => {
    saveCoachEdits(coachId, patch);
    setState((prev) => {
      if (!prev.snapshot) return prev;
      const coaches = prev.snapshot.coaches.map<CoachProfile>((coach) =>
        coach.id === coachId
          ? { ...coach, app: { ...coach.app, ...patch, updatedAt: new Date().toISOString() } }
          : coach,
      );
      return { ...prev, snapshot: { ...prev.snapshot, coaches } };
    });
  }, []);

  return { ...state, updateCoach };
}
