import {
  DUEL_CARD_BY_ID,
  DUEL_COLOR_META,
  DUEL_RESOURCES,
  DUEL_TOKEN_BY_ID,
  DUEL_WONDER_BY_ID,
  duelFixedProduction,
  duelScienceSymbols,
  duelTotalWondersBuilt,
  duelWildcards,
  duelWonderCost,
  type DuelPlayerState,
  type DuelView,
} from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { CoinIcon, DuelText, ResourceIcon, ScienceIcon, TokenBadge, VpIcon, WonderArt, WonderCrownIcon } from './DuelPieces';

interface Props {
  view: DuelView;
  player: DuelPlayerState;
  opponent: DuelPlayerState;
  isTurn: boolean;
  isMe: boolean;
  selectedSlot: number | null;
  busy: boolean;
  onBuildWonder: (wonderId: string) => void;
}

export function DuelCityPanel({
  view,
  player,
  opponent,
  isTurn,
  isMe,
  selectedSlot,
  busy,
  onBuildWonder,
}: Props) {
  const prod = duelFixedProduction(player);
  const { rawWild, craftedWild } = duelWildcards(player);
  const syms = duelScienceSymbols(player);
  const totalWondersBuilt = duelTotalWondersBuilt(view.players);

  return (
    <div
      className={`rounded-2xl border bg-white/95 p-3 space-y-2.5 shadow-xs transition ${
        isTurn ? 'border-[#9A3412] ring-2 ring-[#9A3412]/20' : 'border-[#E5DAC5]'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <AvatarBadge seat={player.seatIndex} avatarId={player.avatarId} size="sm" />
          <span className="font-bold text-xs sm:text-sm text-[#2C241D] [overflow-wrap:anywhere]">
            {player.nickname}
          </span>
          {isMe && (
            <span className="rounded-full bg-[#2C241D] px-1.5 py-0.5 text-[10px] font-bold text-white shrink-0">
              我城
            </span>
          )}
          {isTurn && (
            <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900 shrink-0">
              行动中
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0 text-xs font-extrabold">
          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200 px-2 py-0.5 text-amber-900">
            <CoinIcon size={13} />
            {player.coins}
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-blue-50 border border-blue-200 px-2 py-0.5 text-blue-900">
            <VpIcon size={13} />
            {player.stats.vp}
          </span>
        </div>
      </div>

      {/* Resources & Science */}
      <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] bg-[#FAF6EE] rounded-xl px-2.5 py-1.5 border border-[#EDE4D3]">
        <div className="flex items-center gap-2 flex-wrap">
          {DUEL_RESOURCES.map((r) => (
            <span key={r} className="inline-flex items-center gap-0.5 font-bold text-[#2C241D]">
              <ResourceIcon res={r} size={13} />
              {prod[r]}
            </span>
          ))}
          {rawWild > 0 && <span className="text-[#78350F] font-bold">+任原料×{rawWild}</span>}
          {craftedWild > 0 && <span className="text-[#475569] font-bold">+任工艺×{craftedWild}</span>}
        </div>

        <div className="flex items-center gap-1">
          <span className="text-[10px] font-bold text-emerald-800">科研 {syms.length}/6</span>
          {syms.map((s) => (
            <ScienceIcon key={s} sym={s} size={13} />
          ))}
        </div>
      </div>

      {/* Progress Seals & Built Cards */}
      {(player.tokens.length > 0 || player.builtCards.length > 0) && (
        <div className="flex flex-wrap gap-1">
          {player.tokens.map((tid) => {
            const tok = DUEL_TOKEN_BY_ID.get(tid);
            return (
              <span
                key={tid}
                title={tok?.desc}
                className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 py-0.5 pl-0.5 pr-2 text-[10px] font-bold text-emerald-900"
              >
                <TokenBadge id={tid} size={20} />
                {tok?.name ?? tid}
              </span>
            );
          })}
          {player.builtCards.map((cid) => {
            const def = DUEL_CARD_BY_ID.get(cid);
            if (!def) return null;
            const clr = DUEL_COLOR_META[def.color];
            return (
              <span
                key={cid}
                style={{ backgroundColor: clr.bg, borderColor: clr.border, color: clr.color }}
                className="rounded-md border px-1.5 py-0.5 text-[10px] font-bold"
              >
                {def.name}
              </span>
            );
          })}
        </div>
      )}

      {/* 4 Monuments / Wonders */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px] font-bold text-[#5C4F42]">
          <span className="inline-flex items-center gap-1">
            <WonderCrownIcon size={13} /> 传世奇观（全局已建 {totalWondersBuilt}/7）
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {player.wonders.map((wState) => {
            const wDef = DUEL_WONDER_BY_ID.get(wState.id);
            if (!wDef) return null;
            const wCost = duelWonderCost(player, opponent, wDef);
            const canBuildThis =
              isMe &&
              isTurn &&
              view.phase === 'play' &&
              selectedSlot !== null &&
              !wState.built &&
              !wState.retired &&
              totalWondersBuilt < 7 &&
              player.coins >= wCost.cost;

            return (
              <div
                key={wState.id}
                className={`relative overflow-hidden rounded-xl border text-[10px] ${
                  wState.built
                    ? 'border-amber-500 bg-amber-50/90'
                    : wState.retired
                      ? 'border-slate-200 bg-slate-100 opacity-55'
                      : 'border-[#E5DAC5] bg-[#FAF7F0]'
                }`}
              >
                <div className="relative">
                  <WonderArt
                    id={wState.id}
                    className={`!aspect-[5/2] ${wState.retired ? 'grayscale opacity-50' : wState.built ? '' : 'saturate-[0.85]'}`}
                  />
                  {wState.built && (
                    <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-0.5 rounded-full bg-amber-500 px-1.5 py-px text-[9.5px] font-bold text-white shadow">
                      <WonderCrownIcon size={10} /> 已建成
                    </span>
                  )}
                </div>
                <div className="space-y-1 p-1.5">
                <div className="relative flex items-center justify-between gap-1 font-bold text-[#2C241D]">
                  <span className="min-w-0 leading-tight">{wDef.name}</span>
                  {wState.built ? (
                    <span className="text-amber-700 shrink-0">{wDef.vp ? `${wDef.vp} 分` : ''}</span>
                  ) : wState.retired ? (
                    <span className="text-slate-500 shrink-0">停工</span>
                  ) : (
                    <span className="text-[#78350F] shrink-0">${wCost.cost}</span>
                  )}
                </div>
                <p className="relative text-[9.5px] text-[#5C4F42] leading-snug pg-rt-flat"><DuelText text={wDef.summary} /></p>
                {canBuildThis && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onBuildWonder(wState.id)}
                    className="relative w-full py-1 rounded-lg bg-[#D97706] text-white font-bold text-[10px] hover:brightness-105 cursor-pointer"
                  >
                    筑造此奇观 (-${wCost.cost})
                  </button>
                )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
