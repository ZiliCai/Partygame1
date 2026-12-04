import { useState, type ReactNode } from 'react';
import { Apple, Award, CookingPot, Egg, Flag, Flower2, Footprints, HandPlatter, PartyPopper, Wine, X, type LucideIcon } from 'lucide-react';
import { BADGES, badgeArt, itemArt, type BadgeRarity, type GrowthItemId } from '@partygame/shared';

/** Fallback icons while an item's painting is missing. */
export const ITEM_ICON: Record<GrowthItemId, LucideIcon> = {
  treat: HandPlatter,
  confetti: PartyPopper,
  champagne: Wine,
  pot: CookingPot,
  pennant: Flag,
  tomato: Apple,
  egg: Egg,
  slipper: Footprints,
  flower: Flower2,
};

/** Centered details card over a dimmed page; tap outside or the cross to close. */
export function DetailSheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-6" onClick={onClose}>
      <div
        role="dialog"
        className="relative w-full max-w-xs rounded-3xl bg-[#FFFDF9] border border-[#E7DFD1] p-5 shadow-2xl text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          aria-label="关闭"
          onClick={onClose}
          className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-[#F3EDE3] text-[#786B5D]"
        >
          <X className="w-4 h-4" />
        </button>
        {children}
      </div>
    </div>
  );
}

/** An image that falls back to `fallback` if the file is missing or broken. */
function ArtImg({ src, size, className = '', fallback }: { src: string; size: number; className?: string; fallback: ReactNode }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <>{fallback}</>;
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      onError={() => setFailed(true)}
      className={`shrink-0 object-contain ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

export const RARITY_COLOR: Readonly<Record<BadgeRarity, string>> = {
  bronze: '#B87333',
  silver: '#A8B0BA',
  gold: '#D4A017',
};

/** Badge painting; unearned badges are drawn grey. */
export function BadgeArt({ id, earned, size }: { id: string; earned: boolean; size: number }) {
  const rarity = BADGES.find((b) => b.id === id)?.rarity ?? 'bronze';
  const dim = earned ? '' : 'grayscale opacity-45';
  return (
    <ArtImg
      src={badgeArt(id)}
      size={size}
      className={dim}
      fallback={
        <span
          className={`grid shrink-0 place-items-center rounded-full bg-[#FBF3E2] ${dim}`}
          style={{ width: size, height: size, border: `${Math.max(2, size * 0.06)}px solid ${RARITY_COLOR[rarity]}` }}
        >
          <Award style={{ width: size * 0.45, height: size * 0.45, color: RARITY_COLOR[rarity] }} />
        </span>
      }
    />
  );
}

/** Small painted icon of an item, for buttons and bars. */
export function ItemIcon({ id, size, className = '' }: { id: GrowthItemId; size: number; className?: string }) {
  const Icon = ITEM_ICON[id];
  return (
    <ArtImg
      src={itemArt(id, 'icon')}
      size={size}
      className={className}
      fallback={<Icon className={`shrink-0 ${className}`} style={{ width: size * 0.7, height: size * 0.7 }} />}
    />
  );
}

/** The item's card painting (3:4). */
export function ItemCardArt({ id, width, dim = false }: { id: GrowthItemId; width: number; dim?: boolean }) {
  const [failed, setFailed] = useState(false);
  const Icon = ITEM_ICON[id];
  const h = Math.round((width * 4) / 3);
  const cls = dim ? 'grayscale opacity-50' : '';
  // Throwables without a painted card: the icon on a plain card.
  if (itemArt(id, 'card').startsWith('/assets/throw/')) {
    return (
      <span className={`grid place-items-center rounded-xl border-2 border-[#D97706] bg-[#FBF3E2] ${cls}`} style={{ width, height: h }}>
        <ItemIcon id={id} size={Math.round(width * 0.62)} />
      </span>
    );
  }
  if (failed) {
    return (
      <span
        className={`grid place-items-center rounded-xl border-2 border-[#D97706] bg-[#FBF3E2] ${cls}`}
        style={{ width, height: h }}
      >
        <Icon className="text-[#D97706]" style={{ width: width * 0.4, height: width * 0.4 }} />
      </span>
    );
  }
  return (
    <img
      src={itemArt(id, 'card')}
      alt=""
      draggable={false}
      onError={() => setFailed(true)}
      className={`rounded-xl object-cover shadow-sm ${cls}`}
      style={{ width, height: h }}
    />
  );
}
