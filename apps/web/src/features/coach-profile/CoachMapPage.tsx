import { useMemo } from "react";
import type { CoachDirectoryEntry, CoachProfile } from "@coach-quest/shared";
import { journeyCheckpoints } from "@coach-quest/shared";
import { WorldMap, type MapPin } from "./components/WorldMap";
import { CoachDirectory } from "./components/CoachDirectory";
import { RailNav, type CoachView } from "./components/RailNav";
import { pointFor, regionForCountry } from "../../lib/geo";
import { formatDateRange } from "../../lib/format";

interface CoachMapPageProps {
  coach: CoachProfile;
  directory: CoachDirectoryEntry[] | null;
  ownId: string | null;
  source: "zoho" | "synthetic";
  generatedAt: string;
  view: CoachView;
  onView: (view: CoachView) => void;
  onSelectCoach: (id: string) => void;
}

/**
 * The map's own page. The next layer here is the journey itself: a path from the
 * coaCh's home to their next event with tasks along it, which is why the page is
 * separate from the profile rather than a card inside it.
 */
export function CoachMapPage({
  coach,
  directory,
  ownId,
  source,
  generatedAt,
  view,
  onView,
  onSelectCoach,
}: CoachMapPageProps) {
  const pins: MapPin[] = useMemo(() => {
    const sources = directory?.length
      ? directory.map((entry) => ({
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

    return sources.flatMap((entry) => {
      const point = pointFor(entry.countryCode, entry.subdivision);
      if (!point) return [];
      return [
        {
          id: entry.id,
          name: entry.name,
          lat: point.lat,
          lon: point.lon,
          region: regionForCountry(entry.countryCode),
          mine: entry.id === ownId,
        },
      ];
    });
  }, [directory, coach, ownId]);

  const checkpoints = useMemo(() => journeyCheckpoints([]), []);

  /** The journey the map will draw first: the soonest event still ahead of them. */
  const next = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const upcoming = coach.zoho.staffingHistory
      .filter((record) => record.endDate >= today)
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
    if (upcoming.length) return upcoming[0];
    return coach.zoho.staffingHistory[0] ?? null;
  }, [coach]);

  return (
    <div className="screen">
      {directory ? (
        <CoachDirectory
          entries={directory}
          selectedId={coach.id}
          onSelect={onSelectCoach}
          source={source}
          generatedAt={generatedAt}
          nav={<RailNav view={view} onChange={onView} />}
        />
      ) : (
        <aside className="rail">
          <RailNav view={view} onChange={onView} />
          <div>
            <p className="rail__title">COACH QUEST</p>
            <p className="rail__meta">{coach.zoho.displayName}</p>
          </div>
        </aside>
      )}
      <main className="main">
        <WorldMap pins={pins} selectedId={coach.id} onSelect={directory ? onSelectCoach : undefined} />

        <section className="card" aria-label="Next journey">
          <div>
            <h2 className="card__title">NEXT JOURNEY</h2>
            <p className="card__hint">
              Where the route layer will start. The path from home to the event, and the tasks along it, come next.
            </p>
          </div>
          {next ? (
            <div className="info-row">
              <span className="info-row__label">{next.eventName}</span>
              <span className="info-row__value">
                {formatDateRange(next.startDate, next.endDate)} · from{" "}
                {[coach.zoho.location.city, coach.zoho.location.region].filter(Boolean).join(", ") || "an unrecorded town"}
              </span>
            </div>
          ) : (
            <p className="card__note">No event on the books yet, so there is nowhere to travel to.</p>
          )}

          <div>
            <p className="card__label">CHECKPOINTS ALONG THE WAY</p>
            <ol className="quest">
              {checkpoints.map((checkpoint, index) => (
                <li
                  key={checkpoint.key}
                  className={`quest__step${checkpoint.done ? " quest__step--done" : ""}${
                    !checkpoint.done && checkpoints.findIndex((step) => !step.done) === index ? " quest__step--next" : ""
                  }`}
                >
                  <span className="quest__mark" aria-hidden>
                    {checkpoint.done ? "★" : index + 1}
                  </span>
                  <span className="quest__label">{checkpoint.label}</span>
                  <span className="quest__kind">{checkpoint.kind === "stage" ? "stage" : "task"}</span>
                </li>
              ))}
            </ol>
            <p className="card__note">
              Read from the allocation lifecycle and the per-allocation checklist in the project plan. Progress lands
              here once Core records it; today every step starts unstarted.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
