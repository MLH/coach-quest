import { useMemo } from "react";
import type { CoachDirectoryEntry, CoachProfile, CoachProfileEdits } from "@coach-quest/shared";
import { CoachDirectory } from "./components/CoachDirectory";
import { TrainerCard } from "./components/TrainerCard";
import { ProfileSettings } from "./components/ProfileSettings";
import { AvailabilityCard } from "./components/AvailabilityCard";
import { formatRelative } from "../../lib/format";
import { WorldMap, type MapPin } from "./components/WorldMap";
import { pointFor, regionForCountry } from "../../lib/geo";

interface CoachProfilePageProps {
  coach: CoachProfile;
  directory: CoachDirectoryEntry[] | null;
  /** The link holder's own record. An admin browsing someone else is read-only. */
  ownId: string | null;
  source: "zoho" | "synthetic";
  generatedAt: string;
  onSelectCoach: (id: string) => void;
  onUpdateCoach: (coachId: string, patch: CoachProfileEdits) => void;
}

export function CoachProfilePage({
  coach,
  directory,
  ownId,
  source,
  generatedAt,
  onSelectCoach,
  onUpdateCoach,
}: CoachProfilePageProps) {
  const leagueOptions = useMemo(
    () => [...new Set([...(directory ?? []).map((entry) => entry.league), coach.zoho.league].filter(Boolean))],
    [directory, coach.zoho.league],
  );
  const editable = ownId === null || coach.id === ownId;

  const pins: MapPin[] = useMemo(() => {
    const sources = (directory ?? []).length
      ? (directory ?? []).map((entry) => ({
          id: entry.id,
          name: entry.displayName,
          countryCode: entry.countryCode,
          subdivision: entry.subdivision,
        }))
      : [
          {
            id: coach.id,
            name: coach.zoho.displayName,
            countryCode: coach.zoho.location.country,
            subdivision: coach.zoho.location.region,
          },
        ];

    return sources.flatMap((source) => {
      const point = pointFor(source.countryCode, source.subdivision);
      if (!point) return [];
      return [
        {
          id: source.id,
          name: source.name,
          lat: point.lat,
          lon: point.lon,
          region: regionForCountry(source.countryCode),
          mine: source.id === ownId,
        },
      ];
    });
  }, [directory, coach, ownId]);

  return (
    <div className="screen">
      {directory ? (
        <CoachDirectory
          entries={directory}
          selectedId={coach.id}
          onSelect={onSelectCoach}
          source={source}
          generatedAt={generatedAt}
        />
      ) : (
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
      )}
      <main className="main">
        <TrainerCard profile={coach} onPhoto={(photo) => onUpdateCoach(coach.id, { photo })} />
        <WorldMap
          pins={pins}
          selectedId={coach.id}
          onSelect={directory ? onSelectCoach : undefined}
        />
        {editable ? (
          <>
            <AvailabilityCard profile={coach} onSave={onUpdateCoach} />
            <ProfileSettings profile={coach} leagueOptions={leagueOptions} onSave={onUpdateCoach} />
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
