import { useMemo, useState, type CSSProperties } from 'react';
import {
  GROWTH_ITEMS,
  TREAT_BONUS,
  type ConfettiBroadcast,
  type GrowthItemDef,
} from '@partygame/shared';
import { DetailSheet, ItemCardArt, ItemIcon } from './GrowthArt';
import { CoinIcon, ShopSheet } from './Pranks';

const COLORS = ['#D97706', '#F59E0B', '#C2410C', '#3F6B4A', '#2B5B9E', '#C2416B', '#FDE68A'];

/** Falling paper for everyone at the table, with who threw it. Purely visual; taps pass through. */
export function ConfettiOverlay({ bursts }: { bursts: ConfettiBroadcast[] }) {
  if (bursts.length === 0) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-[66] overflow-hidden">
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

/** Profile: coins, the things held, and the way into the shop. Tap a row for what it does. */
export function ItemsList({
  items,
  coins,
  heading = true,
}: {
  items: Partial<Record<string, number>>;
  coins: number;
  heading?: boolean;
}) {
  const [open, setOpen] = useState<GrowthItemDef | null>(null);
  const [shop, setShop] = useState(false);
  return (
    <div>
      <div className={'flex items-center mb-2 ' + (heading ? 'justify-between' : 'justify-end')}>
        {heading && <h2 className="text-sm font-bold text-[#2C241D]">道具</h2>}
        <div className="flex items-center gap-1.5">
          <span className="flex items-center gap-1 rounded-full bg-[#2C241D] px-2 py-0.5 text-xs font-extrabold tabular-nums text-[#FDE68A]">
            <CoinIcon size={15} />
            {coins}
          </span>
          <button
            type="button"
            onClick={() => setShop(true)}
            className="rounded-full bg-[#D97706] px-2.5 py-0.5 text-xs font-bold text-white active:scale-95 transition"
          >
            商店
          </button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {GROWTH_ITEMS.map((it) => {
          const n = items[it.id] ?? 0;
          return (
            <button
              key={it.id}
              type="button"
              onClick={() => setOpen(it)}
              className="flex min-h-11 items-center gap-2 rounded-xl border border-[#EFE7D8] bg-[#FAF6EE] px-2 py-1.5 text-left active:scale-[0.98] transition"
            >
              <ItemIcon id={it.id} size={28} className={n === 0 ? 'grayscale opacity-50' : ''} />
              <span className={`flex-1 min-w-0 text-xs font-bold leading-tight ${n === 0 ? 'text-[#8C7E6F]' : 'text-[#2C241D]'}`}>
                {it.name}
              </span>
              <span
                className={`shrink-0 rounded-full px-1.5 text-[11px] font-extrabold tabular-nums leading-[18px] ${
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
        对局里点对手的头像就能扔。金币靠玩拿：打完一局、赢一局、升级、完成每周小目标都会给，不能充值、不能送人。
      </p>

      {open && (
        <DetailSheet onClose={() => setOpen(null)}>
          <div className="flex justify-center">
            <ItemCardArt id={open.id} width={200} />
          </div>
          <p className="mt-3 text-base font-extrabold text-[#2C241D]">{open.name}</p>
          <p className="mt-1 flex items-center justify-center gap-1.5 text-[11px] font-semibold">
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[#8A5A16]">{open.when}</span>
            <span className={`rounded-full px-2 py-0.5 tabular-nums ${(items[open.id] ?? 0) > 0 ? 'bg-[#2C241D] text-[#FDE68A]' : 'bg-[#E9E1D3] text-[#786B5D]'}`}>
              {(items[open.id] ?? 0) > 0 ? `有 ${items[open.id]} 个` : '还没有'}
            </span>
          </p>
          <p className="mt-2.5 text-xs leading-relaxed text-[#574C41]">{open.hint}</p>
          <p className="mt-2 flex items-center justify-center gap-1 text-[11px] font-semibold text-[#8A5A16]">
            商店 <CoinIcon size={14} />
            {open.price} 买 {open.pack} 个
          </p>
        </DetailSheet>
      )}
      {shop && <ShopSheet onClose={() => setShop(false)} />}
    </div>
  );
}
