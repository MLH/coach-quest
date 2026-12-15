import { useCallback, useEffect, useState } from "react";
import type { CoachProfile, CoachProfileEdits, CoachProfileSnapshot } from "@coach-quest/shared";
import { loadSnapshot, saveCoachEdits } from "./profileRepository";

interface ProfileState {
  status: "loading" | "ready" | "error";
  snapshot: CoachProfileSnapshot | null;
  error: string | null;
}

export interface CoachProfilesController extends ProfileState {
  updateCoach: (coachId: string, patch: CoachProfileEdits) => void;
}

/**
 * Generated profiles as published by the Zoho sync, with the coach's local edits
 * folded in. Edits are optimistic: the UI updates immediately and the patch is
 * written to the local store, which `apps/api` replaces later.
 */
export function useCoachProfiles(): CoachProfilesController {
  const [state, setState] = useState<ProfileState>({ status: "loading", snapshot: null, error: null });

  useEffect(() => {
    let cancelled = false;
    loadSnapshot()
      .then((snapshot) => {
        if (cancelled) return;
        setState({ status: "ready", snapshot, error: null });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setState({ status: "error", snapshot: null, error: error instanceof Error ? error.message : "Could not load profiles" });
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
