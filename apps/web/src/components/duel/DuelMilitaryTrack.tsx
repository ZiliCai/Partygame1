import { Award, Shield } from 'lucide-react';
import { DUEL_TOKEN_BY_ID, duelMilitaryVP, type DuelView } from '@partygame/shared';
import { CoinIcon, ShieldIcon, TokenBadge } from './DuelPieces';

interface Props {
  view: DuelView;
}

const SLOTS = Array.from({ length: 19 }, (_, idx) => idx - 9); // -9 .. +9

export function DuelMilitaryTrack({ view }: Props) {
  const p0 = view.players[0];
  const p1 = view.players[1];

  return (
    <div className="rounded-2xl border border-[#E5DAC5] bg-white/95 px-3 py-2 space-y-1.5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
        <div className="flex shrink-0 items-center gap-1.5 font-bold text-[#2C241D]">
          <ShieldIcon size={15} />
          <span>军势</span>
        </div>
        <p className="order-3 basis-full text-[10.5px] text-[#786B5D] [overflow-wrap:anywhere] sm:order-none sm:basis-auto sm:flex-1 sm:min-w-0">
          {p0.nickname} 往右推、{p1.nickname} 往左推，推到对方底线直接获胜
        </p>
        <div className="flex flex-wrap justify-end items-center gap-x-2 text-[11px] font-bold">
          <span className="text-[#1D4ED8]">
            {p0.nickname} 军分 {duelMilitaryVP(view.milPos, 0)}
          </span>
          <span className="text-[#B91C1C]">
            {p1.nickname} 军分 {duelMilitaryVP(view.milPos, 1)}
          </span>
        </div>
      </div>

      {/* 19-Slot Track backed by painted military-track illustration */}
      <div className="duel-military-banner px-1.5 sm:px-3 py-1.5">
        <img
          src="/assets/duel/military-track.webp"
          alt="军势平衡轨底板"
          className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
        />
        <div className="relative grid grid-cols-[repeat(19,minmax(0,1fr))] gap-0.5 sm:gap-1 items-center">
          {SLOTS.map((pos) => {
            const active = view.milPos === pos;
            const isZero = pos === 0;
            const isCapital = Math.abs(pos) === 9;
            const isLoot = Math.abs(pos) === 3 || Math.abs(pos) === 6;
            return (
              <div
                key={pos}
                title={`军势 ${pos}`}
                className={`h-6 sm:h-7 rounded-md border flex flex-col items-center justify-center text-[9px] font-bold transition ${
                  active
                    ? 'border-[#B91C1C] bg-[#FEE2E2] text-[#991B1B] ring-2 ring-[#DC2626]/50 shadow-sm'
                    : isCapital
                      ? 'border-[#B91C1C]/70 bg-[#FEF2F2]/90 text-[#B91C1C]'
                      : isZero
                        ? 'border-[#92400E]/45 bg-white/85 text-[#2C241D]'
                        : isLoot
                          ? 'border-amber-400/80 bg-amber-50/85 text-amber-800'
                          : 'border-[#C8B89A]/60 bg-white/60 text-[#5C4F42]'
                }`}
              >
                {active ? (
                  <Shield size={13} className="fill-[#DC2626] text-[#991B1B]" />
                ) : isCapital ? (
                  <span>胜</span>
                ) : isLoot ? (
                  <CoinIcon size={10} />
                ) : isZero ? (
                  <span>0</span>
                ) : (
                  <span className="hidden sm:inline">{Math.abs(pos)}</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Public Progress Seals */}
      <div className="pt-1.5 border-t border-[#F0E8DA] flex items-center gap-1.5 flex-wrap">
        <div className="flex items-center gap-1 text-[11px] font-bold text-[#15803D]">
          <Award size={14} />
          <span>发展印记</span>
        </div>
        <div className="flex flex-wrap gap-1.5 flex-1">
          {view.publicTokens.length === 0 ? (
            <span className="text-[11px] text-[#8C7E6F]">公开印记已领完</span>
          ) : (
            view.publicTokens.map((id) => {
              const tok = DUEL_TOKEN_BY_ID.get(id);
              return (
                <span
                  key={id}
                  title={tok?.desc}
                  className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 py-0.5 pl-0.5 pr-2 text-[11px] font-bold text-emerald-900"
                >
                  <TokenBadge id={id} size={20} />
                  {tok?.name ?? id}
                </span>
              );
            })
          )}
        </div>
        <span className="text-[10px] text-[#786B5D] shrink-0">
          未翻印记：{view.reserveTokenCount} 枚
        </span>
      </div>
    </div>
  );
}
