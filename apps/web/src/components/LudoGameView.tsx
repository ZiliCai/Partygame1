import { useEffect, useMemo, useRef, useState } from 'react';
import { Dices, Plane, Sparkles, Swords, Flag, Zap } from 'lucide-react';
import {
  GOAL_PROGRESS,
  LUDO_COLOR_META,
  ludoEngine,
  type LudoEventLog,
  type LudoPlayerState,
  type LudoState,
  type RoomState,
} from '@partygame/shared';
import { useLudoPlayback } from '../hooks/useLudoPlayback';
import { sound } from '../lib/sound';
import { EmoteButton } from './EmoteBar';
import { isOnButton, isTypingTarget, useFinePointer, useGameLayout } from '../lib/gameLayout';
import { LudoBoard } from './LudoBoard';
import { MarkedLog } from './LogText';

interface LudoGameViewProps {
  room: RoomState;
  state: LudoState;
  mySeatIndex: number | null;
  onRoll: () => Promise<void>;
  onMove: (pieceId: number) => void;
  onEmote: (emoteId: string) => void;
}

const PLANE_ICON =
  'M0,-30 C4,-30 5,-24 5,-18 L5,-6 L28,6 L28,12 L5,6 L4,20 L12,26 L12,30 L0,27 L-12,30 L-12,26 L-4,20 L-5,6 L-28,12 L-28,6 L-5,-6 L-5,-18 C-5,-24 -4,-30 0,-30 Z';

function PlaneBadge({ color, size = 30 }: { color: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="-36 -36 72 72" className="shrink-0">
      <circle r="34" fill={color} />
      <circle r="34" fill="url(#hud-shine)" />
      <path d={PLANE_ICON} fill="#FFFFFF" transform="rotate(45) scale(0.82)" />
    </svg>
  );
}

function PieceDots({ player }: { player: LudoPlayerState }) {
  const meta = LUDO_COLOR_META[player.color];
  const sorted = [...player.pieces].sort((a, b) => b.progress - a.progress);
  return (
    <div className="flex items-center gap-[3px]">
      {sorted.map((p) => {
        const done = p.progress === GOAL_PROGRESS;
        const flying = p.progress >= -1 && !done;
        return (
          <span
            key={p.id}
            className="w-[9px] h-[9px] rounded-full"
            style={{
              background: done ? meta.hex : flying ? '#FFFFFF' : '#E3DACB',
              boxShadow: flying ? `inset 0 0 0 2px ${meta.hex}` : undefined,
            }}
          />
        );
      })}
    </div>
  );
}

function LogDot({ log }: { log: LudoEventLog }) {
  const Icon = LOG_ICON[log.kind];
  return (
    <span
      className="w-4 h-4 rounded-full shrink-0 flex items-center justify-center"
      style={{ background: LUDO_COLOR_META[log.color].hex }}
    >
      {Icon ? <Icon className="w-2.5 h-2.5 text-white" strokeWidth={3} /> : null}
    </span>
  );
}

const LOG_ICON: Partial<Record<LudoEventLog['kind'], typeof Plane>> = {
  takeoff: Plane,
  flight: Sparkles,
  jump: Zap,
  capture: Swords,
  penalty: Swords,
  finish: Flag,
  roll: Dices,
};

