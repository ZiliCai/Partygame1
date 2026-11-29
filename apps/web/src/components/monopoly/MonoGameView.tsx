import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, BookOpen, Dices, Hourglass, Scale, ShieldAlert, Trophy, X } from 'lucide-react';
import {
  MONO_BAIL_COST,
  MONO_GO_SALARY,
  MONO_TILES,
  monoLiquidationCapacity,
  monoNetWorth,
  type MonoAction,
  type MonoView,
  type RoomState,
} from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { EmoteButton } from '../EmoteBar';
import { sound } from '../../lib/sound';
import { MonoBoard, TileInspectorCard } from './MonoBoard';
import { BanknoteIcon, HotelIcon, HouseIcon, MONO_SEAT_META, PawnToken } from './MonoPieces';
import { MonoTradeModal } from './MonoTradeModal';
import './monopoly.css';

interface Props {
  room: RoomState;
  view: MonoView;
  mySeatIndex: number | null;
  onAction: (action: MonoAction) => Promise<void>;
  onEmote: (emoteId: string) => void;
}

export function MonoGameView({ room, view, mySeatIndex, onAction, onEmote }: Props) {
  const [busy, setBusy] = useState(false);
  const [selectedTile, setSelectedTile] = useState<number>(0);
  const [showRules, setShowRules] = useState(false);
  const [showTradeModal, setShowTradeModal] = useState(false);
  const prevSeqRef = useRef<number>(view.seq);
  const prevTurnRef = useRef<number>(view.turnCount);
  const prevPhaseRef = useRef<string>(view.phase);

  const me = mySeatIndex !== null ? view.players.find((p) => p.seatIndex === mySeatIndex) ?? null : null;
  const activePlayer = view.players.find((p) => p.seatIndex === view.currentSeat) ?? null;
  const currentTileDef = MONO_TILES[activePlayer?.pos ?? 0] ?? MONO_TILES[0];

  // Auto-focus inspector onto the latest active tile when movement/rolls happen.
  useEffect(() => {
    if (view.turnCount !== prevTurnRef.current || view.seq !== prevSeqRef.current) {
      if (activePlayer && !activePlayer.bankrupt) {
        setSelectedTile(activePlayer.pos);
      }
    }
  }, [view.turnCount, view.seq, activePlayer]);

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
    prevTurnRef.current = view.turnCount;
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
    return MONO_TILES.filter((_, idx) => view.tiles[idx]?.owner === mySeatIndex);
  }, [view.tiles, mySeatIndex]);

  const activeOpponents = useMemo(
    () => view.players.filter((p) => !p.bankrupt && p.seatIndex !== mySeatIndex),
    [view.players, mySeatIndex],
  );

  const isMyTurn = mySeatIndex !== null && view.currentSeat === mySeatIndex;
  const landedDef = MONO_TILES[activePlayer?.pos ?? 0];
  const tradeTargetMe = view.phase === 'trade' && view.trade?.toSeat === mySeatIndex;
  const tradeFromMe = view.phase === 'trade' && view.trade?.fromSeat === mySeatIndex;

  const canPayDebt = Boolean(view.debt && me && me.cash >= view.debt.amount);
  const liqCap = me ? monoLiquidationCapacity(me, view.tiles) : 0;
  const debtUnpayable = Boolean(view.debt && me && liqCap < view.debt.amount);

  return (
    <div className="mono-game flex-1 flex flex-col gap-3 pb-24 sm:pb-6">
      {/* Top Status Banner */}
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#E5DAC5] bg-white/95 px-3 py-2 shadow-xs">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900">
            <BanknoteIcon size={14} />
            {view.config.mode === 'fast30' ? '30 回合速战' : '经典破产淘汰'}
          </span>
          <span className="text-xs font-semibold text-[#5C4F42]">
            第 {view.round} / {view.maxRounds} 回合
          </span>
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
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {view.players.map((p) => {
          const seatMeta = MONO_SEAT_META[p.seatIndex % MONO_SEAT_META.length];
          const isTurn = view.phase !== 'finished' && view.currentSeat === p.seatIndex;
          const isMe = mySeatIndex === p.seatIndex;
          const worth = monoNetWorth(p, view.tiles);
          const propCount = view.tiles.filter((t) => t.owner === p.seatIndex).length;
          return (
            <div
              key={p.seatIndex}
              style={{
                borderColor: isTurn ? seatMeta.color : undefined,
                boxShadow: isTurn ? `0 0 0 2px ${seatMeta.ring}` : undefined,
              }}
              className={`rounded-2xl border bg-white/95 p-2.5 flex flex-col gap-1.5 transition ${
                p.bankrupt ? 'opacity-55 grayscale border-[#E5DAC5]' : 'border-[#E5DAC5]'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <AvatarBadge avatarId={p.avatarId} size="sm" />
                  <PawnToken seatIndex={p.seatIndex} size={16} />
                  <span className="text-xs font-bold text-[#2C241D] [overflow-wrap:anywhere]">
                    {p.nickname}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {isMe && (
                    <span className="rounded-full bg-[#2C241D] text-white px-1.5 py-0.5 text-[10px] font-bold">
                      我
                    </span>
                  )}
                  {p.bankrupt ? (
                    <span className="rounded-full bg-rose-100 text-rose-700 px-1.5 py-0.5 text-[10px] font-bold">
                      破产
                    </span>
                  ) : p.inJail ? (
                    <span className="rounded-full bg-slate-200 text-slate-700 px-1.5 py-0.5 text-[10px] font-bold">
                      暂留
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#5C4F42] flex-wrap gap-1">
                <span className="font-extrabold text-[#0F766E] text-xs">现金 ${p.cash}</span>
                <span>净资产 ${worth}</span>
              </div>
              <div className="flex items-center justify-between text-[10px] text-[#786B5D]">
                <span>地产 {propCount} 块</span>
                <span>{p.bailCards > 0 ? `免拘×${p.bailCards}` : `收租 $${p.stats.rentCollected}`}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Workspace: Board + Side Panel */}
      <div className="grid lg:grid-cols-[minmax(0,1.45fr)_minmax(270px,0.75fr)] gap-3 items-start">
        <div className="space-y-2.5">
          <MonoBoard
            view={view}
            mySeatIndex={mySeatIndex}
            selectedTile={selectedTile}
            onSelectTile={setSelectedTile}
            onAction={submit}
            busy={busy}
            diceKey={view.seq}
          />

          {/* Mobile Selected Tile Inspector (outside square grid so board stays uncramped) */}
          <div className="sm:hidden">
            <TileInspectorCard
              view={view}
              tileIdx={selectedTile}
              mySeatIndex={mySeatIndex}
              onAction={submit}
              busy={busy}
            />
          </div>
        </div>

        {/* Right Column: Action Dock (Desktop) + My Property Quick Chips + Event Log */}
        <div className="space-y-3">
          {/* Pending Trade Incoming Banner */}
          {tradeTargetMe && view.trade && (
            <div className="rounded-2xl border-2 border-[#D97706] bg-[#FFFBEB] p-3.5 space-y-2.5 shadow-sm">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#92400E]">
                <ArrowLeftRight size={15} />
                收到交易报价（来自 {view.players.find((p) => p.seatIndex === view.trade!.fromSeat)?.nickname}）
              </div>
              <div className="text-xs text-[#2C241D] space-y-1">
                <p>
                  对方出价：<span className="font-bold">${view.trade.giveCash}</span>
                  {view.trade.giveTiles.length > 0 && ` + ${view.trade.giveTiles.map((i) => MONO_TILES[i].name).join('、')}`}
                </p>
                <p>
                  换取你：<span className="font-bold">${view.trade.wantCash}</span>
                  {view.trade.wantTiles.length > 0 && ` + ${view.trade.wantTiles.map((i) => MONO_TILES[i].name).join('、')}`}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void submit({ type: 'accept_trade' })}
                  className="flex-1 py-2 rounded-xl bg-[#0F766E] text-white text-xs font-bold cursor-pointer"
                >
                  同意交换
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void submit({ type: 'reject_trade' })}
                  className="flex-1 py-2 rounded-xl border border-[#DFD2BC] bg-white text-[#5C4F42] text-xs font-bold cursor-pointer"
                >
                  婉拒报价
                </button>
              </div>
            </div>
          )}

          {/* Desktop Action Dock */}
          <div className="hidden sm:block rounded-2xl border border-[#E5DAC5] bg-white/95 p-3.5 shadow-xs space-y-2.5">
            <h3 className="text-xs font-bold text-[#786B5D] uppercase tracking-wide">当前行动</h3>
            <ActionControls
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
              onOpenTrade={() => setShowTradeModal(true)}
            />
          </div>

          {/* My Properties Quick Jumper */}
          {me && (
            <div className="rounded-2xl border border-[#E5DAC5] bg-white/95 p-3 space-y-2 shadow-xs">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#2C241D]">名下资产（{myManageProps.length} 处）</span>
                <span className="text-[11px] text-[#786B5D]">点选可查看或盖房/抵押</span>
              </div>
              {myManageProps.length === 0 ? (
                <p className="text-[11px] text-[#8C7E6F]">尚未购入地产，掷骰停留在空地即可收购。</p>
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

          {/* Event Log */}
          <div className="rounded-2xl border border-[#E5DAC5] bg-white/95 p-3 space-y-2 shadow-xs">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#2C241D]">城邦见闻</span>
              <span className="text-[11px] text-[#786B5D]">当前：{currentTileDef.name}</span>
            </div>
            <div className="max-h-44 overflow-y-auto space-y-1 text-[11px] text-[#5C4F42] pr-1">
              {view.log.slice(-14).reverse().map((line, i) => (
                <p key={i} className="leading-relaxed border-b border-[#F3EDE2] pb-1 last:border-b-0">
                  {line}
                </p>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Sticky Bottom Dock */}
      <div className="sm:hidden fixed inset-x-0 bottom-0 z-30 border-t border-[#DFD2BC] bg-[#FFFDF8]/96 backdrop-blur-md px-3 py-2.5 shadow-[0_-4px_16px_rgba(44,36,29,0.12)]">
        <ActionControls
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
          onOpenTrade={() => setShowTradeModal(true)}
        />
      </div>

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
              <p><strong className="text-[#2C241D]">1. 获胜条件：</strong>「30 回合速战」下 30 轮结束或仅剩 1 人未破产时结算，净资产（现金 + 未抵押全价 + 抵押地半价 + 房屋建造成本）最高者胜；「经典破产淘汰」打到场上仅余最后 1 名大业主要员。</p>
              <p><strong className="text-[#2C241D]">2. 掷双骰与工薪：</strong>每次掷 2 颗骰子前进，经过或停在起点领取 <span className="font-bold">${MONO_GO_SALARY}</span>。掷出对子可获得额外掷骰（连掷 3 次对子会直接送入暂留区）。</p>
              <p><strong className="text-[#2C241D]">3. 垄断倍租与均匀盖房：</strong>集齐同色全部街区且无人抵押时，空地租金直接翻倍！之后可按均匀原则（同色地块间屋数差不超过 1）加盖 1–4 栋小屋与 1 座大酒店。</p>
              <p><strong className="text-[#2C241D]">4. 交通枢纽与卡片：</strong>4 座交通枢纽按拥有数量分别收取 $25 / $50 / $100 / $200。落入机会/命运格触发城市事件或免拘通行证。</p>
              <p><strong className="text-[#2C241D]">5. 抵押与债务清偿：</strong>未盖房街区可按 50% 售价抵押（需 55% 赎回）；若遇高额租金或税单现金不足，先拆房折现（50%）或抵押筹款再点偿清债务。</p>
              <p><strong className="text-[#2C241D]">6. 暂留区脱困：</strong>可通过掷出对子、出示免拘通行证或缴纳 ${MONO_BAIL_COST} 保释金离开；满 3 次未掷出对子会强制结算离开。</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ActionControls({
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
  onOpenTrade,
}: {
  view: MonoView;
  me: MonoView['players'][number] | null;
  isMyTurn: boolean;
  tradeTargetMe: boolean;
  tradeFromMe: boolean;
  landedDef: (typeof MONO_TILES)[number] | undefined;
  busy: boolean;
  canPayDebt: boolean;
  debtUnpayable: boolean;
  hasOpponents: boolean;
  onAction: (action: MonoAction) => Promise<void>;
  onOpenTrade: () => void;
}) {
  if (view.phase === 'finished') {
    return (
      <div className="flex items-center gap-2 text-xs font-bold text-[#0F766E]">
        <Trophy size={15} />
        本局已结束，结算榜已公布。
      </div>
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
    const cur = view.players.find((p) => p.seatIndex === view.currentSeat);
    return (
      <div className="flex items-center gap-2 text-xs text-[#786B5D] font-semibold py-1">
        <Hourglass size={15} className="text-[#D97706] shrink-0" />
        <span className="[overflow-wrap:anywhere]">
          {me?.bankrupt ? '你已破产退场，正在观战对局…' : `等待 ${cur?.nickname ?? '对手'} 行动中…`}
        </span>
      </div>
    );
  }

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
              交 ${MONO_BAIL_COST} 保释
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
            买下地产 (${landedDef.price})
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onAction({ type: 'decline_buy' })}
            className="px-4 py-2.5 rounded-xl border border-[#DFD2BC] bg-white text-[#5C4F42] text-xs font-bold cursor-pointer"
          >
            放弃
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
            待清偿 <strong>${view.debt.amount}</strong>（{view.debt.reason}），现金 ${me.cash}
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
            <Scale size={14} /> 偿清 ${view.debt.amount}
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
      <p className="hidden sm:block text-[11px] text-[#786B5D]">
        点击棋盘己方地块可加盖房屋、抵押或赎回，整理完成后结束本回合。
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
