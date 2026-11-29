import { Flag, Sparkles, Trees } from 'lucide-react';
import {
  MONO_COLOR_META,
  MONO_TILES,
  monoCalcRent,
  monoCanBuild,
  monoCanMortgage,
  monoCanSellHouse,
  monoCanUnmortgage,
  monoHouseSellRefund,
  monoMortgageValue,
  monoOwnsFullGroup,
  monoUnmortgageCost,
  type MonoAction,
  type MonoTileDef,
  type MonoView,
} from '@partygame/shared';
import {
  BanknoteIcon,
  DiceCube,
  HotelIcon,
  HouseIcon,
  JailBarsIcon,
  MONO_SEAT_META,
  PawnToken,
  StationIcon,
} from './MonoPieces';

/** Map tile index 0..27 onto an 8x8 clockwise perimeter (0 at bottom-right). */
export function tileGridPosition(index: number): { col: number; row: number } {
  if (index <= 7) return { row: 8, col: 8 - index };
  if (index <= 14) return { row: 8 - (index - 7), col: 1 };
  if (index <= 21) return { row: 1, col: 1 + (index - 14) };
  return { row: 1 + (index - 21), col: 8 };
}

interface Props {
  view: MonoView;
  mySeatIndex: number | null;
  selectedTile: number;
  onSelectTile: (idx: number) => void;
  onAction: (action: MonoAction) => Promise<void>;
  busy: boolean;
  diceKey: number;
}

function TileBadge({ def }: { def: MonoTileDef }) {
  if (def.kind === 'go') return <Flag size={11} className="text-[#0F766E] mx-auto sm:w-[13px] sm:h-[13px]" />;
  if (def.kind === 'station') return <StationIcon size={11} />;
  if (def.kind === 'chance') return <Sparkles size={11} className="text-[#B45309] mx-auto sm:w-[13px] sm:h-[13px]" />;
  if (def.kind === 'fate') return <Sparkles size={11} className="text-[#3730A3] mx-auto sm:w-[13px] sm:h-[13px]" />;
  if (def.kind === 'tax') return <BanknoteIcon size={11} />;
  if (def.kind === 'jail' || def.kind === 'gotojail') return <JailBarsIcon size={11} />;
  if (def.kind === 'free') return <Trees size={11} className="text-[#15803D] mx-auto sm:w-[13px] sm:h-[13px]" />;
  return null;
}

