import { useMemo, useState, type CSSProperties } from 'react';
import {
  GROWTH_ITEMS,
  ITEM_FROM_LEVEL,
  ITEM_MAX_HOLD,
  TREAT_BONUS,
  type ConfettiBroadcast,
  type GrowthItemDef,
} from '@partygame/shared';
import { DetailSheet, ItemCardArt, ItemIcon } from './GrowthArt';

const COLORS = ['#D97706', '#F59E0B', '#C2410C', '#3F6B4A', '#2B5B9E', '#C2416B', '#FDE68A'];

/** Falling paper for everyone at the table, with who threw it. Purely visual; taps pass through. */
export function ConfettiOverlay({ bursts }: { bursts: ConfettiBroadcast[] }) {
  if (bursts.length === 0) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      {bursts.map((b) => (
        <Burst key={b.id} burst={b} />
      ))}
    </div>
  );
}

function Burst({ burst }: { burst: ConfettiBroadcast }) {
  // Fixed per burst so a re-render does not reshuffle the pieces mid-fall.
  const pieces = useMemo(
    () =>
      Array.from({ length: 56 }, (_, i) => ({
        left: Math.random() * 100,
        w: 6 + Math.random() * 6,
        h: 8 + Math.random() * 8,
        color: COLORS[i % COLORS.length],
        delay: Math.random() * 0.6,
        dur: 2.2 + Math.random() * 1.2,
        drift: (Math.random() - 0.5) * 160,
        spin: 360 + Math.random() * 540,
        round: i % 5 === 0,
      })),
    [],
  );
  return (
    <>
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti-piece"
          style={
            {
              left: `${p.left}%`,
              width: p.w,
              height: p.round ? p.w : p.h,
              background: p.color,
              borderRadius: p.round ? '50%' : 2,
              '--delay': `${p.delay}s`,
              '--dur': `${p.dur}s`,
              '--drift': `${p.drift}px`,
              '--spin': `${p.spin}deg`,
            } as CSSProperties
          }
        />
      ))}
      <div className="absolute left-1/2 top-24 -translate-x-1/2 animate-emote-float flex items-center gap-1.5 rounded-full bg-[#2C241D]/90 text-white px-3.5 py-1.5 shadow-lg text-xs font-medium max-w-[90vw]">
        <ItemIcon id="confetti" size={20} className="text-amber-300" />
        <span className="text-amber-200 [overflow-wrap:anywhere]">{burst.nickname}</span>
        <span className="shrink-0">放了彩带</span>
      </div>
    </>
  );
}

/** Waiting room: the host's treat card on this match, seen by everyone; the host can put it on or take it back. */
export function TreatBar({
  treat,
  isHost,
  cards,
  humans,
  onToggle,
}: {
  treat: { userId: string; nickname: string } | null | undefined;
  isHost: boolean;
  cards: number;
  humans: number;
  onToggle: (on: boolean) => void;
}) {
  const pct = Math.round(TREAT_BONUS * 100);
  if (treat) {
    return (
      <div className="flex items-center gap-2.5 rounded-2xl border border-[#F5C77A] bg-amber-50 px-3.5 py-2.5">
        <ItemIcon id="treat" size={34} className="text-[#D97706]" />
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold text-[#2C241D] [overflow-wrap:anywhere]">{treat.nickname} 请客</p>
          <p className="text-[11px] text-[#786B5D]">
            这局每位真人多拿 {pct}% 经验{humans < 2 ? '，至少 2 位真人才生效' : ''}
          </p>
        </div>
        {isHost && (
          <button
            type="button"
            onClick={() => onToggle(false)}
            className="shrink-0 rounded-xl border border-[#E7DFD1] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#574C41]"
          >
            收回
          </button>
        )}
      </div>
    );
  }
  if (!isHost || cards <= 0) return null;
  return (
    <button
      type="button"
      onClick={() => onToggle(true)}
      className="w-full flex items-center gap-2.5 rounded-2xl border border-dashed border-[#E0A100]/70 bg-[#FFF8E6] px-3.5 py-2.5 text-left active:scale-[0.98] transition"
    >
      <ItemIcon id="treat" size={34} className="text-[#B45309]" />
      <span className="flex-1 min-w-0">
        <span className="block text-xs font-bold text-[#8A5A16]">用一张请客卡（剩 {cards}）</span>
        <span className="block text-[11px] text-[#786B5D]">这局每位真人多拿 {pct}% 经验，打完才扣卡</span>
      </span>
    </button>
  );
}

/** Profile: the item cards the player holds, how many, and how to get more. Tap a card for details. */
export function ItemsList({ items, level }: { items: Partial<Record<string, number>>; level: number }) {
  const [open, setOpen] = useState<GrowthItemDef | null>(null);
  return (
    <div>
      <div className="flex items-center justify-between mb-2.5">
        <h2 className="text-sm font-bold text-[#2C241D]">道具卡</h2>
        <span className="text-[11px] font-semibold text-[#786B5D]">每种最多 {ITEM_MAX_HOLD} 张</span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {GROWTH_ITEMS.map((it) => {
          const n = items[it.id] ?? 0;
          return (
            <button
              key={it.id}
              type="button"
              onClick={() => setOpen(it)}
              className="relative flex flex-col items-center gap-1.5 rounded-2xl border border-[#EFE7D8] bg-[#FAF6EE] p-2 active:scale-[0.98] transition"
            >
              <ItemCardArt id={it.id} width={120} dim={n === 0} />
              <span className="text-xs font-bold text-[#2C241D]">{it.name}</span>
              <span
                className={`absolute right-2.5 top-2.5 rounded-full px-1.5 text-[11px] font-extrabold tabular-nums leading-[18px] ${
                  n > 0 ? 'bg-[#2C241D] text-[#FDE68A]' : 'bg-[#E9E1D3] text-[#8C7E6F]'
                }`}
              >
                ×{n}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[10px] text-[#8C7E6F]">
        {level < ITEM_FROM_LEVEL
          ? `Lv.${ITEM_FROM_LEVEL} 起，每升一级发一张，等级不封顶。`
          : '每升一级发一张，先补你手里少的那种；都满了就不发。'}
        不能送人，也不能换别的东西。
      </p>

      {open && (
        <DetailSheet onClose={() => setOpen(null)}>
          <div className="flex justify-center">
            <ItemCardArt id={open.id} width={210} dim={(items[open.id] ?? 0) === 0} />
          </div>
          <p className="mt-3 text-base font-extrabold text-[#2C241D]">{open.name}</p>
          <p className="mt-0.5 text-xs font-semibold text-[#8A5A16] tabular-nums">
            持有 {items[open.id] ?? 0} / {ITEM_MAX_HOLD}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-[#574C41]">{open.hint}</p>
          <p className="mt-2 text-[11px] text-[#8C7E6F]">Lv.{ITEM_FROM_LEVEL} 起每升一级发一张。</p>
        </DetailSheet>
      )}
    </div>
  );
}
