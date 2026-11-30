import { useEffect, useMemo, useState } from 'react';
import {
  FOUNDRY_CITY_MAP,
  FOUNDRY_INDUSTRIES,
  FOUNDRY_INDUSTRY_META,
  FOUNDRY_MERCHANTS,
  foundryCanDevelopIndustry,
  foundryCardLabel,
  foundryConnectedMap,
  foundryIsCityActive,
  foundryIsMerchantActive,
  foundryPreviewBuild,
  foundryPreviewDevelop,
  foundryPreviewNetwork,
  foundryPreviewSell,
  foundryTileDefByLevel,
  type FoundryAction,
  type FoundryIndustry,
  type FoundryView,
} from '@partygame/shared';
import { Banknote, Check, Compass, FlaskConical, Hammer, Lightbulb, Route, SkipForward, Store, Trash2 } from 'lucide-react';
import { FOUNDRY_SEAT_META, FoundryCardFace, foundryViewAsSimState, IndustryIcon } from './FoundryPieces';

export type FoundryIntent = 'build' | 'network' | 'develop' | 'sell' | 'loan' | 'scout' | 'pass';

interface Props {
  view: FoundryView;
  mySeatIndex: number;
  selectedCards: number[];
  intent: FoundryIntent;
  selectedIndustry: FoundryIndustry | null;
  selectedCityId: string | null;
  selectedEdges: string[];
  busy: boolean;
  onSetIntent: (intent: FoundryIntent) => void;
  onToggleCard: (idx: number) => void;
  onSelectIndustry: (ind: FoundryIndustry) => void;
  onClearEdges: () => void;
  onAction: (action: FoundryAction) => Promise<void>;
}

const ACTIONS: Array<{ id: FoundryIntent; label: string; icon: typeof Hammer; hint: string }> = [
  { id: 'build', label: '建造', icon: Hammer, hint: '选 1 张对应牌或 2 张废牌，点亮点城市与工业槽' },
  { id: 'network', label: '铺路', icon: Route, hint: '弃 1 牌，点击地图高亮连线铺设运河或铁路' },
  { id: 'sell', label: '销售', icon: Store, hint: '弃 1 牌，勾选已连通商埠的未翻面工业一次卖出' },
  { id: 'develop', label: '研发', icon: FlaskConical, hint: '弃 1 牌耗 1–2 铁，移除科技板最低级板块' },
  { id: 'loan', label: '贷款', icon: Banknote, hint: '弃 1 牌，立刻 +£30，收入下降 3 级' },
  { id: 'scout', label: '侦察', icon: Compass, hint: '手里无万能卡时，选 3 张牌换双万能卡' },
  { id: 'pass', label: '跳过', icon: SkipForward, hint: '弃 1 张牌结束本行动（若手里没牌可直接跳过）' },
];

