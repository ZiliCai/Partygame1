import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Hourglass, Layers, Sparkles, Trophy, X } from 'lucide-react';
import {
  MOSAIC_COLORS,
  MOSAIC_COLOR_META,
  type MosaicAction,
  type MosaicColor,
  type MosaicView,
  type RoomState,
} from '@partygame/shared';
import { EmoteButton } from '../EmoteBar';
import { sound } from '../../lib/sound';
import { FirstPlayerSeal, MosaicTile } from './MosaicPieces';
import {
  CompactOpponentBoard,
  MosaicPlayerBoard,
  type MosaicSelection,
} from './MosaicPlayerBoard';
import './mosaic.css';
import { MarkedLog } from '../LogText';

interface Props {
  room: RoomState;
  view: MosaicView;
  mySeatIndex: number | null;
  onAction: (action: MosaicAction) => Promise<void>;
  onEmote: (emoteId: string) => void;
}

function groupColors(tiles: MosaicColor[]): Array<{ color: MosaicColor; count: number }> {
  const counts: Partial<Record<MosaicColor, number>> = {};
  for (const t of tiles) counts[t] = (counts[t] ?? 0) + 1;
  return MOSAIC_COLORS.filter((c) => (counts[c] ?? 0) > 0).map((c) => ({
    color: c,
    count: counts[c]!,
  }));
}

