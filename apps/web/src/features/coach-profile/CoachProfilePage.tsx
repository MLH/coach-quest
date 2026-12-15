import { useMemo, useState } from "react";
import type { CoachProfile, CoachProfileEdits } from "@coach-quest/shared";
import { CoachDirectory } from "./components/CoachDirectory";
import { TrainerCard } from "./components/TrainerCard";
import { ProfileSettings } from "./components/ProfileSettings";
import { AvailabilityCard } from "./components/AvailabilityCard";

interface CoachProfilePageProps {
  coaches: CoachProfile[];
  source: "zoho" | "synthetic";
  generatedAt: string;
  onUpdateCoach: (coachId: string, patch: CoachProfileEdits) => void;
}

/** Land on the coaCh with the most staffing history, so the card is populated. */
function defaultCoachId(coaches: CoachProfile[]): string {
  return (
    coaches.reduce<CoachProfile | null>(
      (best, coach) => (!best || coach.zoho.metrics.assignments > best.zoho.metrics.assignments ? coach : best),
      null,
    )?.id ?? ""
  );
}

export function CoachProfilePage({ coaches, source, generatedAt, onUpdateCoach }: CoachProfilePageProps) {
  const [selectedId, setSelectedId] = useState(() => defaultCoachId(coaches));
  const leagueOptions = useMemo(
    () => [...new Set(coaches.map((coach) => coach.zoho.league).filter(Boolean))],
    [coaches],
  );

  const coach = coaches.find((candidate) => candidate.id === selectedId) ?? coaches[0];
  if (!coach) {
    return <p className="empty">No coaCh profiles were generated from Zoho.</p>;
  }

  return (
    <div className="screen">
      <CoachDirectory
        coaches={coaches}
        selectedId={coach.id}
        onSelect={setSelectedId}
        source={source}
        generatedAt={generatedAt}
      />
      <main className="main">
        <TrainerCard profile={coach} onPhoto={(photo) => onUpdateCoach(coach.id, { photo })} />
        <AvailabilityCard profile={coach} onSave={onUpdateCoach} />
        <ProfileSettings profile={coach} leagueOptions={leagueOptions} onSave={onUpdateCoach} />
      </main>
    </div>
  );
}
