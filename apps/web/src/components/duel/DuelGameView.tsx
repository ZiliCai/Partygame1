import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Coins, Hammer, Hourglass, Landmark, Sparkles, Swords, Trophy, X } from 'lucide-react';
import {
  DUEL_CARD_BY_ID,
  DUEL_RESOURCE_META,
  DUEL_TOKEN_BY_ID,
  DUEL_WONDER_BY_ID,
  duelCardCost,
  duelDiscardGold,
  duelExposedSlots,
  type DuelAction,
  type DuelResource,
  type DuelView,
  type RoomState,
} from '@partygame/shared';
import { EmoteButton } from '../EmoteBar';
import { sound } from '../../lib/sound';
import { DuelCityPanel } from './DuelCityPanel';
import { DuelMilitaryTrack } from './DuelMilitaryTrack';
import { CoinIcon, ResourceIcon, ShieldIcon, VpIcon, WonderCrownIcon } from './DuelPieces';
import { DuelPyramid } from './DuelPyramid';
import './duel.css';

interface Props {
  room: RoomState;
  view: DuelView;
  mySeatIndex: number | null;
  onAction: (action: DuelAction) => Promise<void>;
  onEmote: (emoteId: string) => void;
}

export function DuelGameView({ view, mySeatIndex, onAction, onEmote }: Props) {
  const [busy, setBusy] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [showRules, setShowRules] = useState(false);
  const prevSeqRef = useRef<number>(view.seq);
  const prevPhaseRef = useRef<string>(view.phase);

  const me = useMemo(
    () => (mySeatIndex !== null ? view.players.find((p) => p.seatIndex === mySeatIndex) ?? null : view.players[0]),
    [view.players, mySeatIndex],
  );
  const opp = useMemo(
    () => (me ? view.players.find((p) => p.seatIndex !== me.seatIndex) ?? view.players[1] : view.players[1]),
    [view.players, me],
  );
  const activePlayer = view.players.find((p) => p.seatIndex === view.currentSeat);
  const isMyTurn = mySeatIndex !== null && view.currentSeat === mySeatIndex;

  // Reset selected card when turn or pyramid changes.
  useEffect(() => {
    setSelectedSlot(null);
  }, [view.turnCount, view.age, view.phase]);

  // Sound feedback
  useEffect(() => {
    const prev = prevSeqRef.current;
    if (view.seq > prev) {
      const fresh = view.events.filter((e) => e.seq > prev);
      for (const ev of fresh) {
        if (ev.kind === 'build' || ev.kind === 'wonder' || ev.kind === 'draft_wonder') sound.playStep();
        else if (ev.kind === 'loot' || ev.kind === 'destroy') sound.playCapture();
        else if (ev.kind === 'age_start') sound.playFinalRound();
      }
      prevSeqRef.current = view.seq;
    }
    if (view.phase === 'finished' && prevPhaseRef.current !== 'finished') {
      sound.playWin();
    }
    prevPhaseRef.current = view.phase;
  }, [view.seq, view.events, view.phase]);

  const submit = async (action: DuelAction) => {
    if (busy) return;
    setBusy(true);
    try {
      await onAction(action);
      setSelectedSlot(null);
    } finally {
      setBusy(false);
    }
  };

  const exposed = useMemo(() => new Set(duelExposedSlots(view.pyramid)), [view.pyramid]);
  const validSelected =
    selectedSlot !== null && exposed.has(selectedSlot) ? view.pyramid[selectedSlot] : null;
  const selectedCard =
    validSelected?.cardId ? DUEL_CARD_BY_ID.get(validSelected.cardId) ?? null : null;
  const selectedCost =
    me && opp && selectedCard ? duelCardCost(me, opp, selectedCard) : null;
  const discardGold = me ? duelDiscardGold(me) : 2;

  return (
    <div className="duel-game flex-1 flex flex-col gap-3 pb-24 sm:pb-6">
      {/* Top Banner */}
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#E5DAC5] bg-white/95 px-3 py-2 shadow-xs">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2.5 py-1 text-xs font-bold text-[#9A3412]">
            <Landmark size={13} />
            第 {view.age === 1 ? 'I' : view.age === 2 ? 'II' : 'III'} 纪元
          </span>
          <span className="text-xs font-semibold text-[#5C4F42]">
            {view.config.wonderDraft === 'random' ? '随机快局' : '蛇形轮抽'}
          </span>
          {view.phase === 'finished' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
              <Trophy size={13} />
              {view.lastWinnerReason === 'military'
                ? '军事压倒胜'
                : view.lastWinnerReason === 'science'
                  ? '科研圣殿胜'
                  : '终局积分胜'}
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

      {/* Special Phase Prompts (wonder_draft, pick_token, pick_destroy, pick_discard, choose_starter) */}
      {view.phase === 'wonder_draft' && (
        <div className="rounded-3xl border-2 border-[#D97706] bg-[#FFFBEB] p-4 space-y-3 shadow-sm">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-[#92400E]">
              <WonderCrownIcon size={17} />
              第 {view.draftWave}/2 批奇观轮抽 ·{' '}
              {isMyTurn ? '请选出 1 座奇观收归城下' : `等待 ${activePlayer?.nickname} 挑选奇观…`}
            </div>
            <span className="text-[11px] font-semibold text-[#786B5D]">
              剩余 {view.draftPool.length} 座候选
            </span>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {view.draftPool.map((wid) => {
              const w = DUEL_WONDER_BY_ID.get(wid)!;
              return (
                <button
                  key={wid}
                  type="button"
                  disabled={!isMyTurn || busy}
                  onClick={() => void submit({ type: 'draft_wonder', wonderId: wid })}
                  className="rounded-2xl border border-[#E5DAC5] bg-white p-2.5 text-left space-y-1.5 shadow-xs hover:border-[#D97706] disabled:opacity-65 cursor-pointer transition overflow-hidden"
                >
                  <div className="w-full h-11 rounded-xl overflow-hidden border border-[#E5DAC5]/70">
                    <img src="/assets/duel/wonder-bg.webp" alt="" className="w-full h-full object-cover block" />
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-xs text-[#2C241D]">{w.name}</span>
                    {w.vp ? (
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#1D4ED8]">
                        <VpIcon size={12} /> {w.vp}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-[11px] text-[#5C4F42] leading-snug">{w.summary}</p>
                  <div className="flex items-center gap-1 pt-0.5 flex-wrap">
                    {Object.entries(w.costRes).map(([r, n]) =>
                      Array.from({ length: n ?? 0 }).map((_, i) => (
                        <ResourceIcon key={`${r}-${i}`} res={r as DuelResource} size={13} />
                      )),
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {view.phase === 'pick_token' && view.pending?.kind === 'pick_token' && (
        <div className="rounded-2xl border-2 border-emerald-600 bg-emerald-50 p-3.5 space-y-2.5">
          <div className="text-xs font-extrabold text-emerald-900">
            {isMyTurn
              ? `请选取 1 枚${view.pending.fromReserve ? '秘密保留' : '公开'}发展印记：`
              : `等待 ${activePlayer?.nickname} 选择发展印记…`}
          </div>
          <div className="flex flex-wrap gap-2">
            {view.pending.choices.map((tid) => {
              const tok = DUEL_TOKEN_BY_ID.get(tid);
              return (
                <button
                  key={tid}
                  type="button"
                  disabled={!isMyTurn || busy}
                  onClick={() => void submit({ type: 'pick_token', tokenId: tid })}
                  className="rounded-xl border border-emerald-300 bg-white px-3 py-2 text-left text-xs hover:border-emerald-600 disabled:opacity-60 cursor-pointer"
                >
                  <div className="font-bold text-emerald-900">{tok?.name ?? tid}</div>
                  <div className="text-[11px] text-[#5C4F42]">{tok?.desc}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {view.phase === 'pick_destroy' && view.pending?.kind === 'pick_destroy' && (
        <div className="rounded-2xl border-2 border-rose-600 bg-rose-50 p-3.5 space-y-2.5">
          <div className="text-xs font-extrabold text-rose-900">
            {isMyTurn ? '请选择 1 张对手的对应建筑予以拆毁：' : `等待 ${activePlayer?.nickname} 指定拆毁建筑…`}
          </div>
          <div className="flex flex-wrap gap-2">
            {view.pending.choices.map((cid) => {
              const card = DUEL_CARD_BY_ID.get(cid);
              return (
                <button
                  key={cid}
                  type="button"
                  disabled={!isMyTurn || busy}
                  onClick={() => void submit({ type: 'destroy_card', cardId: cid })}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-2.5 py-1.5 text-xs font-bold text-rose-900 cursor-pointer"
                >
                  {card && (
                    <img
                      src={`/assets/duel/card-${card.color}.webp`}
                      alt=""
                      className="w-6 h-4 rounded object-cover shrink-0"
                    />
                  )}
                  拆毁「{card?.name ?? cid}」
                </button>
              );
            })}
          </div>
        </div>
      )}

      {view.phase === 'pick_discard' && view.pending?.kind === 'pick_discard' && (
        <div className="rounded-2xl border-2 border-[#D97706] bg-amber-50 p-3.5 space-y-2.5">
          <div className="text-xs font-extrabold text-amber-900">
            {isMyTurn ? '白玉纪念堂生效！从弃牌堆任选 1 张免费建造：' : `等待 ${activePlayer?.nickname} 从弃牌堆重修建筑…`}
          </div>
          <div className="flex flex-wrap gap-2">
            {view.pending.choices.map((cid) => {
              const card = DUEL_CARD_BY_ID.get(cid);
              return (
                <button
                  key={cid}
                  type="button"
                  disabled={!isMyTurn || busy}
                  onClick={() => void submit({ type: 'build_discard', cardId: cid })}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-bold text-[#2C241D] cursor-pointer"
                >
                  {card && (
                    <img
                      src={`/assets/duel/card-${card.color}.webp`}
                      alt=""
                      className="w-6 h-4 rounded object-cover shrink-0"
                    />
                  )}
                  免费建造「{card?.name ?? cid}」
                </button>
              );
            })}
          </div>
        </div>
      )}

      {view.phase === 'choose_starter' && (
        <div className="rounded-2xl border-2 border-[#0E7490] bg-[#ECFEFF] p-3.5 space-y-2">
          <div className="text-xs font-extrabold text-[#155E75]">
            {isMyTurn
              ? `第 ${view.age === 2 ? 'II' : 'III'} 纪元开启！由你决定谁先抓牌：`
              : `等待 ${activePlayer?.nickname} 指定新纪元先手…`}
          </div>
          {isMyTurn && (
            <div className="flex gap-2">
              {view.players.map((p) => (
                <button
                  key={p.seatIndex}
                  type="button"
                  disabled={busy}
                  onClick={() => void submit({ type: 'choose_starter', seat: p.seatIndex })}
                  className="px-3.5 py-2 rounded-xl bg-[#0E7490] text-white text-xs font-bold cursor-pointer"
                >
                  由 {p.nickname} 先手
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Military Track & Public Tokens */}
      <DuelMilitaryTrack view={view} />

      {/* Main Board: Pyramid + Cities */}
      {view.phase !== 'wonder_draft' && (
        <div className="grid lg:grid-cols-[minmax(0,1.25fr)_minmax(290px,0.9fr)] gap-3 items-start">
          <div className="space-y-3">
            <DuelPyramid
              view={view}
              me={me}
              opp={opp}
              selectedSlot={validSelected?.slot ?? null}
              onSelectSlot={(slot) => setSelectedSlot(selectedSlot === slot ? null : slot)}
              interactive={isMyTurn && view.phase === 'play'}
            />

            {/* Desktop Action Dock for selected card */}
            <div className="hidden sm:block rounded-2xl border border-[#E5DAC5] bg-white/95 p-3 shadow-xs">
              <DuelPlayActionBar
                view={view}
                isMyTurn={isMyTurn}
                activeNickname={activePlayer?.nickname ?? ''}
                selectedCard={selectedCard}
                selectedCost={selectedCost}
                myCoins={me?.coins ?? 0}
                discardGold={discardGold}
                busy={busy}
                onBuild={() => validSelected && void submit({ type: 'build', slot: validSelected.slot })}
                onDiscard={() => validSelected && void submit({ type: 'discard', slot: validSelected.slot })}
              />
            </div>
          </div>

          <div className="space-y-3">
            {me && opp && (
              <DuelCityPanel
                view={view}
                player={me}
                opponent={opp}
                isTurn={view.phase !== 'finished' && view.currentSeat === me.seatIndex}
                isMe={mySeatIndex === me.seatIndex}
                selectedSlot={validSelected?.slot ?? null}
                busy={busy}
                onBuildWonder={(wonderId) =>
                  validSelected && void submit({ type: 'wonder', slot: validSelected.slot, wonderId })
                }
              />
            )}
            {opp && me && (
              <DuelCityPanel
                view={view}
                player={opp}
                opponent={me}
                isTurn={view.phase !== 'finished' && view.currentSeat === opp.seatIndex}
                isMe={mySeatIndex === opp.seatIndex}
                selectedSlot={null}
                busy={busy}
                onBuildWonder={() => {}}
              />
            )}

            {/* Duel Event Log */}
            <div className="rounded-2xl border border-[#E5DAC5] bg-white/95 p-3 space-y-1.5 shadow-xs">
              <div className="text-xs font-bold text-[#2C241D]">双城战报</div>
              <div className="max-h-36 overflow-y-auto space-y-1 text-[11px] text-[#5C4F42]">
                {view.log.slice(-12).reverse().map((line, i) => (
                  <p key={i} className="border-b border-[#F3EDE2] pb-1 last:border-b-0 leading-relaxed">
                    {line}
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Sticky Bottom Action Bar */}
      <div className="sm:hidden fixed inset-x-0 bottom-0 z-30 border-t border-[#DFD2BC] bg-[#FFFDF8]/96 backdrop-blur-md px-3 py-2.5 shadow-[0_-4px_16px_rgba(44,36,29,0.12)]">
        <DuelPlayActionBar
          view={view}
          isMyTurn={isMyTurn}
          activeNickname={activePlayer?.nickname ?? ''}
          selectedCard={selectedCard}
          selectedCost={selectedCost}
          myCoins={me?.coins ?? 0}
          discardGold={discardGold}
          busy={busy}
          onBuild={() => validSelected && void submit({ type: 'build', slot: validSelected.slot })}
          onDiscard={() => validSelected && void submit({ type: 'discard', slot: validSelected.slot })}
        />
      </div>

      {/* Rules Modal */}
      {showRules && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-[#FFFDF8] border border-[#E5DAC5] shadow-xl p-5 space-y-3 max-h-[85vh] overflow-y-auto text-xs text-[#4A3F35]">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#2C241D]">《双城对弈》三线制胜指南</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="p-1.5 rounded-xl text-[#786B5D] hover:bg-[#F3EDE2] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="space-y-2 leading-relaxed">
              <p><strong className="text-[#2C241D]">1. 三种直接制胜途径：</strong>① <strong>军事压倒</strong>：军势标推至对手端底线（±9 格）立即胜利；② <strong>科研圣殿</strong>：集齐 6 种不同科研符号立即胜利；③ <strong>终局积分</strong>：三纪元结束统计市政、科研、商贸、行会、奇观、发展印记、军分与余金（每 3 金换 1 分），总分最高者胜。</p>
              <p><strong className="text-[#2C241D]">2. 牌阵轮抽与翻面：</strong>第 I、II、III 纪元按正金字塔、倒金字塔与双峰菱阵摆出 20 张明暗交错的牌。只有最前方无上层遮挡的牌可选；取走后会把被解放且本为暗置的牌翻开。</p>
              <p><strong className="text-[#2C241D]">3. 资源贸易与免费连锁：</strong>缺少的资源每份按「2 + 对手对应固定产出」向银行购入（对应商贸卡可降至 1 金）；拥有前置建筑的连锁符号时直接免费建造！</p>
              <p><strong className="text-[#2C241D]">4. 奇观七座封顶：</strong>用任一可选牌埋入自己尚未动工的奇观即可筑成（全场累计建成 7 座奇观后，剩余第 8 座自动停工）。</p>
              <p><strong className="text-[#2C241D]">5. 科研成对领印记：</strong>每凑成 1 对相同的科研符号，立即免费领取 1 枚公开发展印记。</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DuelPlayActionBar({
  view,
  isMyTurn,
  activeNickname,
  selectedCard,
  selectedCost,
  myCoins,
  discardGold,
  busy,
  onBuild,
  onDiscard,
}: {
  view: DuelView;
  isMyTurn: boolean;
  activeNickname: string;
  selectedCard: ReturnType<typeof DUEL_CARD_BY_ID.get> | null;
  selectedCost: { cost: number; tradeFee: number; freeByChain: boolean } | null;
  myCoins: number;
  discardGold: number;
  busy: boolean;
  onBuild: () => void;
  onDiscard: () => void;
}) {
  if (view.phase === 'finished') {
    return (
      <div className="flex items-center gap-2 text-xs font-bold text-[#0F766E]">
        <Trophy size={15} /> 本场双城对决已公布结果。
      </div>
    );
  }
  if (!isMyTurn) {
    return (
      <div className="flex items-center gap-2 text-xs text-[#786B5D] font-semibold">
        <Hourglass size={15} className="text-[#D97706] shrink-0" />
        <span className="[overflow-wrap:anywhere]">等待 {activeNickname} 决策中…</span>
      </div>
    );
  }
  if (view.phase !== 'play') {
    return (
      <div className="flex items-center gap-2 text-xs font-bold text-[#9A3412]">
        <Sparkles size={15} /> 请先在上方完成当前特殊抉择。
      </div>
    );
  }
  if (!selectedCard || !selectedCost) {
    return (
      <div className="flex items-center gap-2 text-xs font-semibold text-[#9A3412]">
        <Swords size={15} className="shrink-0" />
        <span>先点击牌阵前方一张未遮挡的卡牌，再选择建造、弃牌换金或筑造奇观。</span>
      </div>
    );
  }

  const canAfford = myCoins >= selectedCost.cost;
  return (
    <div className="flex items-center justify-between gap-2 flex-wrap">
      <div className="min-w-0 text-xs flex items-center gap-2">
        <div className="w-9 h-6 rounded-md overflow-hidden border border-black/15 shrink-0 hidden sm:block">
          <img src={`/assets/duel/card-${selectedCard.color}.webp`} alt="" className="w-full h-full object-cover block" />
        </div>
        <div className="min-w-0">
          <div className="font-bold text-[#2C241D] flex items-center gap-1.5 flex-wrap">
            <span>已选：{selectedCard.name}</span>
            {selectedCard.costRes &&
              Object.entries(selectedCard.costRes).map(([r, n]) => (
                <span key={r} className="inline-flex items-center gap-0.5 text-[11px] text-[#5C4F42]">
                  <ResourceIcon res={r as DuelResource} size={12} />
                  {DUEL_RESOURCE_META[r as DuelResource].name}×{n}
                </span>
              ))}
          </div>
          <div className="text-[11px] text-[#786B5D]">
            也可直接点击我城卡片下方的「筑造此奇观」按钮将此牌埋入奇观
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          disabled={busy || !canAfford}
          onClick={onBuild}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#0F766E] text-white text-xs font-bold disabled:opacity-45 cursor-pointer"
        >
          <Hammer size={13} />
          {selectedCost.freeByChain
            ? '连锁免费建造'
            : selectedCost.cost === 0
              ? '免费建造'
              : `建造 (-${selectedCost.cost}金)`}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onDiscard}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#D97706] text-white text-xs font-bold cursor-pointer"
        >
          <Coins size={13} /> 弃牌 (+{discardGold}金)
        </button>
      </div>
    </div>
  );
}