export function MosaicGameView({ view, mySeatIndex, onAction, onEmote }: Props) {
  const [busy, setBusy] = useState(false);
  const [selection, setSelection] = useState<MosaicSelection | null>(null);
  const [showRules, setShowRules] = useState(false);
  const prevSeqRef = useRef<number>(view.seq);
  const prevPhaseRef = useRef<string>(view.phase);

  const isMyTurn =
    view.phase === 'draft' && mySeatIndex !== null && view.currentSeat === mySeatIndex;

  // Clear selection whenever turn or phase shifts.
  useEffect(() => {
    setSelection(null);
  }, [view.turnCount, view.round, view.currentSeat, view.phase]);

  // Audio cues for picks, round scores, and victory.
  useEffect(() => {
    const prev = prevSeqRef.current;
    if (view.seq > prev) {
      const fresh = view.events.filter((e) => e.seq > prev);
      for (const ev of fresh) {
        if (ev.kind === 'pick') sound.playStep();
        else if (ev.kind === 'round_score') sound.playFinalRound();
      }
      prevSeqRef.current = view.seq;
    }
    if (view.phase === 'finished' && prevPhaseRef.current !== 'finished') {
      sound.playWin();
    }
    prevPhaseRef.current = view.phase;
  }, [view.seq, view.events, view.phase]);

  const myPlayer = useMemo(
    () =>
      (mySeatIndex !== null
        ? view.players.find((p) => p.seatIndex === mySeatIndex)
        : view.players[0]) ?? view.players[0],
    [view.players, mySeatIndex],
  );

  const opponents = useMemo(
    () => view.players.filter((p) => p.seatIndex !== myPlayer.seatIndex),
    [view.players, myPlayer.seatIndex],
  );

  const activePlayer = view.players.find((p) => p.seatIndex === view.currentSeat);
  const centerGroups = useMemo(() => groupColors(view.center), [view.center]);

  const handleSelectPile = (source: 'center' | number, color: MosaicColor, count: number) => {
    if (!isMyTurn || busy) return;
    if (selection && selection.source === source && selection.color === color) {
      setSelection(null);
      return;
    }
    setSelection({
      source,
      color,
      count,
      tookFirst: source === 'center' && view.firstPlayerTokenInCenter,
    });
  };

  const handleCommitRow = async (targetRow: number) => {
    if (!selection || !isMyTurn || busy) return;
    setBusy(true);
    try {
      await onAction({
        type: 'pick',
        source: selection.source,
        color: selection.color,
        targetRow,
      });
      setSelection(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mosaic-game">
      {/* Top Status Strip */}
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#E5DAC5] bg-white/95 px-3 py-2 shadow-xs">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFEFF] border border-[#A5F3FC] px-2.5 py-1 text-xs font-bold text-[#0E7490]">
            <Layers size={13} />
            第 {view.round} 轮
          </span>
          <span className="text-xs font-semibold text-[#5C4F42]">
            {view.config.wallPreset === 'latin' ? '随机拉丁墙' : '经典斜纹墙'}
          </span>
          <span className="text-[11px] text-[#786B5D]">
            布袋余 {view.bagCount} · 窑渣堆 {view.discardCount}
          </span>
          {view.phase === 'finished' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
              <Trophy size={13} /> 终局大赏已结算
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

      {/* Turn / Selection Instruction Strip */}
      <div className="rounded-2xl border border-[#E5DAC5] bg-[#FFFDF8] px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 flex-wrap shadow-xs">
        {view.phase === 'finished' ? (
          <div className="flex items-center gap-2 font-bold text-[#0F766E]">
            <Trophy size={15} />
            对局结束！可查看下方终局花墙与排行榜。
          </div>
        ) : isMyTurn ? (
          selection ? (
            <div className="flex items-center gap-2 flex-wrap w-full justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <MosaicTile color={selection.color} size={22} selected />
                <span className="font-bold text-[#0E7490]">
                  拿 {selection.count} 枚{MOSAIC_COLOR_META[selection.color].name}砖
                  {selection.tookFirst ? '（连同先手标记，-1 分）' : ''}：点你展板上亮起的一行，或放进负分槽
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelection(null)}
                className="px-2.5 py-1 rounded-lg border border-[#DFD2BC] bg-white text-[11px] font-bold text-[#5C4F42] cursor-pointer"
              >
                重选
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 font-semibold text-[#0E7490]">
              <Sparkles size={15} className="shrink-0" />
              轮到你了：在圆盘或中央池点一种颜色，拿走这一色的全部瓷砖
            </div>
          )
        ) : (
          <div className="flex items-center gap-2 text-[#786B5D] font-semibold">
            <Hourglass size={15} className="text-[#D97706] shrink-0" />
            <span className="[overflow-wrap:anywhere]">
              等待 {activePlayer?.nickname ?? '对手'} 挑砖中…
            </span>
          </div>
        )}
      </div>

      {/* Workspace Grid: Left Saucers + Center Pool | Right My Board */}
      <div className="mosaic-main">
        {/* Supply Zone: Saucers + Center */}
        <div className="rounded-3xl border border-[#E5DAC5] bg-[#FAF4E8]/90 p-3 space-y-2.5 shadow-xs">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#2C241D]">工坊圆盘 · 还剩 {view.factories.filter((f) => f.length > 0).length} 盘</span>
            <span className="text-[11px] text-[#786B5D]">同盘剩下的砖会滑进中央池</span>
          </div>

          <div className="mosaic-factories">
            {view.factories.map((saucer, fIdx) => {
              const empty = saucer.length === 0;
              const isSelectedSaucer = selection?.source === fIdx;
              return (
                <div
                  key={fIdx}
                  className={`mosaic-saucer flex items-center justify-center ${
                    isSelectedSaucer ? 'mosaic-saucer-selected' : ''
                  } ${empty ? 'opacity-45' : ''}`}
                >
                  <img
                    src="/assets/mosaic/saucer-bg.webp"
                    alt=""
                    className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
                  />

                  {empty ? (
                    <span className="relative text-[10px] font-semibold text-[#8C7E6F]">已空</span>
                  ) : (
                    <div className="mosaic-factory-tiles relative grid grid-cols-2">
                      {saucer.map((clr, tIdx) => {
                        const cnt = saucer.filter((c) => c === clr).length;
                        const activeClr = selection?.source === fIdx && selection.color === clr;
                        return (
                          <button
                            key={tIdx}
                            type="button"
                            disabled={!isMyTurn || busy}
                            onClick={() => handleSelectPile(fIdx, clr, cnt)}
                            className={`rounded-lg transition ${
                              isMyTurn ? 'cursor-pointer hover:scale-105' : 'cursor-default'
                            }`}
                          >
                            <MosaicTile color={clr} size={30} selected={activeClr} />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Center Pool */}
          <div className="mosaic-pool">
            <div className="mosaic-pool-head">
              <span className="mosaic-pool-title">中央池</span>
              <span className="mosaic-pool-note">
                {view.firstPlayerTokenInCenter
                  ? '第一个从这里拿砖的人，连先手标记一起拿走（-1 分）'
                  : '先手标记已经被拿走了'}
              </span>
            </div>
            <div className="mosaic-pool-tray">
              {view.firstPlayerTokenInCenter && (
                <span className="mosaic-pool-first" title="先手标记：下一轮先选砖，本轮扣 1 分">
                  <FirstPlayerSeal size={30} />
                  <span>先手 -1</span>
                </span>
              )}
              {centerGroups.length === 0 ? (
                <span className="mosaic-pool-empty">圆盘里剩下的砖会滑到这里</span>
              ) : (
                centerGroups.map(({ color, count }) => {
                  const active = selection?.source === 'center' && selection.color === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      disabled={!isMyTurn || busy}
                      onClick={() => handleSelectPile('center', color, count)}
                      className="mosaic-pool-pile"
                      data-active={active || undefined}
                      data-clickable={isMyTurn || undefined}
                      aria-label={`${MOSAIC_COLOR_META[color].name}砖 ${count} 枚`}
                    >
                      <span className="mosaic-pool-stack">
                        {Array.from({ length: Math.min(count, 3) }).map((_, i) => (
                          <span key={i} className="mosaic-pool-stack-tile" style={{ zIndex: 3 - i }}>
                            <MosaicTile color={color} size={30} selected={active && i === 0} />
                          </span>
                        ))}
                      </span>
                      <span className="mosaic-pool-count">×{count}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* My Main Interactive Board */}
        <MosaicPlayerBoard
          player={myPlayer}
          wallPattern={view.wallPattern}
          isTurn={view.phase === 'draft' && view.currentSeat === myPlayer.seatIndex}
          isMe={mySeatIndex === myPlayer.seatIndex}
          selection={selection}
          busy={busy}
          onPlaceRow={(r) => void handleCommitRow(r)}
        />
      </div>

      {/* Opponents Row */}
      <div className="mosaic-opponents">
        {opponents.map((opp) => (
          <CompactOpponentBoard
            key={opp.seatIndex}
            player={opp}
            wallPattern={view.wallPattern}
            isTurn={view.phase === 'draft' && view.currentSeat === opp.seatIndex}
          />
        ))}
      </div>

      {/* Round Summary + Log Feed */}
      <div className="rounded-2xl border border-[#E5DAC5] bg-white/95 p-3 space-y-2 shadow-xs">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-[#2C241D]">工坊记录</span>
          {view.lastRoundDeltas && (
            <span className="text-[11px] font-semibold text-[#0E7490]">
              上轮结算：
              {view.players
                .map((p) => {
                  const d = view.lastRoundDeltas![p.seatIndex];
                  return d ? `${p.nickname} +${d.wallPts}${d.floorPts < 0 ? `${d.floorPts}` : ''}` : '';
                })
                .filter(Boolean)
                .join(' · ')}
            </span>
          )}
        </div>
        <div className="max-h-36 overflow-y-auto space-y-1 text-[11px] text-[#5C4F42]">
          {view.log.slice(-12).reverse().map((line, idx) => (
            <p key={idx} className="border-b border-[#F3EDE2] pb-1 last:border-b-0 leading-relaxed">
              <MarkedLog text={line} names={view.players.map((p) => ({ name: p.nickname }))} terms={Object.values(MOSAIC_COLOR_META).map((m) => m.name)} />
            </p>
          ))}
        </div>
      </div>

      {/* Rules Modal */}
      {showRules && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-[#FFFDF8] border border-[#E5DAC5] shadow-xl p-5 space-y-3 max-h-[85vh] overflow-y-auto text-xs text-[#4A3F35]">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#2C241D]">《琉璃拼砖》工坊拼贴指南</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="p-1.5 rounded-xl text-[#786B5D] hover:bg-[#F3EDE2] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="space-y-2 leading-relaxed">
              <p><strong className="text-[#2C241D]">1. 轮流取砖：</strong>每轮按人数摆出 5 / 7 / 9 只工坊圆盘，每盘 4 枚琉璃砖。轮到你时，可从任一圆盘取走<strong>某一种颜色的全部瓷砖</strong>（同盘余下的砖自动滑入中央余料区），或直接从中央余料区取走任一色全部瓷砖（本轮首位从中央取砖的玩家同时拿走先手标记 1，并落入负分槽）。</p>
              <p><strong className="text-[#2C241D]">2. 备砖排槽：</strong>取来的瓷砖须选入左侧 1–5 号备砖行之一（同一行只能放同一种颜色，且花墙对应行尚未贴过该色），多出容量上限或主动放弃的瓷砖落入底部负分槽。</p>
              <p><strong className="text-[#2C241D]">3. 上墙连携计分：</strong>当圆盘与中央池全部取空，立即进入拼贴结算：凡铺满的备砖行取 1 枚贴上右侧 5×5 花墙对应格（余砖入窑渣堆），按<strong>横纵相连块数</strong>计分（孤立 1 分，若同时横纵相连则两向长度相加！）；随后扣除负分槽点数（总分最低扣至 0）。</p>
              <p><strong className="text-[#2C241D]">4. 终局大赏：</strong>任意一位工匠拼满任意 1 整横行后触发终局。额外结算每整行 <strong>+2 分</strong>、每整列 <strong>+7 分</strong>、每集齐 5 枚同色 <strong>+10 分</strong>，总分最高者胜。</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
