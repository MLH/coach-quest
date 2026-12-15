import { useMemo } from "react";
import type { CoachDirectoryEntry, CoachProfile, CoachProfileEdits } from "@coach-quest/shared";
import { CoachDirectory } from "./components/CoachDirectory";
import { TrainerCard } from "./components/TrainerCard";
import { ProfileSettings } from "./components/ProfileSettings";
import { AvailabilityCard } from "./components/AvailabilityCard";
import { formatRelative } from "../../lib/format";
import { RailNav, type CoachView } from "./components/RailNav";

interface CoachProfilePageProps {
  coach: CoachProfile;
  directory: CoachDirectoryEntry[] | null;
  /** The link holder's own record. An admin browsing someone else is read-only. */
  ownId: string | null;
  source: "zoho" | "synthetic";
  generatedAt: string;
  view: CoachView;
  onView: (view: CoachView) => void;
  onSelectCoach: (id: string) => void;
  onUpdateCoach: (coachId: string, patch: CoachProfileEdits) => void;
}

export function CoachProfilePage({
  coach,
  directory,
  ownId,
  source,
  generatedAt,
  view,
  onView,
  onSelectCoach,
  onUpdateCoach,
}: CoachProfilePageProps) {
  const leagueOptions = useMemo(
    () => [...new Set([...(directory ?? []).map((entry) => entry.league), coach.zoho.league].filter(Boolean))],
    [directory, coach.zoho.league],
  );
  const editable = ownId === null || coach.id === ownId;

  return (
    <div className="screen">
      {directory ? (
        <CoachDirectory
          entries={directory}
          selectedId={coach.id}
          onSelect={onSelectCoach}
          source={source}
          generatedAt={generatedAt}
          nav={<RailNav view={view} onChange={onView} showAllocation={directory !== null} />}
        />
      ) : (
        <aside className="rail">
          <RailNav view={view} onChange={onView} showAllocation={directory !== null} />
          <div>
            <p className="rail__title">COACH QUEST</p>
            <p className="rail__meta">{coach.zoho.displayName}</p>
          </div>
          <p className="card__note">
            {source === "zoho" ? `Synced ${formatRelative(generatedAt)}` : "Preview data"} · your link only opens this
            profile
          </p>
        </aside>
      )}
      <main className="main">
        <TrainerCard profile={coach} onPhoto={(photo) => onUpdateCoach(coach.id, { photo })} />
        {editable ? (
          <>
            {/* The settings come first: skills, licence and preferences are what
                the allocation engine reads, so they are answered before the
                coaCh says which weekends they are free. */}
            <ProfileSettings profile={coach} leagueOptions={leagueOptions} onSave={onUpdateCoach} />
            <AvailabilityCard profile={coach} onSave={onUpdateCoach} />
          </>
        ) : (
          <section className="card" aria-label="Read-only">
            <p className="card__hint">
              You are viewing {coach.zoho.displayName}&rsquo;s card as a Full Time MLHer. Their settings and availability
              are theirs to change.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}
