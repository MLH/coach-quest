/** The campaign's month-at-a-glance: one ring for staffing, one bar for XP. */

interface ProgressRingProps {
  percent: number;
  label: string;
  caption: string;
}

const RADIUS = 54;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function ProgressRing({ percent, label, caption }: ProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = CIRCUMFERENCE - (clamped / 100) * CIRCUMFERENCE;
  return (
    <div className="ring" role="img" aria-label={`${label}: ${clamped} percent complete`}>
      <svg viewBox="0 0 132 132" className="ring__svg" aria-hidden="true">
        <circle className="ring__track" cx="66" cy="66" r={RADIUS} />
        <circle
          className="ring__fill"
          cx="66"
          cy="66"
          r={RADIUS}
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
        />
        {[25, 50, 75].map((tick) => {
          const angle = (tick / 100) * 2 * Math.PI - Math.PI / 2;
          return (
            <circle
              key={tick}
              className="ring__tick"
              cx={66 + RADIUS * Math.cos(angle)}
              cy={66 + RADIUS * Math.sin(angle)}
              r={2}
            />
          );
        })}
      </svg>
      <div className="ring__centre">
        <span className="ring__value">{clamped}%</span>
        <span className="ring__label">{label}</span>
      </div>
      <p className="ring__caption">{caption}</p>
    </div>
  );
}

interface XpBarProps {
  xp: number;
  level: number;
  title: string;
  into: number;
  needed: number;
  ratio: number;
  gained: number | null;
}

export function XpBar({ xp, level, title, into, needed, ratio, gained }: XpBarProps) {
  return (
    <div className="xp">
      <div className="xp__head">
        <span className="xp__rank">
          Lv.{level} <span className="xp__title">{title}</span>
        </span>
        <span className="xp__total">
          {xp} XP
          {gained ? <span key={xp} className="xp__gain">+{gained}</span> : null}
        </span>
      </div>
      <div
        className="xp__track"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={needed}
        aria-valuenow={into}
        aria-label="Experience"
      >
        <div className="xp__fill" style={{ width: `${Math.round(ratio * 100)}%` }} />
      </div>
      <p className="xp__caption">
        {into}/{needed} to the next rank
      </p>
    </div>
  );
}
