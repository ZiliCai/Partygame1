import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeftRight, BookOpen, Dices, Hourglass, Scale, ShieldAlert, Trophy, X } from 'lucide-react';
import {
  MONO_BAIL_COST,
  MONO_BID_STEPS,
  monoFestivalMultiplier,
  monoGetMap,
  monoMetroTargets,
  monoPassTolls,
  monoCongestionFee,
  monoPortCharge,
  monoRollRoutes,
  monoCalcRent,
  type MonoNode,
  monoLiquidationCapacity,
  monoNetWorth,
  type MonoAction,
  type MonoRollRoute,
  type MonoView,
  type RoomState,
} from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { EmoteButton } from '../EmoteBar';
import { sound } from '../../lib/sound';
import { TileDetails } from './TileDetails';
import { mapPainted } from './NanjingTile';
import { MonoBoard } from './MonoBoard';
import { BanknoteIcon, HotelIcon, HouseIcon, MONO_SEAT_META, MonoText, PawnToken } from './MonoPieces';
import { MonoTradeModal } from './MonoTradeModal';
import { FeatureChips, MetroPanel, monoFeatureRules } from './MonoFeatures';
import { MonoLogCard } from './MonoFeed';
import './monopoly.css';

interface Props {
  room: RoomState;
  view: MonoView;
  mySeatIndex: number | null;
  onAction: (action: MonoAction) => Promise<void>;
  onEmote: (emoteId: string) => void;
}

