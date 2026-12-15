import { useEffect, useMemo, useState } from "react";
import type { CoachDirectoryEntry, CoachProfile } from "@coach-quest/shared";
import {
  ALLOCATION_STAGES,
  JOURNEY_CHECKLIST,
  eventPackProgress,
  eventPackStatusLabel,
  stagesCompleted,
} from "@coach-quest/shared";
import { readJourneyProgress, setJourneyProgress } from "./data/journeyProgress";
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

  /** The journey the map will draw first: the soonest event still ahead of them. */
  const next = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const upcoming = coach.zoho.staffingHistory
      .filter((record) => record.endDate >= today)
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
    if (upcoming.length) return upcoming[0];
    return coach.zoho.staffingHistory[0] ?? null;
  }, [coach]);

  const home = pointFor(coach.zoho.location.country, coach.zoho.location.region);
  // The event's own coordinates when the allocation import has them; otherwise the
  // country/state the hotel sits in.
  const destination = next
    ? (next.eventCoordinates ??
      pointFor(next.eventLocation.country, next.eventLocation.region))
    : null;
  const journeyKey = next ? `${coach.id}:${next.eventId}:${next.startDate}` : "";

  const [doneTasks, setDoneTasks] = useState<string[]>(() => (journeyKey ? readJourneyProgress(journeyKey) : []));

  useEffect(() => {
    setDoneTasks(journeyKey ? readJourneyProgress(journeyKey) : []);
  }, [journeyKey]);

  // What Zoho already knows closes stages before anyone touches the map: a booked
  // trip means the allocation was approved and the coaCh is staffed.
  const zohoDone = next
    ? stagesCompleted({ startDate: next.startDate, endDate: next.endDate, travelBooked: next.travelBooked ?? false })
    : [];

  const stageMilestones = ALLOCATION_STAGES.map((stage) => ({
    key: stage.key,
    label: stage.label,
    owner: "staff" as const,
    detail: zohoDone.includes(stage.key) ? "Closed from Zoho." : "MLH moves this stage.",
    done: zohoDone.includes(stage.key) || doneTasks.includes(stage.key),
  }));

  const milestoneList = [
    ...stageMilestones,
    ...JOURNEY_CHECKLIST.map((task) => ({
      ...task,
      // A booked trip implies the approvals MLH owns; nothing else closes them here.
      done: doneTasks.includes(task.key) || (task.owner === "staff" && next?.travelBooked === true),
    })),
  ];

  // The event pack ships separately, and its position comes from the shipments
  // Zoho holds: the status names it and the sync's own progress places it, so a
  // box that is three of five shipped sits further along than one that has not gone.
  const packStatus = next?.eventPack ?? "not_started";
  const pack = next
    ? {
        status: eventPackStatusLabel(packStatus),
        progress: next.eventPackProgress ?? eventPackProgress(packStatus),
        tracking: next.eventPackTracking ?? null,
      }
    : null;

  const toggleTask = (key: string) => {
    const nextDone = doneTasks.includes(key) ? doneTasks.filter((entry) => entry !== key) : [...doneTasks, key];
    setDoneTasks(nextDone);
    if (journeyKey) setJourneyProgress(journeyKey, nextDone);
  };

  const journey =
    home && destination && next
      ? {
          from: { lat: home.lat, lon: home.lon },
          to: { lat: destination.lat, lon: destination.lon },
          milestones: milestoneList,
          destination: next.eventName,
          pack,
        }
      : null;

  const stage = [...ALLOCATION_STAGES].reverse().find((entry) => zohoDone.includes(entry.key)) ?? ALLOCATION_STAGES[0];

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
        </aside>
      )}
      <main className="main">
        <WorldMap
          pins={pins}
          journey={journey}
          selectedId={coach.id}
          onSelect={directory ? onSelectCoach : undefined}
        />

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
                {formatDateRange(next.startDate, next.endDate)} ·{" "}
                {[next.eventLocation.city, next.eventLocation.region].filter(Boolean).join(", ") || "location not recorded"}{" "}
                · from {[coach.zoho.location.city, coach.zoho.location.region].filter(Boolean).join(", ") || "an unrecorded town"}
              </span>
            </div>
          ) : (
            <p className="card__note">No event on the books yet, so there is nowhere to travel to.</p>
          )}

          {next ? (
            <div>
              <p className="card__label">
                MILESTONES · {milestoneList.filter((task) => task.done).length}/{milestoneList.length} DONE · STAGE:{" "}
                {stage.label.toUpperCase()}
              </p>
              <ol className="quest">
                {milestoneList.map((task, index) => (
                  <li
                    key={task.key}
                    className={`quest__step${task.done ? " quest__step--done" : ""}${
                      !task.done && milestoneList.findIndex((entry) => !entry.done) === index ? " quest__step--next" : ""
                    }`}
                  >
                    {task.owner === "coach" ? (
                      <button
                        type="button"
                        className="quest__row"
                        aria-pressed={task.done}
                        aria-label={`${task.label}${task.done ? ", done — activate to undo" : ", not done — activate to mark done"}`}
                        onClick={() => toggleTask(task.key)}
                      >
                        <span className={`quest__tick${task.done ? " quest__tick--on" : ""}`} aria-hidden>
                          {task.done ? "★" : index + 1}
                        </span>
                        <span className="quest__label">
                          <span className="quest__name">{task.label}</span>
                          <span className="quest__kind">{task.detail}</span>
                        </span>
                        <span className="quest__action">{task.done ? "TAP TO UNDO" : "MARK DONE"}</span>
                      </button>
                    ) : (
                      <span className="quest__row quest__row--locked">
                        <span className="quest__tick" aria-hidden>
                          {task.done ? "★" : index + 1}
                        </span>
                        <span className="quest__label">
                          <span className="quest__name">{task.label}</span>
                          <span className="quest__kind">{task.detail}</span>
                        </span>
                        <span className="quest__action">MLH</span>
                      </span>
                    )}
                  </li>
                ))}
              </ol>
              <p className="card__note">
                A coaCh ticks their own tasks; MLH&apos;s are theirs to close. The aircraft steps from flag to flag as
                each one lands. Progress is kept in this browser until Core records an allocation&apos;s checklist,
                which is where it belongs.
              </p>
            </div>
          ) : null}

          {next ? (
            <div>
              <p className="card__label">EVENT PACK</p>
              <div className="pack">
                <p className="pack__status">{pack ? pack.status : "Not started"}</p>
                {pack?.tracking ? (
                  <p className="pack__tracking">
                    {pack.tracking.shipped}/{pack.tracking.shipments} shipped
                    {pack.tracking.carrier ? ` · ${pack.tracking.carrier}` : ""}
                    {pack.tracking.tracking.length ? ` · ${pack.tracking.tracking.join(", ")}` : ""}
                    {pack.tracking.shippedAt ? ` · out since ${pack.tracking.shippedAt}` : ""}
                  </p>
                ) : null}
                <p className="pack__hint">
                  The equipment for {next.eventName} ships from the MLH store to the venue on its own road, separately
                  from the coaCh.
                </p>
                <div className="pack-track" aria-hidden>
                  {[0, 1, 2, 3, 4].map((step) => (
                    <span
                      key={step}
                      className={`pack-track__step${pack && pack.progress * 4 >= step - 0.01 ? " pack-track__step--on" : ""}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </section>
      </main>
    </div>
  );
}
