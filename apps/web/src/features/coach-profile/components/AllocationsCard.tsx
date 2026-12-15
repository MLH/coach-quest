import type { CoachProfile } from "@coach-quest/shared";
import { TeamCard } from "./TeamCard";

const FEATURED = 6;

/**
 * The coaCh's own events, most recent first. It sits below the settings card
 * rather than inside the profile card: it is the record the settings feed, so it
 * reads after the answers rather than beside them.
 */
export function AllocationsCard({ profile }: { profile: CoachProfile }) {
  const history = profile.zoho.staffingHistory;
  const featured = history.slice(0, FEATURED);

  return (
    <section className="card" aria-label="Events staffed">
      <div>
        <p className="card__label">EVENTS STAFFED</p>
        <p className="card__hint">
          {history.length === 0
            ? "No events yet — the first allocation fills this list."
            : `${history.length} event${history.length === 1 ? "" : "s"} staffed, most recent first.`}
        </p>
      </div>
      {featured.length > 0 ? (
        <div className="team-grid">
          {featured.map((record, index) => (
            <TeamCard key={record.assignmentId} record={record} level={history.length - index} />
          ))}
        </div>
      ) : null}
    </section>
  );
}
