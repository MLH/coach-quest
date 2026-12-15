import { useMemo, useState } from "react";
import type { CoachProfile, CoachProfileEdits } from "@coach-quest/shared";
import { CoachDirectory } from "./components/CoachDirectory";
import { TrainerCard } from "./components/TrainerCard";
import { ProfileSettings } from "./components/ProfileSettings";
import { AvailabilityCard } from "./components/AvailabilityCard";
import { formatRelative } from "../../lib/format";

interface CoachProfilePageProps {
  coaches: CoachProfile[];
  source: "zoho" | "synthetic";
  generatedAt: string;
  /** One coaCh behind their own link: no directory, no other people's cards. */
  gated?: boolean;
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

export function CoachProfilePage({ coaches, source, generatedAt, gated = false, onUpdateCoach }: CoachProfilePageProps) {
  const [selectedId, setSelectedId] = useState(() => defaultCoachId(coaches));
  const leagueOptions = useMemo(
    () => [...new Set(coaches.map((coach) => coach.zoho.league).filter(Boolean))],
    [coaches],
  );

  const coach = coaches.find((candidate) => candidate.id === selectedId) ?? coaches[0];
  if (!coach) {
    return <p className="empty">No coaCh profile was generated from Zoho.</p>;
  }

  return (
    <div className="screen">
      {gated ? (
        <aside className="rail">
          <div>
            <p className="rail__title">COACH QUEST</p>
            <p className="rail__meta">{coach.zoho.displayName}</p>
          </div>
          <p className="card__note">
            {source === "zoho" ? `Synced ${formatRelative(generatedAt)}` : "Preview data"} · your link only opens this
            profile
          </p>
        </aside>
      ) : (
        <CoachDirectory
          coaches={coaches}
          selectedId={coach.id}
          onSelect={setSelectedId}
          source={source}
          generatedAt={generatedAt}
        />
      )}
      <main className="main">
        <TrainerCard profile={coach} onPhoto={(photo) => onUpdateCoach(coach.id, { photo })} />
        <AvailabilityCard profile={coach} onSave={onUpdateCoach} />
        <ProfileSettings profile={coach} leagueOptions={leagueOptions} onSave={onUpdateCoach} />
      </main>
    </div>
  );
}
