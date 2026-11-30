import { Lock } from 'lucide-react';
import {
  DUEL_CARD_BY_ID,
  DUEL_COLOR_META,
  DUEL_RESOURCE_META,
  duelCardCost,
  duelExposedSlots,
  type DuelCardDef,
  type DuelPlayerState,
  type DuelResource,
  type DuelView,
} from '@partygame/shared';
import { ResourceIcon, ScienceIcon, ShieldIcon, VpIcon } from './DuelPieces';

interface Props {
  view: DuelView;
  me: DuelPlayerState | null;
  opp: DuelPlayerState | null;
  selectedSlot: number | null;
  onSelectSlot: (slot: number) => void;
  interactive: boolean;
}

function CardEffectsLine({ card }: { card: DuelCardDef }) {
  if (card.produces) {
    return (
      <div className="flex items-center justify-center gap-0.5 flex-wrap">
        {Object.entries(card.produces).map(([r, n]) =>
          Array.from({ length: n ?? 0 }).map((_, idx) => (
            <ResourceIcon key={`${r}-${idx}`} res={r as DuelResource} size={12} />
          )),
        )}
      </div>
    );
  }
  if (card.wildcardRaw) return <span className="text-[9px] font-bold text-[#78350F]">任一原料</span>;
  if (card.wildcardCrafted) return <span className="text-[9px] font-bold text-[#475569]">任一工艺</span>;
  if (card.discountRes) {
    return (
      <span className="text-[9px] font-bold text-[#B45309]">
        {card.discountRes.map((r) => DUEL_RESOURCE_META[r].name).join('/')} 1金
      </span>
    );
  }
  return (
    <div className="flex items-center justify-center gap-1 flex-wrap text-[10px] font-bold">
      {card.vp ? (
        <span className="inline-flex items-center gap-0.5 text-[#1D4ED8]">
          <VpIcon size={11} />
          {card.vp}
        </span>
      ) : null}
      {card.shields ? (
        <span className="inline-flex items-center gap-0.5 text-[#B91C1C]">
          <ShieldIcon size={11} />
          {card.shields}
        </span>
      ) : null}
      {card.science ? <ScienceIcon sym={card.science} size={13} /> : null}
      {card.coinsNow ? <span className="text-amber-700">+{card.coinsNow}金</span> : null}
      {card.guildRule ? <span className="text-[#6D28D9]">行会</span> : null}
    </div>
  );
}

export function DuelPyramid({
  view,
  me,
  opp,
  selectedSlot,
  onSelectSlot,
  interactive,
}: Props) {
  const exposedSet = new Set(duelExposedSlots(view.pyramid));

  const rowsMap = new Map<number, typeof view.pyramid>();
  for (const node of view.pyramid) {
    const arr = rowsMap.get(node.row) ?? [];
    arr.push(node);
    rowsMap.set(node.row, arr);
  }
  const rows = [...rowsMap.entries()].sort((a, b) => a[0] - b[0]);

  return (
    <div className="duel-pyramid rounded-3xl border border-[#E5DAC5] bg-[#FBF6EB]/95 p-3 shadow-xs space-y-2 overflow-hidden">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="shrink-0 font-bold text-[#2C241D]">
          第 {view.age === 1 ? 'I' : view.age === 2 ? 'II' : 'III'} 纪元金字塔牌阵
        </span>
        <span className="text-right text-[11px] text-[#786B5D]">
          {interactive ? '没被压住的牌可以拿' : '只有没被压住的牌能拿'}
        </span>
      </div>

      <div className="py-1 flex flex-col items-center">
        {rows.map(([rowIdx, nodes], idx) => (
          <div
            key={rowIdx}
            className={`duel-pyramid-row ${idx > 0 ? 'duel-pyramid-row-overlap' : ''}`}
            style={{ zIndex: rowIdx + 1 }}
          >
            {nodes
              .slice()
              .sort((a, b) => a.col - b.col)
              .map((node) => {
                if (node.taken) {
                  return <div key={node.slot} className="duel-card opacity-0 pointer-events-none" />;
                }

                if (!node.faceUp || !node.cardId) {
                  return (
                    <div
                      key={node.slot}
                      className="duel-card overflow-hidden border border-[#92400E]/35 shadow-sm bg-[#EADBC3]"
                    >
                      <img
                        src="/assets/duel/card-back.webp"
                        alt="暗置纪元牌"
                        className="w-full h-full object-cover block"
                      />
                    </div>
                  );
                }

                const def = DUEL_CARD_BY_ID.get(node.cardId)!;
                const clr = DUEL_COLOR_META[def.color];
                const isExposed = exposedSet.has(node.slot);
                const costInfo = me && opp ? duelCardCost(me, opp, def) : null;
                const affordable = Boolean(me && costInfo && me.coins >= costInfo.cost);
                const isSelected = selectedSlot === node.slot;

                return (
                  <button
                    key={node.slot}
                    type="button"
                    disabled={!isExposed}
                    onClick={() => isExposed && onSelectSlot(node.slot)}
                    style={{
                      backgroundColor: clr.bg,
                      borderColor: isSelected ? '#D97706' : clr.border,
                    }}
                    className={`duel-card border-2 px-1 py-1 flex flex-col justify-between text-center select-none ${
                      isExposed
                        ? 'duel-card-exposed cursor-pointer shadow-sm'
                        : 'opacity-85 cursor-not-allowed'
                    } ${isSelected ? 'duel-card-selected' : ''}`}
                  >
                    {/* Header Strip */}
                    <div
                      className="w-full rounded-md px-1 py-0.5 text-[8.5px] sm:text-[10px] font-extrabold text-white leading-tight [overflow-wrap:anywhere]"
                      style={{ backgroundColor: clr.color }}
                    >
                      {def.name}
                    </div>

                    {/* Minimalist Card Illustration */}
                    <div className="duel-card-art w-full rounded-md overflow-hidden border border-black/10 bg-white/50 shrink-0 my-0.5">
                      <img
                        src={`/assets/duel/card-${def.color}.webp`}
                        alt=""
                        className="w-full h-full object-cover block"
                      />
                    </div>

                    {/* Mid Effect */}
                    <div className="py-0.5 leading-none">
                      <CardEffectsLine card={def} />
                    </div>

                    {/* Footer Cost or Lock */}
                    <div className="flex items-center justify-center gap-0.5 text-[9px] font-bold">
                      {!isExposed ? (
                        <Lock size={10} className="text-[#8C7E6F]" />
                      ) : costInfo ? (
                        costInfo.freeByChain ? (
                          <span className="rounded bg-emerald-600 text-white px-1 py-0.2">连锁免费</span>
                        ) : costInfo.cost === 0 ? (
                          <span className="rounded bg-[#0F766E] text-white px-1 py-0.2">免费</span>
                        ) : (
                          <span
                            className={`rounded px-1 py-0.2 ${
                              affordable ? 'bg-amber-600 text-white' : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            ${costInfo.cost}
                          </span>
                        )
                      ) : null}
                    </div>
                  </button>
                );
              })}
          </div>
        ))}
      </div>
    </div>
  );
}
