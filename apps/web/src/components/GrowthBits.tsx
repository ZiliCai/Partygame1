import { getGrowthTitle, levelProgress, levelTier } from '@partygame/shared';

/** Small mark inside the chip from 赤金 on; the shape gets grander with the stage. */
function TierOrnament({ id }: { id: string }) {
  if (id === 'star') {
    return (
      <svg viewBox="0 0 12 12" className="lv-orn" aria-hidden="true">
        <path d="M6 0 7.3 4.7 12 6 7.3 7.3 6 12 4.7 7.3 0 6 4.7 4.7Z" fill="currentColor" />
      </svg>
    );
  }
  if (id === 'sun') {
    return (
      <svg viewBox="0 0 12 12" className="lv-orn" aria-hidden="true">
        <circle cx="6" cy="6" r="2.6" fill="currentColor" />
        <g stroke="currentColor" strokeWidth="1.1" strokeLinecap="round">
          <path d="M6 .6v1.6M6 9.8v1.6M.6 6h1.6M9.8 6h1.6M2.2 2.2l1.1 1.1M8.7 8.7l1.1 1.1M2.2 9.8l1.1-1.1M8.7 3.3l1.1-1.1" />
        </g>
      </svg>
    );
  }
  if (id === 'gold' || id === 'jade' || id === 'glaze') {
    return (
      <svg viewBox="0 0 12 12" className="lv-orn" aria-hidden="true">
        <path d="M6 .8 11.2 6 6 11.2.8 6Z" fill="currentColor" />
        {id !== 'gold' && <path d="M6 3.4 8.6 6 6 8.6 3.4 6Z" fill="#fff" opacity=".55" />}
      </svg>
    );
  }
  return null;
}

/**
 * The "Lv.N" mark. It is the level art itself: a plain wooden card at first,
 * then bronze, silver, gold, jade, glaze, starry night and finally a blazing sun.
 */
export function LevelBadge({
  level,
  size = 'sm',
  dim = false,
  className = '',
}: {
  level: number;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  dim?: boolean;
  className?: string;
}) {
  const tier = levelTier(level);
  return (
    <span className={`lv lv-${size} lv-${tier.id} ${dim ? 'lv-dim' : ''} ${className}`} title={`${tier.name} · Lv.${level}`}>
      <TierOrnament id={tier.id} />
      <span>Lv.{level}</span>
    </span>
  );
}

/** The worn title as a small tag; nothing when none is worn. */
export function TitleTag({ titleId, className = '' }: { titleId?: string | null; className?: string }) {
  const t = getGrowthTitle(titleId);
  if (!t) return null;
  return (
    <span
      className={`inline-flex items-center rounded-full bg-[#F3E8D2] text-[#8A5A16] px-1.5 py-px text-[10px] font-bold leading-tight ${className}`}
    >
      {t.name}
    </span>
  );
}

/** The level mark plus a bar to the next level. */
export function LevelBar({ xp, compact = false }: { xp: number; compact?: boolean }) {
  const p = levelProgress(xp);
  const tier = levelTier(p.level);
  const pct = Math.round(((xp - p.levelStart) / (p.nextLevelXp - p.levelStart)) * 100);
  return (
    <div className="flex items-center gap-2 min-w-0">
      <LevelBadge level={p.level} size={compact ? 'sm' : 'md'} />
      <div className="flex-1 min-w-0">
        <div className="h-1.5 rounded-full bg-[#EFE7D8] overflow-hidden">
          <div className="h-full rounded-full bg-gradient-to-r from-[#F59E0B] to-[#D97706]" style={{ width: `${pct}%` }} />
        </div>
        {!compact && (
          <p className="mt-0.5 text-[10px] text-[#786B5D] tabular-nums">
            {tier.name} · 经验 {xp} / {p.nextLevelXp}
          </p>
        )}
      </div>
    </div>
  );
}

/** Small level mark for seats and leaderboard rows. */
export function LevelTag({ level, className = '' }: { level?: number; className?: string }) {
  if (!level) return null;
  return <LevelBadge level={level} size="sm" className={className} />;
}
