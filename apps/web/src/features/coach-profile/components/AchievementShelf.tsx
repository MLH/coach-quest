import type { Achievement } from "@coach-quest/shared";
import { formatDate } from "../../../lib/format";

export function AchievementShelf({ achievements }: { achievements: Achievement[] }) {
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {achievements.map((badge) => {
        const earned = Boolean(badge.earnedAt);
        return (
          <li
            key={badge.key}
            title={badge.description}
            className={`rounded-xl border p-2.5 ${
              earned
                ? "border-mlh-purple/50 bg-mlh-purple/15"
                : "border-line/60 bg-mlh-navy/40 opacity-60"
            }`}
          >
            <div className="flex items-center gap-1.5">
              <span aria-hidden className="text-base">
                {earned ? "🏅" : "🔒"}
              </span>
              <span className={`text-xs font-bold ${earned ? "text-ink" : "text-ink-faint"}`}>{badge.label}</span>
            </div>
            <p className="mt-1 text-[11px] leading-snug text-ink-faint">
              {earned ? formatDate(badge.earnedAt) : badge.description}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