export function MonoGameView({ room, view, mySeatIndex, onAction, onEmote }: Props) {
  const map = monoGetMap(view.mapId);
  const layout = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const el = layout.current!;
    const observer = new ResizeObserver(([entry]) => setNarrow(entry.contentRect.width < 900));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const [busy, setBusy] = useState(false);
  const [selectedTile, setSelectedTile] = useState<number | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showTradeModal, setShowTradeModal] = useState(false);
  const prevSeqRef = useRef<number>(view.seq);
  const prevPhaseRef = useRef<string>(view.phase);

  const me = mySeatIndex !== null ? view.players.find((p) => p.seatIndex === mySeatIndex) ?? null : null;
  const activePlayer = view.players.find((p) => p.seatIndex === view.currentSeat) ?? null;
  // The metro reuses the board's candidate highlight: each reachable station is a one-hop "route".
  const routes = useMemo(() => {
    if (!activePlayer) return [];
    if (view.phase === 'route' && view.lastDice) {
      return monoRollRoutes(map, view.feat, view.round, activePlayer.pos, view.lastDice[0] + view.lastDice[1]);
    }
    if (view.phase === 'metro') return monoMetroTargets(map, activePlayer.pos).map(to => ({ to, path: [] as number[] }));
    return [];
  }, [map, activePlayer?.pos, view.phase, view.lastDice, view.feat, view.round]);
  const currentTileDef = map.nodes[activePlayer?.pos ?? 0] ?? map.nodes[0];

  // Sound cues on new game events.
  useEffect(() => {
    const prev = prevSeqRef.current;
    if (view.seq > prev) {
      const fresh = view.events.filter((e) => e.seq > prev);
      for (const ev of fresh) {
        if (ev.kind === 'roll') {
          sound.playDice();
          sound.playMove();
        } else if (ev.kind === 'buy' || ev.kind === 'build' || ev.kind === 'trade') {
          sound.playStep();
        } else if (ev.kind === 'tax' || ev.kind === 'bankrupt' || (ev.kind === 'jail' && ev.action === 'enter')) {
          sound.playCapture();
        }
      }
      prevSeqRef.current = view.seq;
    }
    if (view.phase === 'finished' && prevPhaseRef.current !== 'finished') {
      sound.playWin();
    }
    prevPhaseRef.current = view.phase;
  }, [view.seq, view.events, view.phase, view.turnCount]);

  const submit = async (action: MonoAction) => {
    if (busy) return;
    setBusy(true);
    try {
      await onAction(action);
    } finally {
      setBusy(false);
    }
  };

  const myManageProps = useMemo(() => {
    if (mySeatIndex === null) return [];
    return map.nodes.filter((_, idx) => view.tiles[idx]?.owner === mySeatIndex);
  }, [view.tiles, mySeatIndex]);

  const activeOpponents = useMemo(
    () => view.players.filter((p) => !p.bankrupt && p.seatIndex !== mySeatIndex),
    [view.players, mySeatIndex],
  );

  const isMyTurn = mySeatIndex !== null && (view.debt?.debtor ?? view.currentSeat) === mySeatIndex;
  const landedDef = map.nodes[activePlayer?.pos ?? 0];
  const tradeTargetMe = view.phase === 'trade' && view.trade?.toSeat === mySeatIndex;
  const tradeFromMe = view.phase === 'trade' && view.trade?.fromSeat === mySeatIndex;

  const canPayDebt = Boolean(view.debt && me && me.cash >= view.debt.amount);
  const liqCap = me ? monoLiquidationCapacity(map, me, view.tiles) : 0;
  const debtUnpayable = Boolean(view.debt && me && liqCap < view.debt.amount);

  const fixedDock = narrow && (view.phase === 'auction' || view.phase === 'route');
  const dock = (
    <div className={`mono-dock ${view.auction ? 'mono-auction' : ''} ${fixedDock ? 'mono-auction-sheet' : ''}`}>
      <ActionControls
        routes={routes}
        view={view}
        me={me}
        isMyTurn={isMyTurn}
        tradeTargetMe={tradeTargetMe}
        tradeFromMe={tradeFromMe}
        landedDef={landedDef}
        busy={busy}
        canPayDebt={canPayDebt}
        debtUnpayable={debtUnpayable}
        hasOpponents={activeOpponents.length > 0}
        onAction={submit}
        onInspect={setSelectedTile}
        onOpenTrade={() => setShowTradeModal(true)}
      />
    </div>
  );

  return (
    <div className="mono-game" data-painted={mapPainted(map) || undefined} ref={layout} data-auction-sheet={fixedDock || undefined}>
      <div className="mono-layout" data-network={map.shape === 'network' || undefined}>
      {/* Top Status Banner */}
      <div className="mono-status flex items-center justify-between gap-2 rounded-2xl border border-[#E5DAC5] bg-white/95 px-3 py-2 shadow-xs">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900">
            <BanknoteIcon size={14} />
            {view.config.mode === 'fast30' ? `速战 · ${view.maxRounds} 回合` : '经典破产淘汰'}
          </span>
          <span className="text-xs font-semibold text-[#5C4F42]">
            第 {view.round} / {view.maxRounds} 回合
          </span>
          <span className="text-xs font-semibold">{map.name}</span>
          {view.config.freeParkingPot && <span className="text-xs">{map.nodes.find(n => n.kind === 'free')?.name}奖池 {map.currency}{view.pot}</span>}
          {map.shape === 'network' && view.lastDice && <span className="inline-flex items-center gap-1 text-xs font-bold">
            <Dices size={14} /> {view.lastDice.join(' + ')}
          </span>}
          {view.bank && <span className="text-xs">银行剩余 {view.bank.houses} 栋小屋 · {view.bank.hotels} 座酒店</span>}
          <FeatureChips map={map} view={view} />
          {view.phase === 'finished' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
              <Trophy size={13} /> 已结算
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <EmoteButton onSend={onEmote} />
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="inline-flex items-center gap-1 rounded-xl border border-[#DFD2BC] bg-[#FAF5EC] px-2.5 py-1.5 text-xs font-bold text-[#5C4F42] hover:bg-[#F3EDE2] cursor-pointer"
          >
            <BookOpen size={14} /> 规则
          </button>
        </div>
      </div>

        {/* Player Strip */}
        <div className="mono-players">
          {view.players.map((p) => {
            const seatMeta = MONO_SEAT_META[p.seatIndex % MONO_SEAT_META.length];
            const isTurn = view.phase !== 'finished' && (view.auction?.bidder ?? view.debt?.debtor ?? view.currentSeat) === p.seatIndex;
            const isMe = mySeatIndex === p.seatIndex;
            const worth = monoNetWorth(map, p, view.tiles);
            const propCount = view.tiles.filter((t) => t.owner === p.seatIndex).length;
            return (
              <div
                key={p.seatIndex}
                className="mono-player"
                data-bankrupt={p.bankrupt || undefined}
                style={{
                  borderColor: isTurn ? seatMeta.color : undefined,
                  boxShadow: isTurn ? `0 0 0 2px ${seatMeta.ring}` : undefined,
                }}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <AvatarBadge seat={p.seatIndex} avatarId={p.avatarId} size="sm" />
                  <PawnToken seatIndex={p.seatIndex} size={15} />
                  <span className="min-w-0 flex-1 text-xs font-bold leading-tight text-[#2C241D] [overflow-wrap:anywhere]">
                    {p.nickname}
                  </span>
                  {isMe && (
                    <span className="shrink-0 rounded-full bg-[#2C241D] text-white px-1.5 py-0.5 text-[10px] font-bold">
                      你
                    </span>
                  )}
                  {p.bankrupt ? (
                    <span className="shrink-0 rounded-full bg-rose-100 text-rose-700 px-1.5 py-0.5 text-[10px] font-bold">
                      破产
                    </span>
                  ) : p.inJail ? (
                    <span className="shrink-0 rounded-full bg-slate-200 text-slate-700 px-1.5 py-0.5 text-[10px] font-bold">
                      暂留
                    </span>
                  ) : null}
                </div>
                <div className="mono-player-stats">
                  <span className="font-extrabold text-[#0F766E] text-xs">{map.currency}{p.cash}</span>
                  <span>净资产 {map.currency}{worth}</span>
                  <span>地 {propCount}</span>
                  {p.bailCards > 0 && <span>免拘×{p.bailCards}</span>}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mono-board-col">
          <MonoBoard
            routes={routes}
            view={view}
            mySeatIndex={mySeatIndex}
            selectedTile={selectedTile}
            onSelectTile={setSelectedTile}
            onAction={submit}
            busy={busy}
            diceKey={view.seq}
          />

        </div>

        <div className="mono-side">
          {/* Pending Trade Incoming Banner */}
          {tradeTargetMe && view.trade && (
            <div className="rounded-2xl border-2 border-[#D97706] bg-[#FFFBEB] p-3 space-y-2 shadow-sm">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#92400E]">
                <ArrowLeftRight size={15} />
                <span className="[overflow-wrap:anywhere]">
                  {view.players.find((p) => p.seatIndex === view.trade!.fromSeat)?.nickname} 向你提出交易
                </span>
              </div>
              <div className="text-xs text-[#2C241D] space-y-1">
                <p>
                  对方给你：<span className="font-bold">{map.currency}{view.trade.giveCash}</span>
                  {view.trade.giveTiles.length > 0 && ` + ${view.trade.giveTiles.map((i) => map.nodes[i].name).join('、')}`}
                </p>
                <p>
                  换你的：<span className="font-bold">{map.currency}{view.trade.wantCash}</span>
                  {view.trade.wantTiles.length > 0 && ` + ${view.trade.wantTiles.map((i) => map.nodes[i].name).join('、')}`}
                </p>
              </div>
            </div>
          )}

          {/* Action dock: pinned to the bottom on narrow screens, top of the side column on wide ones. */}
          {fixedDock ? createPortal(dock, document.body) : dock}

          {map.shape === 'network' && view.lastCard && <article key={view.lastCard.id} className="mono-card-reveal rounded-xl border border-[#DFD2BC] bg-[#FFF7E8] p-3 text-xs">
              <strong>{view.lastCard.deck === 'chance' ? '机会' : '命运'} · {view.lastCard.title}</strong>
              <p><MonoText text={view.lastCard.text} /></p>
            </article>}
          {/* My Properties Quick Jumper */}
          {me && (
            <div className="rounded-2xl border border-[#E5DAC5] bg-white/95 p-3 space-y-2 shadow-xs">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#2C241D]">名下资产（{myManageProps.length} 处）</span>
                <span className="text-[11px] text-[#786B5D]">点一块可盖房或抵押</span>
              </div>
              {myManageProps.length === 0 ? (
                <p className="text-[11px] text-[#8C7E6F]">还没有地产，停在空地上就能买。</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {myManageProps.map((def) => {
                    const st = view.tiles[def.index];
                    return (
                      <button
                        key={def.index}
                        type="button"
                        onClick={() => setSelectedTile(def.index)}
                        className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                          selectedTile === def.index
                            ? 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]'
                            : st?.mortgaged
                              ? 'border-slate-300 bg-slate-100 text-slate-600'
                              : 'border-[#E5DAC5] bg-[#FAF7F0] text-[#2C241D]'
                        }`}
                      >
                        <span>{def.name}</span>
                        {st?.houses >= 5 ? (
                          <HotelIcon size={11} />
                        ) : st?.houses > 0 ? (
                          <span className="inline-flex items-center gap-0.5 text-emerald-700 font-bold">
                            <HouseIcon size={10} />×{st.houses}
                          </span>
                        ) : st?.mortgaged ? (
                          <span className="text-[10px] text-slate-500">押</span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <MonoLogCard view={view} mySeatIndex={mySeatIndex} />
        </div>
      </div>

      {selectedTile !== null && <TileDetails view={view} tileIdx={selectedTile} mySeatIndex={mySeatIndex}
        busy={busy} onAction={submit} onClose={() => setSelectedTile(null)} />}

      {/* Trade Modal */}
      {showTradeModal && mySeatIndex !== null && (
        <MonoTradeModal
          view={view}
          mySeatIndex={mySeatIndex}
          onClose={() => setShowTradeModal(false)}
          onSubmit={submit}
          busy={busy}
        />
      )}

      {/* Rules Modal */}
      {showRules && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-[#FFFDF8] border border-[#E5DAC5] shadow-xl p-5 space-y-3 max-h-[85vh] overflow-y-auto text-xs text-[#4A3F35]">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#2C241D]">《地产强手》城邦经营指南</h3>
              <button type="button" onClick={() => setShowRules(false)} className="p-1.5 rounded-xl text-[#786B5D] hover:bg-[#F3EDE2] cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-2 leading-relaxed">
              <p><strong className="text-[#2C241D]">1. 获胜条件：</strong>速战模式在第 {view.config.fastRounds} 回合结束或仅剩 1 人未破产时结算，净资产（现金 + 未抵押全价 + 抵押地半价 + 房屋建造成本）最高者胜；「经典破产淘汰」剩余 1 名玩家时获胜，满 120 回合按净资产决胜。</p>
              <p><strong className="text-[#2C241D]">2. 掷双骰与工薪：</strong>每次掷双骰前进。有多个落点时选一条路，经过或停在银行只领一次工薪 <span className="font-bold">{map.currency}{map.salary}</span>。掷出对子可获得额外掷骰（连掷 3 次对子会直接送入暂留区）。</p>
              <p><strong className="text-[#2C241D]">3. 垄断倍租与均匀盖房：</strong>集齐同色全部街区且全组均未抵押时，空地租金翻倍。之后可按均匀原则（同色地块间屋数差不超过 1）加盖 1–4 栋小屋与 1 座大酒店。</p>
              <p><strong className="text-[#2C241D]">4. 交通枢纽与卡片：</strong>4 座交通枢纽按拥有数量分别收取 {map.stationRents.map(r => map.currency + r).join(' / ')}。停在机会或命运格时抽 1 张卡。{map.utilityMultipliers && '公共事业按本次点数的 4 倍或 10 倍收租。'}</p>
              <p>放弃原价购地后，全桌按座位竞价。可加 {MONO_BID_STEPS.map(n => map.currency + n).join('、')}，也可放弃。最高出价者取得地产，无人出价则流拍。</p>
              {view.config.freeParkingPot && <p>已付的税款和卡牌罚款进入奖池，停在{map.nodes.find(n => n.kind === 'free')?.name}即可领取。</p>}
              <p><strong className="text-[#2C241D]">5. 抵押与债务清偿：</strong>未盖房街区可按 50% 售价抵押（需 55% 赎回）；若遇高额租金或税单现金不足，先拆房折现（50%）或抵押筹款再点偿清债务。</p>
              {monoFeatureRules(map).length > 0 && <div className="space-y-1 rounded-xl bg-[#FBF3E2] p-2.5">
                <p><strong className="text-[#2C241D]">{map.name.split(' · ')[0]}特色规则</strong></p>
                {monoFeatureRules(map).map(r => <p key={r.title}><strong className="text-[#2C241D]">{r.title}：</strong><MonoText text={r.text} /></p>)}
              </div>}
              <p><strong className="text-[#2C241D]">6. 暂留区脱困：</strong>可通过掷出对子、出示免拘通行证或缴纳 {map.currency}{MONO_BAIL_COST} 保释金离开；满 3 次未掷出对子会强制结算离开。</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ActionControls({
  routes,
  view,
  me,
  isMyTurn,
  tradeTargetMe,
  tradeFromMe,
  landedDef,
  busy,
  canPayDebt,
  debtUnpayable,
  hasOpponents,
  onAction,
  onInspect,
  onOpenTrade,
}: {
  view: MonoView;
  routes: MonoRollRoute[];
  me: MonoView['players'][number] | null;
  isMyTurn: boolean;
  tradeTargetMe: boolean;
  tradeFromMe: boolean;
  landedDef: MonoNode | undefined;
  busy: boolean;
  canPayDebt: boolean;
  debtUnpayable: boolean;
  hasOpponents: boolean;
  onAction: (action: MonoAction) => Promise<void>;
  onInspect: (idx: number) => void;
  onOpenTrade: () => void;
}) {
  const map = monoGetMap(view.mapId);
  if (view.phase === 'finished') {
    return (
      <div className="flex items-center gap-2 text-xs font-bold text-[#0F766E]">
        <Trophy size={15} />
        本局已结束，结算榜已公布。
      </div>
    );
  }

  if (view.phase === 'auction' && view.auction) {
    const { tile, bidder, amount, leader } = view.auction;
    const def = map.nodes[tile];
    const name = (seat: number) => view.players.find(p => p.seatIndex === seat)?.nickname;
    return (
      <section aria-label="地产拍卖" className="space-y-2 text-xs [overflow-wrap:anywhere]">
        <div className="flex justify-between gap-2 items-baseline">
          <h3 className="text-base font-bold">拍卖 · {def.name}</h3><span>原价 {map.currency}{def.price}</span>
        </div>
        <button type="button" className="underline underline-offset-2" onClick={() => onInspect(tile)}>查看地块详情</button>
        <p aria-live="polite">{leader === null ? `尚无出价 · 起拍 ${map.currency}10` : `最高价 ${map.currency}${amount} · ${name(leader)}`}</p>
        <p className="font-semibold">{bidder === me?.seatIndex ? '轮到你出价' : `轮到 ${name(bidder)} 出价`}</p>
        {me && bidder === me.seatIndex && <div className="flex flex-wrap gap-1.5">
          {MONO_BID_STEPS.map(step => <button type="button" key={step}
            className="min-h-11 flex-1 rounded-lg bg-teal-800 px-2 font-bold text-white disabled:opacity-50"
            disabled={busy || me.cash < amount + step} onClick={() => void onAction({ type: 'bid', amount: amount + step })}>
            {me.cash < amount + step ? '现金不够' : `加 ${map.currency}${step}`}
          </button>)}
          <button type="button" className="min-h-11 rounded-lg border px-3" disabled={busy}
            onClick={() => void onAction({ type: 'pass_bid' })}>放弃</button>
        </div>}
      </section>
    );
  }

  if (tradeTargetMe && view.trade) {
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void onAction({ type: 'accept_trade' })}
          className="flex-1 py-2.5 rounded-xl bg-[#0F766E] text-white text-xs font-bold cursor-pointer"
        >
          同意交易
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void onAction({ type: 'reject_trade' })}
          className="flex-1 py-2.5 rounded-xl border border-[#DFD2BC] bg-white text-[#5C4F42] text-xs font-bold cursor-pointer"
        >
          拒绝
        </button>
      </div>
    );
  }

  if (tradeFromMe) {
    return (
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-[#786B5D] font-semibold">等待对方回应交易报价…</span>
        <button
          type="button"
          disabled={busy}
          onClick={() => void onAction({ type: 'cancel_trade' })}
          className="px-3 py-2 rounded-xl border border-[#DFD2BC] bg-white font-bold text-[#5C4F42] cursor-pointer"
        >
          撤回报价
        </button>
      </div>
    );
  }

  if (!isMyTurn || !me || me.bankrupt) {
    const cur = view.players.find((p) => p.seatIndex === (view.debt?.debtor ?? view.currentSeat));
    return (
      <div className="flex items-center gap-2 text-xs text-[#786B5D] font-semibold py-1">
        <Hourglass size={15} className="text-[#D97706] shrink-0" />
        <span className="[overflow-wrap:anywhere]">
          {me?.bankrupt ? '你已破产退场，正在观战对局…' : `等待 ${cur?.nickname ?? '对手'} 行动中…`}
        </span>
      </div>
    );
  }

  if (view.phase === 'route' && view.lastDice) {
    const sum = view.lastDice[0] + view.lastDice[1];
    return <section className="mono-route-panel" aria-label="选择落点">
      <h3 aria-live="polite" className="mb-2 text-sm font-bold">掷出 {sum}：选一条路走</h3>
      <div className="grid grid-cols-2 gap-1.5">
        {routes.map((route) => {
          const { to, path } = route;
          const node = map.nodes[to];
          const rent = view.tiles[to].owner === me.seatIndex ? 0
            : Math.round(monoCalcRent(map, view.tiles, to, sum) * monoFestivalMultiplier(map, view.feat, to));
          const salary = path.some(i => map.banks.includes(i));
          const toll = monoPassTolls(map, path);
          const fare = monoPortCharge(map, view.tiles, me.seatIndex, me.pos, path);
          const taxes = path.slice(0, -1).filter(i => map.nodes[i].kind === 'tax' && !map.nodes[i].taxOnPass);
          let cost = '落点免付费';
          if (rent) cost = '付租 ' + map.currency + rent;
          else if (node.taxAmount) cost = '缴税 ' + map.currency + node.taxAmount;
          else if (node.kind === 'sight') cost = '游览补贴 +' + map.currency + (map.sightBonus ?? 50);
          else if (node.price && view.tiles[to].owner === null) cost = '可购 ' + map.currency + node.price;
          else if (node.kind === 'chance' || node.kind === 'fate') cost = '按抽到的卡结算';
          else if (node.kind === 'gotojail') cost = '送往暂留区';
          else if (node.kind === 'free' && view.pot) cost = '领取奖池 ' + map.currency + view.pot;
          return <button key={to} type="button" disabled={busy} onClick={() => void onAction({ type: 'choose_route', to })}
            className="min-h-11 rounded-lg border border-[#A98246] bg-[#FFF7E8] px-2 py-1 text-left leading-tight">
            <strong className="block text-xs">{node.name}</strong>
            <span className="text-[11px]">{cost} · {salary ? '领工薪 ' + map.currency + map.salary : '不领工薪'}
              {toll > 0 && ' · 过江费 ' + map.currency + toll}
              {fare && ' · 船费 ' + map.currency + fare.amount}
              {monoCongestionFee(map, me.pos, path) > 0 && ' · 拥堵费 ' + map.currency + monoCongestionFee(map, me.pos, path)}
              {'breeze' in route && route.breeze && ' · 顺风 +1 格'}
              {taxes.length > 0 && ' · 路过' + taxes.map(i => map.nodes[i].name).join('、') + '免缴'}</span>
          </button>;
        })}
      </div>
    </section>;
  }

  if (view.phase === 'metro') return <MetroPanel map={map} view={view} me={me} busy={busy} onAction={onAction} />;

  if (view.phase === 'roll') {
    if (me.inJail) {
      return (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void onAction({ type: 'roll' })}
            className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#D97706] text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            <Dices size={15} />
            掷骰拼对子 ({3 - me.jailTries}/3)
          </button>
          {me.cash >= MONO_BAIL_COST && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onAction({ type: 'pay_bail' })}
              className="py-2.5 px-3 rounded-xl bg-[#0F766E] text-white text-xs font-bold cursor-pointer"
            >
              交 {map.currency}{MONO_BAIL_COST} 保释
            </button>
          )}
          {me.bailCards > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onAction({ type: 'use_card' })}
              className="py-2.5 px-3 rounded-xl bg-[#2563EB] text-white text-xs font-bold cursor-pointer"
            >
              用免拘证 ({me.bailCards})
            </button>
          )}
        </div>
      );
    }

    return (
      <button
        type="button"
        disabled={busy}
        onClick={() => void onAction({ type: 'roll' })}
        className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#D97706] to-[#EA580C] text-white text-sm font-bold shadow-sm hover:brightness-105 cursor-pointer"
      >
        <Dices size={17} />
        掷双骰前进{view.doublesStreak > 0 ? `（连对 ${view.doublesStreak} 次）` : ''}
      </button>
    );
  }

  if (view.phase === 'buy' && landedDef?.price) {
    const canAfford = me.cash >= landedDef.price;
    return (
      <div className="space-y-2">
        <p className="text-xs text-[#5C4F42]">
          停留在空置地产 <strong className="text-[#2C241D]">{landedDef.name}</strong>，是否斥资买下？
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={busy || !canAfford}
            onClick={() => void onAction({ type: 'buy' })}
            className="flex-1 py-2.5 px-3 rounded-xl bg-[#0F766E] text-white text-xs font-bold disabled:opacity-45 cursor-pointer"
          >
            {canAfford ? `买下地产（${map.currency}${landedDef.price}）` : `现金不够，需要 ${map.currency}${landedDef.price}`}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onAction({ type: 'decline_buy' })}
            className="px-4 py-2.5 rounded-xl border border-[#DFD2BC] bg-white text-[#5C4F42] text-xs font-bold cursor-pointer"
          >
            交给全桌拍卖
          </button>
        </div>
      </div>
    );
  }

  if (view.phase === 'debt' && view.debt) {
    return (
      <div className="space-y-2">
        <div className="flex items-start gap-1.5 text-xs text-rose-700 font-semibold">
          <ShieldAlert size={15} className="shrink-0 mt-0.5" />
          <span>
            待清偿 <strong>{map.currency}{view.debt.amount}</strong>（{view.debt.reason}），现金 {map.currency}{me.cash}
            {!canPayDebt && '，请点击名下地块拆房或抵押筹款'}
          </span>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={busy || !canPayDebt}
            onClick={() => void onAction({ type: 'pay_debt' })}
            className="flex-1 inline-flex items-center justify-center gap-1 py-2.5 px-3 rounded-xl bg-[#0F766E] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
          >
            <Scale size={14} /> 偿清 {map.currency}{view.debt.amount}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onAction({ type: 'bankrupt' })}
            className="px-3.5 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
          >
            {debtUnpayable ? '无力清偿，宣告破产' : '破产认输'}
          </button>
        </div>
      </div>
    );
  }

  // manage phase
  return (
    <div className="space-y-2">
      <p className="text-[11px] text-[#786B5D]">
        点自己的地块可盖房、抵押或赎回，弄完点「结束本回合」。
      </p>
      <div className="flex gap-2">
        {hasOpponents && view.tradesThisTurn < 2 && (
          <button
            type="button"
            disabled={busy}
            onClick={onOpenTrade}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#DFD2BC] bg-white text-[#2C241D] text-xs font-bold cursor-pointer"
          >
            <ArrowLeftRight size={14} /> 交易
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => void onAction({ type: 'end_turn' })}
          className="flex-1 py-2.5 px-4 rounded-xl bg-[#2C241D] text-white text-xs font-bold hover:bg-[#3F342A] cursor-pointer"
        >
          {view.extraRollPending && !me.inJail ? '再掷一次对子' : '结束本回合'}
        </button>
      </div>
    </div>
  );
}