export function LudoGameView({ room, state, mySeatIndex, onRoll, onMove, onEmote }: LudoGameViewProps) {
  const playback = useLudoPlayback(state);
  const shown = playback.shown;
  const [rollPending, setRollPending] = useState(false);

  const current = shown.players[shown.currentTurnIdx] ?? null;
  const currentMeta = current ? LUDO_COLOR_META[current.color] : null;
  const isMyTurn = Boolean(current && mySeatIndex !== null && current.seatIndex === mySeatIndex);
  const ready = !playback.busy;
  const canRoll = isMyTurn && shown.phase === 'roll' && ready && !rollPending;

  const movablePieceIds = useMemo(() => {
    if (!ready || mySeatIndex === null) return [];
    return ludoEngine
      .getLegalActions(shown, mySeatIndex)
      .filter((a): a is { type: 'move'; pieceId: number } => a.type === 'move')
      .map((a) => a.pieceId);
  }, [ready, shown, mySeatIndex]);

  // "轮到你了" banner whenever the turn comes to me
  const [banner, setBanner] = useState(0);
  const lastTurnRef = useRef<string>('');
  useEffect(() => {
    const key = `${shown.turnCount}-${shown.currentTurnIdx}`;
    if (isMyTurn && shown.phase === 'roll' && ready && lastTurnRef.current !== key) {
      lastTurnRef.current = key;
      setBanner((b) => b + 1);
    }
  }, [isMyTurn, ready, shown.phase, shown.turnCount, shown.currentTurnIdx]);
  const [bannerVisible, setBannerVisible] = useState(false);
  useEffect(() => {
    if (!banner) return;
    setBannerVisible(true);
    const id = setTimeout(() => setBannerVisible(false), 1300);
    return () => clearTimeout(id);
  }, [banner]);

  // Win fanfare once the finished state is actually on screen
  const wonRef = useRef(false);
  useEffect(() => {
    if (shown.phase === 'finished' && !wonRef.current) {
      wonRef.current = true;
      sound.playWin();
    }
  }, [shown.phase]);

  // The dice stays "held" from the tap until the throw for that roll starts playing.
  const pendingRollKeyRef = useRef<number | null>(null);
  useEffect(() => {
    if (pendingRollKeyRef.current !== null && playback.dice.rollKey !== pendingRollKeyRef.current) {
      pendingRollKeyRef.current = null;
      setRollPending(false);
    }
  }, [playback.dice.rollKey]);

  const handleRoll = async () => {
    if (!canRoll) return;
    sound.unlock();
    pendingRollKeyRef.current = playback.dice.rollKey;
    setRollPending(true);
    try {
      await onRoll();
    } catch {
      pendingRollKeyRef.current = null;
      setRollPending(false);
      return;
    }
    // Safety net: never stay held if no new roll shows up
    setTimeout(() => {
      if (pendingRollKeyRef.current !== null) {
        pendingRollKeyRef.current = null;
        setRollPending(false);
      }
    }, 2500);
  };

  const latestLog = shown.logs[shown.logs.length - 1];

  /* Screen size: phones keep the original column; tablets and desktops put the players beside the board. */
  const { ref: rootRef, width, viewH, layout, wide, wideH } = useGameLayout<HTMLDivElement>();
  const SIDE_W = 300;
  const boardSize = wide
    ? Math.min(wideH - 8, width - SIDE_W - 12 - 8, 960)
    : layout === 'medium'
      ? Math.min(width, viewH - 228, 760)
      : undefined;
  const finePointer = useFinePointer();

  /* Keyboard: Space/Enter rolls (or moves the only movable plane), 1–4 pick a plane. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTypingTarget(e)) return;
      const primary = e.key === ' ' || e.key === 'Enter';
      if (primary && isOnButton(e)) return;
      if (primary && canRoll) {
        e.preventDefault();
        void handleRoll();
        return;
      }
      if (!isMyTurn || shown.phase !== 'move' || !ready) return;
      const n = Number(e.key);
      const id = primary && movablePieceIds.length === 1 ? movablePieceIds[0] : n >= 1 && n <= 4 ? n - 1 : null;
      if (id !== null && movablePieceIds.includes(id)) {
        e.preventDefault();
        onMove(id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const playersEl = (
          <div className={wide ? 'flex flex-col gap-2.5' : 'flex justify-start gap-1.5'}>
      {shown.players.map((pl, idx) => {
        const meta = LUDO_COLOR_META[pl.color];
        const isTurn = shown.phase !== 'finished' && idx === shown.currentTurnIdx;
        const seat = room.seats.find((s) => s.seatIndex === pl.seatIndex);
        const isMe = pl.seatIndex === mySeatIndex;
        const done = pl.pieces.filter((p) => p.progress === GOAL_PROGRESS).length;
        return (
          <div
            key={pl.seatIndex}
            className={`relative shrink-0 rounded-2xl flex border transition-all duration-300 ${
              wide ? 'w-full flex-row items-center gap-2.5 px-3 py-2' : 'w-[calc((100%-18px)/4)] px-1.5 pt-2 pb-1.5 flex-col items-center gap-1'
            } ${
              isTurn ? 'bg-white -translate-y-0.5 shadow-[0_6px_16px_rgba(80,55,20,0.16)]' : 'bg-[#FFFDF9]/85 border-[#E7DFD1]'
            }`}
            style={isTurn ? { borderColor: meta.hex, boxShadow: `0 6px 18px ${meta.hex}33` } : undefined}
          >
            {isTurn && (
              <span
                className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full px-1.5 py-px text-[9px] font-bold text-white whitespace-nowrap"
                style={{ background: meta.hex }}
              >
                {shown.phase === 'move' ? '选飞机' : '掷骰中'}
              </span>
            )}
            <div className="relative">
              <PlaneBadge color={meta.hex} size={34} />
              {pl.isBot && (
                <span className="absolute -bottom-1 -right-2 rounded-full bg-[#2C241D] text-white text-[8px] font-bold px-1 leading-[13px]">
                  AI
                </span>
              )}
              {isMe && (
                <span className="absolute -bottom-1 -right-2 rounded-full bg-[#D97706] text-white text-[8px] font-bold px-1 leading-[13px]">
                  我
                </span>
              )}
            </div>
            <span
              className={`font-bold text-[#2C241D] [overflow-wrap:anywhere] leading-tight ${wide ? 'flex-1 min-w-0 text-left text-[13px]' : 'w-full text-center text-[11px]'}`}
            >
              {pl.nickname}
            </span>
            <div className="flex items-center gap-1">
              <PieceDots player={pl} />
              <span className="text-[11px] font-bold text-[#8C7E6F] tabular-nums">{done}/4</span>
            </div>
            {!pl.isBot && seat && !seat.connected && (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-500" title="离线" />
            )}
          </div>
        );
      })}
    </div>
  );
  const boardEl = (
    <div className={`relative flex items-center ${wide ? 'min-h-0 justify-center' : 'flex-1'}`}>
      <LudoBoard
        state={shown}
        movablePieceIds={movablePieceIds}
        mySeatIndex={mySeatIndex}
        onSelectPiece={onMove}
        tracks={playback.active?.tracks}
        overrides={playback.overrides}
        bursts={playback.active?.bursts}
        t={playback.t}
        size={boardSize}
        dice={{
          value: playback.dice.value,
          rollKey: playback.dice.rollKey,
          canRoll,
          pending: rollPending,
          onRoll: () => void handleRoll(),
        }}
      />
      {bannerVisible && currentMeta && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div
            key={banner}
            className="animate-turn-banner rounded-2xl px-5 py-2.5 text-white text-base font-black tracking-wide shadow-xl"
            style={{ background: `linear-gradient(135deg, ${currentMeta.hex}, ${currentMeta.borderHex})` }}
          >
            轮到你了！
          </div>
        </div>
      )}
    </div>
  );
  const barEl = (
    <div className={wide ? 'pb-2' : 'sticky bottom-0 z-30 mt-auto pt-2 safe-bottom'}>
      <div
        className={`game-bar flex gap-2 ${
          wide ? 'flex-col items-stretch px-3 py-2.5' : 'items-center pl-3 pr-1.5 py-1.5'
        }`}
      >
        <div className="flex-1 min-w-0">
          {latestLog && (
            <div key={latestLog.id} className="animate-log-in flex items-center gap-1.5 text-xs leading-5">
              <LogDot log={latestLog} />
              <span className="truncate font-semibold text-[#2C241D]"><MarkedLog text={latestLog.text} names={shown.players.map((p) => ({ name: p.nickname, color: LUDO_COLOR_META[p.color].hex }))} terms={Object.values(LUDO_COLOR_META).map((m) => m.name)} /></span>
            </div>
          )}
          <div className="flex items-center gap-1.5 text-[11px] leading-4 text-[#8C7E6F] mt-0.5 whitespace-nowrap">
            {isMyTurn && shown.phase === 'move' && ready ? (
              <span className="font-bold" style={{ color: currentMeta!.borderHex }}>
                掷出 {shown.lastRoll} 点 · 点击闪烁的飞机
              </span>
            ) : canRoll ? (
              <span className="font-bold" style={{ color: currentMeta!.borderHex }}>
                轮到你了 · 点骰子掷骰
              </span>
            ) : current && shown.phase !== 'finished' ? (
              <>
                <span className="w-2 h-2 rounded-full shrink-0" style={{ background: currentMeta!.hex }} />
                <span className="truncate">
                  {isMyTurn ? '你的飞机' : current.nickname}
                  {playback.dice.rolling ? ' 掷骰中' : shown.phase === 'move' ? ' 选择飞机中' : ' 准备掷骰'}
                </span>
                <span className="thinking-dots" aria-hidden>
                  <i />
                  <i />
                  <i />
                </span>
              </>
            ) : (
              <span>对局已结束</span>
            )}
            <span className="ml-auto shrink-0 tabular-nums">第 {shown.turnCount} 步</span>
          </div>
        </div>

        <div className={wide ? 'flex items-center justify-end gap-2' : 'contents'}>
          {canRoll && (
            <button
              type="button"
              onClick={() => void handleRoll()}
              className="shrink-0 flex items-center gap-1.5 rounded-2xl px-4 h-11 text-white text-sm font-black shadow-md active:scale-[0.96] transition fx-ripple"
              style={{ background: `linear-gradient(135deg, ${currentMeta!.hex}, ${currentMeta!.borderHex})` }}
            >
              <Dices className="w-4 h-4" />
              <span>掷骰</span>
              {finePointer && <kbd className="ml-0.5 rounded-[5px] bg-white/20 px-1 font-sans text-[10px] leading-[16px]">空格</kbd>}
            </button>
          )}
          <EmoteButton onSend={onEmote} />
        </div>
      </div>
    </div>
  );

  return (
    <div
      ref={rootRef}
      className={wide ? 'grid gap-3 min-h-0' : 'flex-1 flex flex-col gap-2 min-h-0'}
      style={
        wide
          ? { height: wideH, gridTemplateColumns: `${SIDE_W}px ${(boardSize ?? 0) + 8}px`, justifyContent: 'center' }
          : undefined
      }
    >
      <svg width="0" height="0" className="absolute">
        <defs>
          <radialGradient id="hud-shine" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
            <stop offset="60%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>
        </defs>
      </svg>

      {wide ? (
        <>
          {/* Side panel: players, actions and the latest events */}
          <div className="min-h-0 overflow-y-auto flex flex-col gap-2.5 pt-3 px-0.5 [&>*]:shrink-0">
            {playersEl}
            <div className="rounded-[18px] bg-[#FFFDF9]/90 border border-[#E7DFD1] px-3 py-2.5">
              <h3 className="text-[12px] font-black text-[#2C241D] mb-1">最近动态</h3>
              <ol className="flex flex-col gap-1">
                {[...shown.logs].reverse().slice(0, 8).map((log) => (
                  <li key={log.id} className="flex items-center gap-1.5 text-[12px] leading-[17px] text-[#574C41]">
                    <LogDot log={log} />
                    <span className="min-w-0 break-words">
                      <MarkedLog text={log.text} names={shown.players.map((p) => ({ name: p.nickname, color: LUDO_COLOR_META[p.color].hex }))} terms={Object.values(LUDO_COLOR_META).map((m) => m.name)} />
                    </span>
                  </li>
                ))}
              </ol>
              {finePointer && <p className="mt-1.5 text-[11px] text-[#A89A8A]">键盘：空格 掷骰，1–4 选飞机</p>}
            </div>
            <div className="sticky bottom-0 z-10 mt-auto">{barEl}</div>
          </div>
          {boardEl}
        </>
      ) : (
        <>
          {playersEl}
          {/* Board (centered in whatever height is left) */}
          {boardEl}
          {/* Bottom bar: latest event + what to do now (dice lives on the board) */}
          {barEl}
        </>
      )}
    </div>
  );
}
