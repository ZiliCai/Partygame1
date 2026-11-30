import { useEffect, useMemo } from 'react';
import {
  FOUNDRY_CITY_MAP,
  FOUNDRY_INDUSTRY_META,
  FOUNDRY_MERCHANT_BONUS_LABEL,
  FOUNDRY_MERCHANT_MAP,
  foundryCardLabel,
  foundryConnectedMap,
  foundryIsMerchantActive,
  foundryPreviewBuild,
  foundryTileDefByLevel,
  type FoundryAction,
  type FoundryIndustry,
  type FoundryView,
} from '@partygame/shared';
import { Anchor, Hammer, Sparkles, X } from 'lucide-react';
import { CityArt, FOUNDRY_SEAT_META, foundryViewAsSimState, IndustryIcon, ResourceIcon } from './FoundryPieces';

interface Props {
  view: FoundryView;
  nodeId: string;
  mySeatIndex: number | null;
  selectedCards: number[];
  busy: boolean;
  onClose: () => void;
  onAction: (action: FoundryAction) => Promise<void>;
}

export function FoundryCityModal({
  view,
  nodeId,
  mySeatIndex,
  selectedCards,
  busy,
  onClose,
  onAction,
}: Props) {
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const cityDef = FOUNDRY_CITY_MAP.get(nodeId) ?? null;
  const merchantDef = FOUNDRY_MERCHANT_MAP.get(nodeId) ?? null;
  const simState = useMemo(() => foundryViewAsSimState(view, mySeatIndex), [view, mySeatIndex]);

  const isMyTurn = mySeatIndex !== null && view.phase === 'play' && view.currentSeat === mySeatIndex;

  // Quick-build options in this city (either using currently selected cards or auto-matching any single hand card)
  const buildOptions = useMemo(() => {
    if (!cityDef || !isMyTurn || mySeatIndex === null) return [];
    const out: Array<{
      slotIdx: number;
      industry: FoundryIndustry;
      cardIndices: number[];
      cardText: string;
      cost: number;
      isOverbuild: boolean;
      usingSelected: boolean;
    }> = [];

    const tryBuildWith = (cardIndices: number[], usingSelected: boolean) => {
      const cardText = cardIndices.map((idx) => foundryCardLabel(view.myHand[idx])).join(' + ');
      cityDef.slots.forEach((allowed, slotIdx) => {
        for (const ind of allowed) {
          const p = foundryPreviewBuild(simState, mySeatIndex, cardIndices, cityDef.id, slotIdx, ind);
          if (p.ok) {
            out.push({
              slotIdx,
              industry: ind,
              cardIndices,
              cardText,
              cost: p.cashCost,
              isOverbuild: Boolean(p.isOverbuild),
              usingSelected,
            });
          }
        }
      });
    };

    if (selectedCards.length > 0) {
      tryBuildWith(selectedCards, true);
    }
    if (out.length === 0) {
      // Auto-discover any single hand card that can build right here
      view.myHand.forEach((_, idx) => tryBuildWith([idx], false));
    }

    // Deduplicate identical (slotIdx, industry) keeping cheapest/exact-card match first
    const seen = new Set<string>();
    return out.filter((item) => {
      const k = `${item.slotIdx}:${item.industry}:${item.cardIndices.join(',')}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [cityDef, isMyTurn, mySeatIndex, selectedCards, simState, view.myHand]);

  if (!cityDef && !merchantDef) return null;

  const reached = foundryConnectedMap(simState, nodeId);
  const hasMerchant = [...reached.keys()].some((id) => foundryIsMerchantActive(id, view.playerCount));
  const coalNearby = [...reached.keys()].some((cid) =>
    view.cities[cid]?.slots.some((t) => t && t.industry === 'coal' && t.resources > 0),
  );

  return (
    <div className="foundry-modal-backdrop" onClick={onClose}>
      <div
        className="foundry-city-modal"
        role="dialog"
        aria-label={cityDef?.name ?? merchantDef?.name ?? nodeId}
        onClick={(ev) => ev.stopPropagation()}
      >
        {/* Hero Enlarged Artwork */}
        <div className="foundry-city-hero">
          <CityArt id={nodeId} />
          <div className="foundry-city-hero-scrim" />
          <button type="button" onClick={onClose} aria-label="关闭详情" className="foundry-modal-close">
            <X size={16} />
          </button>
          <div className="foundry-city-hero-meta">
            <div>
              <h3 className="text-lg font-extrabold text-white leading-tight drop-shadow">
                {cityDef?.name ?? merchantDef?.name}
              </h3>
              <p className="text-[11px] text-amber-100/90">
                {cityDef
                  ? `${cityDef.subName} · ${cityDef.isFarm ? '农庄酒坊' : `${cityDef.slots.length} 处工业槽位`}`
                  : `外部海港商埠 · 首卖奖励：${FOUNDRY_MERCHANT_BONUS_LABEL[merchantDef!.bonus]}`}
              </p>
            </div>
            {cityDef && (
              <div className="flex flex-wrap gap-1 justify-end">
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    hasMerchant ? 'bg-emerald-500/90 text-white' : 'bg-stone-800/80 text-stone-200'
                  }`}
                >
                  {hasMerchant ? '已通商埠' : '未通商埠'}
                </span>
                {coalNearby && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/90 text-amber-950">
                    <ResourceIcon kind="coal" size={11} /> 网内有煤
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="p-3.5 space-y-3 text-xs text-[#2C241D] max-h-[55svh] overflow-y-auto">
          {cityDef && (
            <>
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-[#6B5D4D]">地点槽位详情</div>
                {cityDef.slots.map((allowed, idx) => {
                  const tile = view.cities[cityDef.id]?.slots[idx] ?? null;
                  if (!tile) {
                    return (
                      <div
                        key={idx}
                        className="flex items-center justify-between rounded-xl border border-dashed border-[#D6C5A9] bg-[#FAF5EC] px-3 py-2"
                      >
                        <span className="text-[11px] font-semibold text-[#6B5D4D]">空槽 #{idx + 1}</span>
                        <div className="flex items-center gap-1.5">
                          {allowed.map((ind) => (
                            <span
                              key={ind}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold"
                              style={{ backgroundColor: FOUNDRY_INDUSTRY_META[ind].bg, color: FOUNDRY_INDUSTRY_META[ind].color }}
                            >
                              <IndustryIcon industry={ind} size={15} />
                              {FOUNDRY_INDUSTRY_META[ind].name}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  }

                  const owner = view.players[tile.owner];
                  const meta = FOUNDRY_SEAT_META[tile.owner % FOUNDRY_SEAT_META.length];
                  const def = foundryTileDefByLevel(tile.industry, tile.level);
                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-xl border px-3 py-2"
                      style={{ borderColor: meta.color, backgroundColor: meta.bg }}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <IndustryIcon industry={tile.industry} size={22} />
                        <div className="min-w-0">
                          <div className="font-bold text-xs" style={{ color: meta.color }}>
                            {FOUNDRY_INDUSTRY_META[tile.industry].name} L{tile.level} · {owner?.nickname}
                          </div>
                          <div className="text-[11px] text-[#5C4F42] tabular-nums">
                            {tile.flipped ? `已翻面（${def.vp} 分 · 连线 +${def.linkVp}）` : `未翻面（翻面得 ${def.vp} 分）`}
                          </div>
                        </div>
                      </div>
                      {!tile.flipped && tile.resources > 0 && (
                        <span className="inline-flex items-center gap-1 font-extrabold text-xs text-[#2C241D]">
                          {tile.industry === 'coal' && <ResourceIcon kind="coal" size={14} />}
                          {tile.industry === 'iron' && <ResourceIcon kind="iron" size={14} />}
                          {tile.industry === 'brewery' && <ResourceIcon kind="beer" size={14} />}
                          ×{tile.resources}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {isMyTurn && (
                <div className="space-y-1.5 border-t border-[#EDE4D3] pt-2.5">
                  <div className="flex items-center gap-1 text-[11px] font-bold text-[#7C2D12]">
                    <Hammer size={12} /> 快捷建造
                  </div>
                  {buildOptions.length === 0 ? (
                    <p className="text-[11px] text-[#786B5D]">
                      当前手牌、资金或时代暂不支持在此城建造（如需使用 2 张废牌充当任意地点卡，请在下方手牌区勾选 2 张牌后再点此处）。
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-1.5">
                      {buildOptions.slice(0, 6).map((opt) => (
                        <button
                          key={`${opt.slotIdx}-${opt.industry}-${opt.cardIndices.join(',')}`}
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            await onAction({
                              type: 'build',
                              cardIndices: opt.cardIndices,
                              cityId: cityDef.id,
                              slotIdx: opt.slotIdx,
                              industry: opt.industry,
                            });
                            onClose();
                          }}
                          className="flex items-center justify-between gap-2 rounded-xl bg-[#7C2D12] hover:bg-[#9A3412] text-white px-3 py-2 text-xs font-bold cursor-pointer disabled:opacity-45"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <IndustryIcon industry={opt.industry} size={18} />
                            <span>
                              建 {FOUNDRY_INDUSTRY_META[opt.industry].name}
                              {opt.isOverbuild ? '（覆建）' : ''} · 弃【{opt.cardText}】
                            </span>
                          </span>
                          <span className="rounded-lg bg-black/25 px-2 py-0.5 tabular-nums">£{opt.cost}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {merchantDef && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#0F766E]">
                <Anchor size={13} /> 商埠收购品类与啤酒桶
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {view.merchants[merchantDef.id]?.slots.map((slot, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded-xl border border-[#CBE7DF] bg-[#F2FBF8] px-3 py-2 text-xs font-bold"
                  >
                    <span className="inline-flex items-center gap-1.5 text-[#134E4A]">
                      {slot.good === 'blank' ? (
                        '停收空槽'
                      ) : slot.good === 'any' ? (
                        <>
                          <Sparkles size={15} className="text-amber-600" /> 全品类收购
                        </>
                      ) : (
                        <>
                          <IndustryIcon industry={slot.good} size={18} />
                          {FOUNDRY_INDUSTRY_META[slot.good].name}
                        </>
                      )}
                    </span>
                    {slot.hasBeer ? (
                      <span className="inline-flex items-center gap-1 text-[11px] text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                        <ResourceIcon kind="beer" size={13} /> 首卖酒
                      </span>
                    ) : (
                      <span className="text-[11px] text-[#786B5D] font-normal">无商埠酒</span>
                    )}
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-[#5C4F42] bg-[#FEF3C7]/60 rounded-xl px-3 py-2">
                当销售工厂连通至此商埠并使用其免费酒桶时，立刻获得首卖奖励：<strong>{FOUNDRY_MERCHANT_BONUS_LABEL[merchantDef.bonus]}</strong>。
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