export function TileInspectorCard({
  view,
  tileIdx,
  mySeatIndex,
  onAction,
  busy,
}: {
  view: MonoView;
  tileIdx: number;
  mySeatIndex: number | null;
  onAction: (action: MonoAction) => Promise<void>;
  busy: boolean;
}) {
  const def = MONO_TILES[tileIdx] ?? MONO_TILES[0];
  const st = view.tiles[tileIdx];
  const me = mySeatIndex !== null ? view.players.find((p) => p.seatIndex === mySeatIndex) : null;
  const owner = st?.owner !== null && st?.owner !== undefined
    ? view.players.find((p) => p.seatIndex === st.owner) ?? null
    : null;
  const groupMeta = def.group ? MONO_COLOR_META[def.group] : null;
  const isMyManageOrDebt =
    mySeatIndex !== null &&
    view.currentSeat === mySeatIndex &&
    (view.phase === 'manage' || view.phase === 'debt');
  const buildErr = me ? monoCanBuild(view.tiles, me.cash, mySeatIndex!, tileIdx) : '不可操作';
  const sellErr = me ? monoCanSellHouse(view.tiles, mySeatIndex!, tileIdx) : '不可操作';
  const mortErr = me ? monoCanMortgage(view.tiles, mySeatIndex!, tileIdx) : '不可操作';
  const unmortErr = me ? monoCanUnmortgage(view.tiles, me.cash, mySeatIndex!, tileIdx) : '不可操作';
  const rentNow = monoCalcRent(view.tiles, tileIdx);
  const fullGroup =
    st?.owner !== null && st?.owner !== undefined && def.group
      ? monoOwnsFullGroup(view.tiles, st.owner, def.group)
      : false;

  return (
    <div className="rounded-2xl border border-[#E5DAC5] bg-white/95 p-3 shadow-xs text-xs text-[#2C241D] space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            {groupMeta && (
              <span
                className="inline-block w-3 h-3 rounded-sm shrink-0 border border-black/15"
                style={{ backgroundColor: groupMeta.color }}
              />
            )}
            <span className="font-bold text-sm text-[#2C241D]">{def.name}</span>
            {groupMeta && (
              <span className="text-[11px] px-1.5 py-0.5 rounded-full font-semibold" style={{ backgroundColor: groupMeta.bg, color: groupMeta.color }}>
                {groupMeta.name}{fullGroup ? ' · 垄断×2' : ''}
              </span>
            )}
            {st?.mortgaged && (
              <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-[#475569] text-white font-semibold">
                已抵押
              </span>
            )}
          </div>
          {owner ? (
            <div className="flex items-center gap-1.5 mt-1 text-[11px] text-[#5C4F42]">
              <PawnToken seatIndex={owner.seatIndex} size={13} />
              <span className="[overflow-wrap:anywhere]">业主：{owner.nickname}</span>
              <span>·</span>
              <span className="font-bold text-[#B45309]">
                {st.mortgaged ? '抵押免租 $0' : `现租金 $${rentNow}`}
              </span>
            </div>
          ) : def.price ? (
            <p className="mt-1 text-[11px] text-[#5C4F42]">
              待售地块 · 售价 <span className="font-bold text-[#0F766E]">${def.price}</span>
              {def.rents ? ` · 基础租 $${def.rents[0]}` : ' · 1–4 站租金 $25 / $50 / $100 / $200'}
            </p>
          ) : (
            <p className="mt-1 text-[11px] text-[#5C4F42]">
              {def.kind === 'go' && '每经过或停留此格，立即领取工薪 $200。'}
              {def.kind === 'chance' && '翻开 1 张机会卡，触发城市事件或快速移动。'}
              {def.kind === 'fate' && '翻开 1 张命运卡，应对财政补贴或突发账单。'}
              {def.kind === 'tax' && `停留需向银行缴纳城市税 $${def.taxAmount ?? 120}。`}
              {def.kind === 'jail' && '经过仅作路过探视；违章进入须掷出对子或付 $50 离开。'}
              {def.kind === 'gotojail' && '直接送往暂留区并结束移动，不领起点工薪。'}
              {def.kind === 'free' && '街心花园免费歇脚，安全休整。'}
            </p>
          )}
        </div>

        {st && st.houses > 0 && (
          <div className="flex items-center gap-0.5 shrink-0 bg-[#FAF5EC] px-2 py-1 rounded-lg border border-[#E5DAC5]">
            {st.houses >= 5 ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#B91C1C]">
                <HotelIcon size={14} /> 酒店
              </span>
            ) : (
              Array.from({ length: st.houses }).map((_, idx) => <HouseIcon key={idx} size={13} />)
            )}
          </div>
        )}
      </div>

      {def.kind === 'property' && def.rents && (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 text-[10px] text-center">
          {[
            ['空地', `$${def.rents[0]}`],
            ['1屋', `$${def.rents[1]}`],
            ['2屋', `$${def.rents[2]}`],
            ['3屋', `$${def.rents[3]}`],
            ['4屋', `$${def.rents[4]}`],
            ['酒店', `$${def.rents[5]}`],
          ].map(([label, val], idx) => (
            <div
              key={label}
              className={`rounded-lg px-1 py-1 border ${
                st?.houses === idx && !st.mortgaged && st.owner !== null
                  ? 'border-[#D97706] bg-[#FEF3C7] font-bold text-[#92400E]'
                  : 'border-[#EDE4D3] bg-[#FAF7F0] text-[#6E5F4E]'
              }`}
            >
              <div>{label}</div>
              <div className="font-bold">{val}</div>
            </div>
          ))}
        </div>
      )}

      {isMyManageOrDebt && st?.owner === mySeatIndex && (def.kind === 'property' || def.kind === 'station') && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {view.phase === 'manage' && def.kind === 'property' && (
            <button
              type="button"
              disabled={busy || buildErr !== null}
              title={buildErr ?? undefined}
              onClick={() => void onAction({ type: 'build', tile: tileIdx })}
              className="px-2.5 py-1.5 rounded-xl bg-[#0F766E] text-white font-bold text-[11px] disabled:opacity-40 cursor-pointer"
            >
              {st.houses >= 4 ? '升建大酒店' : '加盖小屋'} (${def.buildCost ?? 0})
            </button>
          )}
          {sellErr === null && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onAction({ type: 'sell_house', tile: tileIdx })}
              className="px-2.5 py-1.5 rounded-xl bg-[#D97706] text-white font-bold text-[11px] disabled:opacity-40 cursor-pointer"
            >
              拆房折现 +${monoHouseSellRefund(tileIdx)}
            </button>
          )}
          {mortErr === null && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onAction({ type: 'mortgage', tile: tileIdx })}
              className="px-2.5 py-1.5 rounded-xl bg-[#475569] text-white font-bold text-[11px] disabled:opacity-40 cursor-pointer"
            >
              抵押筹资 +${monoMortgageValue(tileIdx)}
            </button>
          )}
          {view.phase === 'manage' && unmortErr === null && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onAction({ type: 'unmortgage', tile: tileIdx })}
              className="px-2.5 py-1.5 rounded-xl bg-[#2563EB] text-white font-bold text-[11px] disabled:opacity-40 cursor-pointer"
            >
              赎回地产 -${monoUnmortgageCost(tileIdx)}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function MonoBoard({
  view,
  mySeatIndex,
  selectedTile,
  onSelectTile,
  onAction,
  busy,
  diceKey,
}: Props) {
  const activePlayer = view.players.find((p) => p.seatIndex === view.currentSeat);

  return (
    <div className="mono-board-grid">
      {MONO_TILES.map((def) => {
        const { col, row } = tileGridPosition(def.index);
        const st = view.tiles[def.index];
        const groupMeta = def.group ? MONO_COLOR_META[def.group] : null;
        const pawns = view.players.filter((p) => !p.bankrupt && p.pos === def.index);
        const isCurrentPos = activePlayer && !activePlayer.bankrupt && activePlayer.pos === def.index;
        const ownerMeta = st?.owner !== null && st?.owner !== undefined
          ? MONO_SEAT_META[st.owner % MONO_SEAT_META.length]
          : null;
        const rent = monoCalcRent(view.tiles, def.index);

        return (
          <button
            key={def.index}
            type="button"
            onClick={() => onSelectTile(def.index)}
            style={{
              gridColumn: col,
              gridRow: row,
              borderBottomColor: ownerMeta ? ownerMeta.color : undefined,
              borderBottomWidth: ownerMeta ? '3px' : undefined,
            }}
            className={`mono-tile cursor-pointer ${
              selectedTile === def.index ? 'mono-tile-selected' : ''
            } ${st?.mortgaged ? 'mono-tile-mortgaged' : ''} ${
              isCurrentPos ? 'ring-2 ring-[#F59E0B]/70' : ''
            }`}
          >
            {groupMeta ? (
              <div
                className="w-full h-2 sm:h-3.5 flex items-center justify-center gap-0.5 px-0.5 shrink-0"
                style={{ backgroundColor: groupMeta.color }}
              >
                {st?.houses >= 5 ? (
                  <HotelIcon size={10} />
                ) : (
                  Array.from({ length: st?.houses ?? 0 }).map((_, idx) => (
                    <HouseIcon key={idx} size={8} />
                  ))
                )}
              </div>
            ) : (
              <div className="pt-0.5 shrink-0 leading-none">
                <TileBadge def={def} />
              </div>
            )}

            <div className="px-0.5 flex-1 flex flex-col items-center justify-center gap-0.5 min-w-0">
              <span className="mono-tile-name">{def.name}</span>
              {def.price ? (
                <span
                  className="mono-tile-sub"
                  style={{ color: st?.mortgaged ? '#64748B' : ownerMeta ? ownerMeta.color : '#6E5F4E' }}
                >
                  {st?.mortgaged ? '已押' : st?.owner !== null ? `$${rent}` : `$${def.price}`}
                </span>
              ) : def.taxAmount ? (
                <span className="mono-tile-sub text-[#B91C1C]">-${def.taxAmount}</span>
              ) : null}
            </div>

            {pawns.length > 0 && (
              <div className="pb-0.5 flex items-center justify-center flex-wrap gap-0.5 px-0.5 shrink-0">
                {pawns.map((p) => (
                  <span key={p.seatIndex} className="inline-flex items-center">
                    <PawnToken seatIndex={p.seatIndex} size={12} />
                  </span>
                ))}
              </div>
            )}
          </button>
        );
      })}

      {/* Center Plaza */}
      <div className="mono-center-plaza">
        <img
          src="/assets/monopoly/board-center.webp"
          alt="微缩城邦中央广场"
          className="absolute inset-0 w-full h-full object-cover opacity-88 pointer-events-none select-none"
        />
        <div className="relative h-full w-full p-2 sm:p-3.5 flex flex-col justify-between gap-1.5 bg-gradient-to-b from-[#FFFDF7]/78 via-[#FFFDF7]/48 to-[#FFFDF7]/84">
          {/* Top Row: Chance & Fate Decks + Turn Pill */}
          <div className="flex items-start justify-between gap-1.5">
            <div className="relative w-12 sm:w-20 shrink-0 rounded-lg overflow-hidden shadow-sm border border-amber-900/20">
              <img src="/assets/monopoly/card-chance.webp" alt="机会卡堆" className="w-full h-auto block" />
              <span className="absolute bottom-0.5 right-0.5 rounded bg-black/65 px-1 text-[9px] font-bold text-amber-100">
                机会 {view.chanceDeckCount}
              </span>
            </div>

            <div className="flex-1 min-w-0 flex flex-col items-center text-center gap-1 pt-0.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/92 border border-[#DFD2BC] px-2 sm:px-3 py-0.5 text-[10px] sm:text-xs font-bold text-[#2C241D] shadow-xs">
                第 {view.round} / {view.maxRounds} 回合
              </span>
              {view.lastDice && (
                <div className="flex items-center gap-1.5 pt-0.5">
                  <DiceCube key={`d1-${diceKey}`} value={view.lastDice[0]} size={28} rolling />
                  <DiceCube key={`d2-${diceKey}`} value={view.lastDice[1]} size={28} rolling />
                </div>
              )}
              {activePlayer && (
                <div className="inline-flex items-center gap-1 rounded-full bg-[#2C241D]/88 text-[#FFFBEB] px-2.5 py-0.5 text-[10px] sm:text-xs font-semibold max-w-full">
                  <PawnToken seatIndex={activePlayer.seatIndex} size={13} />
                  <span className="[overflow-wrap:anywhere]">{activePlayer.nickname}</span>
                  {view.lastDice && view.lastDice[0] === view.lastDice[1] && view.phase !== 'roll' && (
                    <span className="text-amber-300 font-bold">· 对子</span>
                  )}
                </div>
              )}
            </div>

            <div className="relative w-12 sm:w-20 shrink-0 rounded-lg overflow-hidden shadow-sm border border-indigo-950/25">
              <img src="/assets/monopoly/card-fate.webp" alt="命运卡堆" className="w-full h-auto block" />
              <span className="absolute bottom-0.5 right-0.5 rounded bg-black/65 px-1 text-[9px] font-bold text-indigo-100">
                命运 {view.fateDeckCount}
              </span>
            </div>
          </div>

          {/* Middle: Drawn Card Highlight if present */}
          {view.lastCard && (
            <div
              key={`${view.turnCount}-${view.lastCard.id}`}
              className="mono-card-reveal mx-auto w-full max-w-[330px] rounded-xl border border-[#DFD2BC] bg-white/94 px-2.5 py-1.5 shadow-sm flex items-center gap-2"
            >
              <img
                src={view.lastCard.deck === 'chance' ? '/assets/monopoly/card-chance.webp' : '/assets/monopoly/card-fate.webp'}
                alt=""
                className="w-10 sm:w-12 rounded-md shrink-0"
              />
              <div className="min-w-0 text-left">
                <div className="flex items-center gap-1">
                  <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${
                    view.lastCard.deck === 'chance' ? 'bg-amber-100 text-amber-900' : 'bg-indigo-100 text-indigo-900'
                  }`}>
                    {view.lastCard.deck === 'chance' ? '机会' : '命运'}
                  </span>
                  <span className="text-[11px] sm:text-xs font-bold text-[#2C241D]">{view.lastCard.title}</span>
                </div>
                <p className="text-[10px] sm:text-[11px] text-[#5C4F42] leading-snug mt-0.5">
                  {view.lastCard.text}
                </p>
              </div>
            </div>
          )}

          {/* Bottom of Plaza (Desktop only, keeps mobile center crystal clear) */}
          <div className="hidden sm:block">
            <TileInspectorCard
              view={view}
              tileIdx={selectedTile}
              mySeatIndex={mySeatIndex}
              onAction={onAction}
              busy={busy}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