export function FoundryActionDock({
  view,
  mySeatIndex,
  selectedCards,
  intent,
  selectedIndustry,
  selectedCityId,
  selectedEdges,
  busy,
  onSetIntent,
  onToggleCard,
  onSelectIndustry,
  onClearEdges,
  onAction,
}: Props) {
  const [devPicks, setDevPicks] = useState<FoundryIndustry[]>([]);
  const [sellPicks, setSellPicks] = useState<Array<{ cityId: string; slotIdx: number; merchantId: string }>>([]);

  useEffect(() => {
    setDevPicks([]);
    setSellPicks([]);
  }, [view.seq]);

  const me = view.players[mySeatIndex];
  const simState = useMemo(() => foundryViewAsSimState(view, mySeatIndex), [view, mySeatIndex]);
  const validCards = useMemo(
    () => selectedCards.filter((idx) => idx >= 0 && idx < view.myHand.length),
    [selectedCards, view.myHand.length],
  );

  // Special subphases: bonus_develop or debt
  if (view.phase === 'bonus_develop' && view.bonusSeat === mySeatIndex) {
    return (
      <div className="foundry-panel p-3 space-y-2 border-2 border-amber-500">
        <div className="text-xs font-extrabold text-amber-900">商埠首卖奖励：免费研发 1 枚工业板块</div>
        <div className="flex flex-wrap gap-1.5">
          {FOUNDRY_INDUSTRIES.map((ind) => {
            const err = foundryCanDevelopIndustry(ind, me.mat[ind]);
            return (
              <button
                key={ind}
                type="button"
                disabled={busy || err !== null}
                title={err ?? undefined}
                onClick={() => void onAction({ type: 'bonus_develop', industry: ind })}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                <IndustryIcon industry={ind} size={18} /> {FOUNDRY_INDUSTRY_META[ind].name}
              </button>
            );
          })}
          <button
            type="button"
            disabled={busy}
            onClick={() => void onAction({ type: 'bonus_develop', industry: null })}
            className="px-2.5 py-1.5 rounded-xl bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
          >
            放弃奖励
          </button>
        </div>
      </div>
    );
  }

  if (view.phase === 'debt' && view.debtSeat === mySeatIndex) {
    const ownTiles: Array<{ cityId: string; slotIdx: number; label: string; refund: number }> = [];
    for (const [cityId, cs] of Object.entries(view.cities)) {
      cs.slots.forEach((t, slotIdx) => {
        if (t && t.owner === mySeatIndex) {
          const def = foundryTileDefByLevel(t.industry, t.level);
          ownTiles.push({
            cityId,
            slotIdx,
            label: `${FOUNDRY_CITY_MAP.get(cityId)?.name} · ${FOUNDRY_INDUSTRY_META[t.industry].name}L${t.level}`,
            refund: Math.floor(def.cost / 2),
          });
        }
      });
    }
    return (
      <div className="foundry-panel p-3 space-y-2 border-2 border-rose-600 bg-rose-50/70">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-rose-800">
          <Trash2 size={14} /> 负现金抵债（还差 £{view.debtOwed}）：请拆除 1 座己方工厂
        </div>
        <div className="flex flex-wrap gap-1.5">
          {ownTiles.map((t) => (
            <button
              key={`${t.cityId}-${t.slotIdx}`}
              type="button"
              disabled={busy}
              onClick={() => void onAction({ type: 'liquidate', cityId: t.cityId, slotIdx: t.slotIdx })}
              className="px-2.5 py-1.5 rounded-xl bg-rose-700 text-white text-xs font-bold cursor-pointer"
            >
              拆 {t.label}（+£{t.refund}）
            </button>
          ))}
        </div>
      </div>
    );
  }

  const cardIdx0 = validCards[0] ?? null;
  const isTurn = view.phase === 'play' && view.currentSeat === mySeatIndex;

  // Build candidates at selectedCityId
  const buildChoices = useMemo(() => {
    if (intent !== 'build' || !selectedCityId || validCards.length === 0) return [];
    const cityDef = FOUNDRY_CITY_MAP.get(selectedCityId);
    if (!cityDef || !foundryIsCityActive(selectedCityId, view.playerCount)) return [];
    const list: Array<{ slotIdx: number; industry: FoundryIndustry; preview: ReturnType<typeof foundryPreviewBuild> }> = [];
    cityDef.slots.forEach((allowed, slotIdx) => {
      for (const ind of allowed) {
        if (selectedIndustry && selectedIndustry !== ind) continue;
        const preview = foundryPreviewBuild(simState, mySeatIndex, validCards, selectedCityId, slotIdx, ind);
        if (preview.ok) list.push({ slotIdx, industry: ind, preview });
      }
    });
    return list;
  }, [intent, selectedCityId, validCards, selectedIndustry, view.playerCount, simState, mySeatIndex]);

  // Sellable factories connected to active merchant ports
  const sellableOptions = useMemo(() => {
    if (intent !== 'sell') return [];
    const list: Array<{ cityId: string; slotIdx: number; merchantId: string; label: string; vp: number }> = [];
    for (const [cityId, cs] of Object.entries(view.cities)) {
      if (!foundryIsCityActive(cityId, view.playerCount)) continue;
      const reached = foundryConnectedMap(simState, cityId);
      cs.slots.forEach((t, slotIdx) => {
        if (!t || t.owner !== mySeatIndex || t.flipped) return;
        if (t.industry !== 'cotton' && t.industry !== 'goods' && t.industry !== 'pottery') return;
        const def = foundryTileDefByLevel(t.industry, t.level);
        for (const m of FOUNDRY_MERCHANTS) {
          if (!foundryIsMerchantActive(m.id, view.playerCount) || !reached.has(m.id)) continue;
          const ms = view.merchants[m.id];
          if (!ms?.slots.some((s) => s.good === t.industry || s.good === 'any')) continue;
          if (foundryPreviewSell(simState, mySeatIndex, [{ cityId, slotIdx, merchantId: m.id }]).ok) {
            list.push({
              cityId,
              slotIdx,
              merchantId: m.id,
              label: `${FOUNDRY_CITY_MAP.get(cityId)?.name} ${FOUNDRY_INDUSTRY_META[t.industry].name}L${t.level} → ${m.name.replace('商埠', '')}`,
              vp: def.vp,
            });
          }
        }
      });
    }
    return list;
  }, [intent, view, mySeatIndex]);

  const netPreview = intent === 'network' && selectedEdges.length > 0
    ? foundryPreviewNetwork(simState, mySeatIndex, selectedEdges)
    : null;
  const devPreview = intent === 'develop' && devPicks.length > 0
    ? foundryPreviewDevelop(simState, mySeatIndex, devPicks)
    : null;
  const sellPreview = intent === 'sell' && sellPicks.length > 0
    ? foundryPreviewSell(simState, mySeatIndex, sellPicks)
    : null;

  const hasWild = view.myHand.some((c) => c.kind === 'wild_location' || c.kind === 'wild_industry');
  const activeHint = ACTIONS.find((a) => a.id === intent)?.hint ?? '';
  const seatMeta = FOUNDRY_SEAT_META[mySeatIndex % FOUNDRY_SEAT_META.length];

  return (
    <div className="foundry-panel p-2.5 space-y-2.5">
      {/* Intent Bar */}
      <div className="flex flex-wrap items-center gap-1">
        {ACTIONS.map((a) => {
          const Icon = a.icon;
          const active = intent === a.id;
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => {
                onSetIntent(a.id);
                setDevPicks([]);
                setSellPicks([]);
                onClearEdges();
              }}
              data-active={active || undefined}
              className="foundry-intent-btn"
            >
              <Icon size={13} />
              {a.label}
            </button>
          );
        })}
        <span className="ml-auto text-[11px] font-bold" style={{ color: isTurn ? seatMeta.color : '#8C7E6F' }}>
          {isTurn ? `轮到你 · 余 ${view.actionsLeft} 动` : '等待对手行动'}
        </span>
      </div>

      {/* Hand Strip */}
      <div>
        <div className="flex items-center justify-between text-[11px] text-[#5C4F42] mb-1">
          <span>
            我的手牌 ({view.myHand.length}) · {validCards.length > 0 ? `已选：${validCards.map((i) => foundryCardLabel(view.myHand[i])).join(' + ')}` : activeHint}
          </span>
        </div>
        <div className="foundry-hand-strip">
          {view.myHand.map((card, idx) => {
            const isSel = validCards.includes(idx);
            const hl =
              intent === 'build' &&
              selectedCityId !== null &&
              ((card.kind === 'location' && card.cityId === selectedCityId) || card.kind === 'wild_location');
            return (
              <FoundryCardFace
                key={card.id}
                card={card}
                selected={isSel}
                highlighted={Boolean(hl)}
                dimmed={false}
                onClick={() => onToggleCard(idx)}
              />
            );
          })}
        </div>
      </div>

      {/* Contextual Action Bar */}
      {isTurn && (
        <div className="foundry-action-drawer">
          {intent === 'build' && (
            <div className="space-y-1.5">
              {validCards.length === 0 ? (
                <p className="text-[11px] text-[#786B5D]">第 1 步：点选 1 张地点/工业/万能牌（或 2 张废牌充当任意地点），再点选地图上高亮的城市。</p>
              ) : !selectedCityId || !FOUNDRY_CITY_MAP.has(selectedCityId) ? (
                <p className="text-[11px] font-semibold text-[#92400E]">第 2 步：点击地图上的高亮城市选择建造槽位。</p>
              ) : buildChoices.length === 0 ? (
                <div className="flex items-center justify-between gap-2 text-[11px] text-rose-700">
                  <span>{FOUNDRY_CITY_MAP.get(selectedCityId)?.name} 当前牌/资金/时代无法建造（可换城或选2张废牌作万能卡）</span>
                  {selectedIndustry && (
                    <button
                      type="button"
                      onClick={() => onSelectIndustry(selectedIndustry)}
                      className="px-2 py-0.5 rounded bg-stone-200 text-stone-700 font-bold cursor-pointer shrink-0"
                    >
                      取消工业筛选
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {buildChoices.map((c) => (
                    <button
                      key={`${c.slotIdx}-${c.industry}`}
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void onAction({
                          type: 'build',
                          cardIndices: validCards,
                          cityId: selectedCityId,
                          slotIdx: c.slotIdx,
                          industry: c.industry,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#7C2D12] text-white text-xs font-bold shadow-xs hover:bg-[#9A3412] cursor-pointer"
                    >
                      <IndustryIcon industry={c.industry} size={18} />
                      <span>
                        建 {FOUNDRY_INDUSTRY_META[c.industry].name}（£{c.preview.cashCost}
                        {c.preview.isOverbuild ? ' · 覆建' : ''}）
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {intent === 'network' && (
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-[11px] text-[#5C4F42]">
                {cardIdx0 === null
                  ? '先在上方选 1 张任意手牌作为弃牌，再点击地图上的虚线连线。'
                  : selectedEdges.length === 0
                    ? view.era === 'canal'
                      ? '点击 1 条虚线运河即可铺设（需 £3）'
                      : '点击 1 条铁路（£5+煤），或再点第 2 条铁路连铺（£15+2煤+1酒）'
                    : netPreview?.ok
                      ? `已选 ${selectedEdges.length} 条 · 共需 £${netPreview.cashCost}${netPreview.beerUsed ? ' + 1 酒' : ''}`
                      : netPreview?.reason}
              </div>
              <div className="flex items-center gap-1.5">
                {selectedEdges.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearEdges}
                    className="px-2.5 py-1.5 rounded-xl bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
                  >
                    重选
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy || cardIdx0 === null || !netPreview?.ok}
                  onClick={() =>
                    cardIdx0 !== null &&
                    void onAction({ type: 'network', cardIndex: cardIdx0, edgeIds: selectedEdges })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0F766E] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                >
                  <Check size={14} /> 确认铺路
                </button>
              </div>
            </div>
          )}

          {intent === 'develop' && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1">
                {FOUNDRY_INDUSTRIES.map((ind) => {
                  const err = foundryCanDevelopIndustry(ind, me.mat[ind]);
                  const pickedCount = devPicks.filter((x) => x === ind).length;
                  return (
                    <button
                      key={ind}
                      type="button"
                      disabled={err !== null || devPicks.length >= 2}
                      title={err ?? undefined}
                      onClick={() => setDevPicks((prev) => (prev.length < 2 ? [...prev, ind] : prev))}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[#D6C5A9] bg-[#FAF5EC] text-[11px] font-bold disabled:opacity-40 cursor-pointer"
                    >
                      <IndustryIcon industry={ind} size={18} />
                      {FOUNDRY_INDUSTRY_META[ind].name}
                      {err?.includes('灯泡') && <Lightbulb size={10} className="text-amber-700" />}
                      {pickedCount > 0 && <span className="text-[#0F766E]">×{pickedCount}</span>}
                    </button>
                  );
                })}
                {devPicks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setDevPicks([])}
                    className="px-2 py-1 rounded-lg bg-stone-200 text-[11px] font-bold cursor-pointer"
                  >
                    清空 ({devPicks.length}/2)
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#5C4F42]">
                  {cardIdx0 === null
                    ? '先选 1 张手牌作为弃牌'
                    : devPicks.length === 0
                      ? '点上方工业选 1–2 枚板块移除'
                      : devPreview?.ok
                        ? `将研发 ${devPicks.map((i) => FOUNDRY_INDUSTRY_META[i].name).join(' + ')}（耗铁费 £${devPreview.cost}）`
                        : devPreview?.reason}
                </span>
                <button
                  type="button"
                  disabled={busy || cardIdx0 === null || !devPreview?.ok}
                  onClick={() =>
                    cardIdx0 !== null &&
                    void onAction({ type: 'develop', cardIndex: cardIdx0, industries: devPicks })
                  }
                  className="px-3 py-1.5 rounded-xl bg-[#0F766E] text-white text-xs font-bold disabled:opacity-40 cursor-pointer shrink-0"
                >
                  确认研发
                </button>
              </div>
            </div>
          )}

          {intent === 'sell' && (
            <div className="space-y-2">
              {sellableOptions.length === 0 ? (
                <p className="text-[11px] text-[#786B5D]">当前没有满足“已连通商埠且有酒”的未翻面棉纺/工艺品/陶器。</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {sellableOptions.map((opt) => {
                    const checked = sellPicks.some((s) => s.cityId === opt.cityId && s.slotIdx === opt.slotIdx);
                    return (
                      <button
                        key={`${opt.cityId}:${opt.slotIdx}:${opt.merchantId}`}
                        type="button"
                        onClick={() =>
                          setSellPicks((prev) =>
                            checked
                              ? prev.filter((s) => !(s.cityId === opt.cityId && s.slotIdx === opt.slotIdx))
                              : [...prev.filter((s) => !(s.cityId === opt.cityId && s.slotIdx === opt.slotIdx)), { cityId: opt.cityId, slotIdx: opt.slotIdx, merchantId: opt.merchantId }],
                          )
                        }
                        className={`px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                          checked ? 'border-[#0F766E] bg-emerald-100 text-emerald-900' : 'border-[#D6C5A9] bg-[#FAF5EC]'
                        }`}
                      >
                        {opt.label} (+{opt.vp}分)
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#5C4F42]">
                  {cardIdx0 === null ? '先选 1 张手牌作为弃牌' : sellPreview && !sellPreview.ok ? sellPreview.reason : sellPicks.length > 0 ? `已选 ${sellPicks.length} 座工厂（消耗 ${sellPreview?.totalBeer ?? 0} 桶酒）` : '勾选要出售的工厂'}
                </span>
                <button
                  type="button"
                  disabled={busy || cardIdx0 === null || !sellPreview?.ok}
                  onClick={() =>
                    cardIdx0 !== null &&
                    void onAction({ type: 'sell', cardIndex: cardIdx0, sales: sellPicks })
                  }
                  className="px-3 py-1.5 rounded-xl bg-[#9D174D] text-white text-xs font-bold disabled:opacity-40 cursor-pointer shrink-0"
                >
                  确认销售
                </button>
              </div>
            </div>
          )}

          {intent === 'loan' && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#5C4F42]">
                {cardIdx0 === null ? '请先点选 1 张手牌作为弃牌' : `弃掉【${foundryCardLabel(view.myHand[cardIdx0])}】立刻借入 £30`}
              </span>
              <button
                type="button"
                disabled={busy || cardIdx0 === null}
                onClick={() => cardIdx0 !== null && void onAction({ type: 'loan', cardIndex: cardIdx0 })}
                className="px-3 py-1.5 rounded-xl bg-[#B45309] text-white text-xs font-bold disabled:opacity-40 cursor-pointer shrink-0"
              >
                借入 £30
              </button>
            </div>
          )}

          {intent === 'scout' && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#5C4F42]">
                {hasWild ? '手牌中已有万能卡，不可重复侦察' : `已选 ${validCards.length}/3 张手牌换 1 张万能地点 + 1 张万能工业`}
              </span>
              <button
                type="button"
                disabled={busy || hasWild || validCards.length !== 3}
                onClick={() => void onAction({ type: 'scout', cardIndices: validCards })}
                className="px-3 py-1.5 rounded-xl bg-[#0369A1] text-white text-xs font-bold disabled:opacity-40 cursor-pointer shrink-0"
              >
                执行侦察
              </button>
            </div>
          )}

          {intent === 'pass' && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#5C4F42]">
                {view.myHand.length === 0 ? '你已无手牌，可直接跳过' : cardIdx0 === null ? '请选 1 张要弃置的手牌' : `弃掉【${foundryCardLabel(view.myHand[cardIdx0])}】结束本行动`}
              </span>
              <button
                type="button"
                disabled={busy || (view.myHand.length > 0 && cardIdx0 === null)}
                onClick={() => void onAction({ type: 'pass', cardIndex: view.myHand.length === 0 ? -1 : cardIdx0! })}
                className="px-3 py-1.5 rounded-xl bg-stone-700 text-white text-xs font-bold disabled:opacity-40 cursor-pointer shrink-0"
              >
                跳过行动
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
