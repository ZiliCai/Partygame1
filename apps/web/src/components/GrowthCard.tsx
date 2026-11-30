import { Link } from 'react-router-dom';
import { ChevronRight, CircleCheck, Circle } from 'lucide-react';
import { BADGES, WEEKLY_GOALS, WEEKLY_GOAL_XP, levelForXp, type GrowthSummary } from '@partygame/shared';
import { ItemsList } from './GrowthItems';
import { BadgeArt } from './GrowthArt';

/** Weekly goals, the way to the weekly leaderboard, reward items and count badges. */
export function GrowthCard({ growth, items }: { growth: GrowthSummary; items: Partial<Record<string, number>> }) {
  const doneCount = growth.weekly.filter((w) => w.done).length;
  // Earned only; the rest wait on the badge page.
  const earned = BADGES.filter((b) => growth.badges.find((x) => x.id === b.id)?.earned);
  return (
    <section className="rounded-3xl bg-[#FFFDF9] border border-[#E7DFD1] p-4 shadow-xs mb-5">
      <div className="flex items-center justify-between mb-2.5">
        <h2 className="text-sm font-bold text-[#2C241D]">本周小目标</h2>
        <span className="text-[11px] font-semibold text-[#786B5D] tabular-nums">
          {doneCount}/{WEEKLY_GOALS.length} · 每项 +{WEEKLY_GOAL_XP} 经验
        </span>
      </div>
      <ul className="space-y-1.5">
        {WEEKLY_GOALS.map((g) => {
          const w = growth.weekly.find((x) => x.id === g.id);
          const done = !!w?.done;
          const Icon = done ? CircleCheck : Circle;
          return (
            <li key={g.id} className="flex items-center gap-2 text-xs">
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
      <p className="mt-2 text-[10px] text-[#8C7E6F]">每周一 0 点换新，至少 2 位真人的对局才算。</p>

      <Link
        to="/leaderboard"
        className="mt-3 flex items-center justify-between rounded-2xl bg-[#FAF6EE] border border-[#EFE7D8] px-3.5 py-2.5 text-xs font-semibold text-[#3B2F25] active:scale-[0.98] transition"
      >
        <span>本周桌友榜</span>
        <ChevronRight className="w-4 h-4 text-[#8C7E6F]" />
      </Link>

      <div className="mt-4">
        <ItemsList items={items} level={levelForXp(growth.xp)} />
      </div>

      <Link to="/profile/badges" className="flex items-center justify-between mt-4 mb-2.5">
        <h2 className="text-sm font-bold text-[#2C241D]">徽章</h2>
        <span className="flex items-center gap-0.5 text-[11px] font-semibold text-[#786B5D] tabular-nums">
          已获得 {earned.length}/{BADGES.length}
          <ChevronRight className="w-3.5 h-3.5" />
        </span>
      </Link>
      {earned.length === 0 ? (
        <Link
          to="/profile/badges"
          className="block rounded-2xl border border-dashed border-[#DCD2C2] bg-[#F7F3EC] px-3 py-4 text-center text-[11px] text-[#8C7E6F]"
        >
          还没有徽章，打完第一局就有一枚。点这里看全部 {BADGES.length} 枚。
        </Link>
      ) : (
        <div className="grid grid-cols-4 gap-x-2 gap-y-3">
          {earned.map((b) => (
            <Link key={b.id} to={`/profile/badges?b=${b.id}`} className="flex flex-col items-center gap-1">
              <BadgeArt id={b.id} earned size={52} />
              <span className="text-[11px] font-bold text-[#2C241D] leading-tight">{b.name}</span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
