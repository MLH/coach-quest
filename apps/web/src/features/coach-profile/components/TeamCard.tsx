import type { StaffingRecord } from "@coach-quest/shared";
import { formatDateRange, shortLeague } from "../../../lib/format";

interface TeamCardProps {
  record: StaffingRecord;
  /** The coach's event number at the time: 1 for the first, N for the latest. */
  level: number;
}

export function TeamCard({ record, level }: TeamCardProps) {
  const moves = record.partners.slice(0, 2);
  return (
    <article className="team-card">
      <div className="team-card__art" aria-hidden>
        {shortLeague(record.league)}
        <span className="team-card__ball">Lv.{level}</span>
      </div>
      <div>
        <header className="team-card__head">
          <span className="team-card__name" title={record.eventName}>
            {record.eventName}
          </span>
        </header>
        <p className="team-card__met">
          {formatDateRange(record.startDate, record.endDate)}
          {record.hackathonType ? ` · ${record.hackathonType.replace(" Hackathon", "")}` : ""}
        </p>
        {moves.length > 0 ? (
          <ul className="moves">
            {moves.map((partner) => (
              <li key={partner} title={partner}>
                {partner}
              </li>
            ))}
          </ul>
        ) : null}
        <p className="team-card__item">{record.lead ? "⚑ Lead coaCh" : "🎒 coaCh"}</p>
      </div>
    </article>
  );
}
