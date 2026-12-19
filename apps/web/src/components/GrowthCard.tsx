import { Link } from 'react-router-dom';
import { CircleCheck, Circle } from 'lucide-react';
import { BADGES, WEEKLY_GOALS, WEEKLY_GOAL_XP, type GrowthSummary } from '@partygame/shared';
import { BadgeArt } from './GrowthArt';

export const goalsDone = (growth: GrowthSummary) => growth.weekly.filter((w) => w.done).length;
export const earnedBadges = (growth: GrowthSummary) =>
  BADGES.filter((b) => growth.badges.find((x) => x.id === b.id)?.earned);

/** This week's three goals. */
export function WeeklyGoals({ growth }: { growth: GrowthSummary }) {
  return (
    <>
      <ul className="space-y-1.5">
        {WEEKLY_GOALS.map((g) => {
          const w = growth.weekly.find((x) => x.id === g.id);
          const done = !!w?.done;
          const Icon = done ? CircleCheck : Circle;
          return (
            <li key={g.id} className="flex items-center gap-2 text-[13px]">
              <Icon className={`w-4 h-4 shrink-0 ${done ? 'text-emerald-600' : 'text-[#C9BCA8]'}`} />
              <span className={done ? 'text-[#786B5D] line-through decoration-[#C9BCA8]' : 'text-[#2C241D]'}>{g.text}</span>
              {!done && g.target > 1 && (
                <span className="ml-auto text-[11px] font-semibold text-[#8C7E6F] tabular-nums">
                  {Math.min(w?.progress ?? 0, g.target)}/{g.target}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[11px] text-[#8C7E6F]">
        每项 +{WEEKLY_GOAL_XP} 经验。每周一 0 点换新，至少 2 位真人的对局才算。
      </p>
    </>
  );
}

/** Badges earned so far; the rest wait on the badge page. */
export function EarnedBadges({ growth }: { growth: GrowthSummary }) {
  const earned = earnedBadges(growth);
  if (earned.length === 0)
    return (
      <Link
        to="/profile/badges"
        className="block rounded-2xl border border-dashed border-[#DCD2C2] bg-[#F7F3EC] px-3 py-4 text-center text-[12px] text-[#8C7E6F]"
      >
        还没有徽章，打完第一局就有一枚。点这里看全部 {BADGES.length} 枚。
      </Link>
    );
  return (
    <>
      <div className="grid grid-cols-4 sm:grid-cols-6 gap-x-2 gap-y-3">
        {earned.map((b) => (
          <Link key={b.id} to={`/profile/badges?b=${b.id}`} className="flex flex-col items-center gap-1">
            <BadgeArt id={b.id} earned size={50} />
            <span className="text-[11px] font-bold text-[#2C241D] leading-tight">{b.name}</span>
          </Link>
        ))}
      </div>
      <Link to="/profile/badges" className="me-more">
        看全部 {BADGES.length} 枚和获得条件
      </Link>
    </>
  );
}
