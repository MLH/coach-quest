import type { Achievement, CampaignSummary } from "../campaign";
import { MascotCompanion } from "./MascotCompanion";

const CONFETTI = Array.from({ length: 42 }, (_, index) => ({
  left: (index * 37) % 100,
  delay: (index % 14) * 0.12,
  duration: 2.4 + ((index * 7) % 18) / 10,
  tilt: (index * 23) % 360,
  colour: ["var(--mlh-yellow)", "var(--mlh-green)", "var(--mlh-blue)", "var(--mlh-purple)", "var(--mlh-orange)"][index % 5],
}));

interface CelebrationProps {
  summary: CampaignSummary;
  achievements: Achievement[];
  onClose: () => void;
}

/** The end of a month: what happened, what was earned, and a way back. */
export function Celebration({ summary, achievements, onClose }: CelebrationProps) {
  return (
    <div className="celebration" role="dialog" aria-modal="true" aria-label="Campaign cleared">
      <div className="celebration__confetti" aria-hidden="true">
        {CONFETTI.map((piece, index) => (
          <span
            key={index}
            className="confetti"
            style={{
              left: `${piece.left}%`,
              animationDelay: `${piece.delay}s`,
              animationDuration: `${piece.duration}s`,
              background: piece.colour,
              transform: `rotate(${piece.tilt}deg)`,
            }}
          />
        ))}
      </div>

      <div className="celebration__panel">
        <p className="celebration__eyebrow">MONTH COMPLETE</p>
        <h2 className="celebration__title">CAMPAIGN CLEARED!</h2>
        <MascotCompanion
          variant="celebrate"
          mood="celebrate"
          message={
            summary.eventsStaffed === summary.eventsTotal
              ? `All ${summary.eventsTotal} missions staffed and locked in — awesome work!`
              : `${summary.eventsTotal}/${summary.eventsTotal} missions cleared! Keep an eye on the open spots in Needs Attention.`
          }
        />

        <dl className="celebration__stats">
          <div>
            <dt>Missions approved</dt>
            <dd>
              {summary.eventsTotal}/{summary.eventsTotal}
            </dd>
          </div>
          <div>
            <dt>Missions fully staffed</dt>
            <dd>
              {summary.eventsStaffed}/{summary.eventsTotal}
            </dd>
          </div>
          <div>
            <dt>Training opportunities</dt>
            <dd>{summary.trainingOpportunities}</dd>
          </div>
          <div>
            <dt>Conflicts resolved</dt>
            <dd>{summary.conflictsResolved}</dd>
          </div>
          <div>
            <dt>XP earned</dt>
            <dd>{summary.xp}</dd>
          </div>
          <div>
            <dt>Time saved (estimate)</dt>
            <dd>~{summary.estimatedMinutesSaved} min</dd>
          </div>
        </dl>

        {achievements.length ? (
          <ul className="celebration__badges">
            {achievements.map((achievement) => (
              <li key={achievement.key} className="badge-tile">
                <span className="badge-tile__label">{achievement.label}</span>
                <span className="badge-tile__why">{achievement.description}</span>
              </li>
            ))}
          </ul>
        ) : null}

        {summary.eventsStaffed < summary.eventsTotal ? (
          <p className="celebration__caveat">
            {summary.eventsTotal - summary.eventsStaffed} mission(s) are approved but still short of a coaCh — they stay
            on the board as exceptions until someone is found.
          </p>
        ) : null}

        <p className="celebration__note">
          Time saved is a rough estimate of manually staffing a hackathon by hand, not a measurement.
        </p>

        <button type="button" className="btn btn--primary" onClick={onClose}>
          BACK TO MISSION CONTROL
        </button>
      </div>
    </div>
  );
}
