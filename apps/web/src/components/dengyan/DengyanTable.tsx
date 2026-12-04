import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Flame } from 'lucide-react';
import {
  isBombKind,
  type DengyanCard,
  type DengyanCombo,
  type DengyanPublicPlayer,
  type DengyanView,
  type RoomSeat,
} from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { AiLevelChip, AiMark } from '../AiMark';
import { DetailSheet } from '../GrowthArt';
import { DealerButton } from '../holdem/HoldemCards';
import { MemberMark } from '../MemberMark';
import { TableTurnPointer } from '../TableTurnPointer';
import { DyCard } from './DengyanCards';

/**
 * Desktop (5:3 horizontal cherrywood stadium table) clockwise opponent anchors riding the rail.
 * Calibrated for 2-6 players (1-5 opponents) leaving y=77%-99% clean for the viewer's integrated hand & score.
 */
const OPPONENT_POSITIONS: Record<number, Array<{ x: number; y: number }>> = {
  1: [{ x: 50, y: 14 }],
  2: [
    { x: 25, y: 16 },
    { x: 75, y: 16 },
  ],
  3: [
    { x: 12.7, y: 44 },
    { x: 50, y: 14 },
    { x: 87.3, y: 44 },
  ],
  4: [
    { x: 14.5, y: 63 },
    { x: 22, y: 16.5 },
    { x: 78, y: 16.5 },
    { x: 85.5, y: 63 },
  ],
  5: [
    { x: 14.5, y: 64 },
    { x: 15.5, y: 28 },
    { x: 50, y: 14 },
    { x: 84.5, y: 28 },
    { x: 85.5, y: 64 },
  ],
};

/**
 * Phone table: opponents ride the left and right rails (pinned to the edges in CSS, so `x` only says
 * which side) plus one on the top rail. The table fills the screen width and its height follows the
 * screen, so `y` is spread for a table anywhere from squat to 3:4.
 */
const MOBILE_OPPONENT_POSITIONS: Record<number, Array<{ x: number; y: number }>> = {
  1: [{ x: 50, y: 0 }],
  2: [
    { x: 0, y: 26 },
    { x: 100, y: 26 },
  ],
  3: [
    { x: 0, y: 46 },
    { x: 50, y: 0 },
    { x: 100, y: 46 },
  ],
  4: [
    { x: 0, y: 72 },
    { x: 0, y: 30 },
    { x: 100, y: 30 },
    { x: 100, y: 72 },
  ],
  5: [
    { x: 0, y: 74 },
    { x: 0, y: 36 },
    { x: 50, y: 0 },
    { x: 100, y: 36 },
    { x: 100, y: 74 },
  ],
};

/** Which rail a phone seat sits on; the seat is pinned to that edge. */
function mobileSide(pos: { x: number }): 'l' | 'r' | 't' {
  return pos.x < 35 ? 'l' : pos.x > 65 ? 'r' : 't';
}

/** Rough centre of a pinned phone seat, for flying cards and the turn pointer. */
function mobileAnchor(pos: { x: number; y: number }): { x: number; y: number } {
  const side = mobileSide(pos);
  return side === 'l' ? { x: 15, y: pos.y } : side === 'r' ? { x: 85, y: pos.y } : { x: 50, y: 14 };
}

interface CardFlight {
  id: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  kind: 'draw' | 'play';
}

interface Props {
  view: DengyanView;
  seats: RoomSeat[];
  mySeatIndex: number | null;
  myRoomSeat?: RoomSeat;
  selected: DengyanCard[];
  onToggleCard: (card: DengyanCard) => void;
  activeCombo: DengyanCombo | null;
  noPlayAtAll: boolean;
}

export function DengyanTable({
  view,
  seats,
  mySeatIndex,
  myRoomSeat,
  selected,
  onToggleCard,
  activeCombo,
  noPlayAtAll,
}: Props) {
  const [inspectSeat, setInspectSeat] = useState<number | null>(null);
  const [deskErr, setDeskErr] = useState(false);
  const [mobErr, setMobErr] = useState(false);
  const [flights, setFlights] = useState<CardFlight[]>([]);
  const [bombFlash, setBombFlash] = useState<string | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const ordered = useMemo(
    () => [...view.players].sort((a, b) => a.seatIndex - b.seatIndex),
    [view.players],
  );
  const anchorSeat = mySeatIndex ?? ordered[0]?.seatIndex ?? 0;
  const anchorIdx = Math.max(0, ordered.findIndex((p) => p.seatIndex === anchorSeat));
  const opponents = useMemo(() => {
    const out: DengyanPublicPlayer[] = [];
    for (let i = 1; i < ordered.length; i++) {
      out.push(ordered[(anchorIdx + i) % ordered.length]);
    }
    return out;
  }, [ordered, anchorIdx]);

  const oppKey = Math.min(5, Math.max(1, opponents.length));
  const positions = OPPONENT_POSITIONS[oppKey] ?? OPPONENT_POSITIONS[1];
  const mobilePositions = MOBILE_OPPONENT_POSITIONS[oppKey] ?? positions;
  const centerTopNum = 43;
  const mobileCenterTopNum = 49;

  const seatCoordMap = useMemo(() => {
    const map = new Map<number, { x: number; y: number }>();
    opponents.forEach((p, i) => map.set(p.seatIndex, positions[i] ?? { x: 50, y: 20 }));
    map.set(anchorSeat, { x: 50, y: 88 });
    return map;
  }, [opponents, positions, anchorSeat]);

  const mobileSeatCoordMap = useMemo(() => {
    const map = new Map<number, { x: number; y: number }>();
    opponents.forEach((p, i) => map.set(p.seatIndex, mobileAnchor(mobilePositions[i] ?? { x: 50, y: 0 })));
    map.set(anchorSeat, { x: 50, y: 100 });
    return map;
  }, [opponents, mobilePositions, anchorSeat]);

  const prevSeqRef = useRef<{ seq: number; playSeq: number; drawSeq: number }>({
    seq: view.seq,
    playSeq: view.lastPlay?.seq ?? -1,
    drawSeq: view.lastDraw?.seq ?? -1,
  });

  useEffect(() => {
    const prev = prevSeqRef.current;
    const playSeq = view.lastPlay?.seq ?? -1;
    const drawSeq = view.lastDraw?.seq ?? -1;
    prevSeqRef.current = { seq: view.seq, playSeq, drawSeq };

    const timers: number[] = [];
    const added: CardFlight[] = [];
    // Cards fly from where the seat is drawn: phone tables pin seats to the edges.
    const coords = (stageRef.current?.offsetWidth ?? 1000) <= 640 ? mobileSeatCoordMap : seatCoordMap;

    if (view.lastPlay && playSeq !== prev.playSeq) {
      const from = coords.get(view.lastPlay.seatIndex) ?? { x: 50, y: 25 };
      added.push({
        id: `play-${playSeq}`,
        fromX: from.x,
        fromY: from.y,
        toX: 50,
        toY: centerTopNum + 4,
        kind: 'play',
      });
      if (isBombKind(view.lastPlay.combo.kind)) {
        setBombFlash(view.lastPlay.combo.label);
        timers.push(window.setTimeout(() => setBombFlash(null), 1300));
      }
    }

    if (view.lastDraw && drawSeq !== prev.drawSeq) {
      const to = coords.get(view.lastDraw.seatIndex) ?? { x: 50, y: 25 };
      added.push({
        id: `draw-${drawSeq}`,
        fromX: 50,
        fromY: centerTopNum - 14,
        toX: to.x,
        toY: to.y,
        kind: 'draw',
      });
    }

    if (added.length > 0) {
      setFlights((cur) => [...cur.slice(-6), ...added]);
      timers.push(
        window.setTimeout(() => {
          const ids = new Set(added.map((x) => x.id));
          setFlights((cur) => cur.filter((x) => !ids.has(x.id)));
        }, 620),
      );
    }

    return () => {
      for (const t of timers) window.clearTimeout(t);
    };
  }, [view.seq, view.lastPlay, view.lastDraw, seatCoordMap, mobileSeatCoordMap, centerTopNum]);

  const seatMap = new Map(seats.map((s) => [s.seatIndex, s]));
  const inspectPlayer = inspectSeat !== null ? view.players.find((p) => p.seatIndex === inspectSeat) ?? null : null;
  const inspectRoomSeat = inspectSeat !== null ? seatMap.get(inspectSeat) : undefined;
  const trickOwner = view.trick ? view.players.find((p) => p.seatIndex === view.trick!.seatIndex) : null;
  const me = mySeatIndex !== null ? view.players.find((p) => p.seatIndex === mySeatIndex) ?? null : null;
  const isMyTurn = view.phase === 'playing' && me !== null && view.currentSeat === me.seatIndex;
  const isMyDealer = me !== null && view.dealerSeat === me.seatIndex;
  const currentActor = view.players.find((p) => p.seatIndex === view.currentSeat) ?? null;
  const pointerDesktopTarget = seatCoordMap.get(view.currentSeat) ?? null;
  const pointerMobileTarget = mobileSeatCoordMap.get(view.currentSeat) ?? null;

  return (
    <div className="dy-table-wrap">
      <div className="dy-table-shell">
      <div ref={stageRef} className={`dy-table-stage ${bombFlash ? 'is-bomb-shake' : ''}`} data-opponents={opponents.length}>
        <img
          src={deskErr ? '/assets/dengyan/table-bg.webp' : '/assets/dengyan/table-desktop.webp'}
          alt=""
          draggable={false}
          onError={() => setDeskErr(true)}
          className="dy-table-bg dy-table-bg-desktop"
        />
        <img
          src={mobErr ? '/assets/dengyan/table-bg.webp' : '/assets/dengyan/table-mobile.webp'}
          alt=""
          draggable={false}
          onError={() => setMobErr(true)}
          className="dy-table-bg dy-table-bg-mobile"
        />

        {/* Brass turn pointer orbiting the inner gold felt rail toward the acting player */}
        <TableTurnPointer
          active={view.phase === 'playing'}
          desktopTarget={pointerDesktopTarget}
          mobileTarget={pointerMobileTarget}
          desktopCenter={{ x: 50, y: centerTopNum }}
          mobileCenter={{ x: 50, y: mobileCenterTopNum }}
          desktopRadii={{ x: 24, y: 22 }}
          mobileRadii={{ x: 24.5, y: 24.5 }}
          label={currentActor ? `当前轮到 ${currentActor.nickname} 出牌` : undefined}
        />

        {/* Flying card animations (play to center / draw from deck) */}
        {flights.length > 0 && (
          <div className="dy-flight-layer" aria-hidden="true">
            {flights.map((f) => (
              <span
                key={f.id}
                className="dy-fly-card"
                style={
                  {
                    '--from-x': `${f.fromX}%`,
                    '--from-y': `${f.fromY}%`,
                    '--to-x': `${f.toX}%`,
                    '--to-y': `${f.toY}%`,
                  } as CSSProperties
                }
              >
                <DyCard faceDown size="xs" />
              </span>
            ))}
          </div>
        )}

        {/* Bomb banner */}
        {bombFlash && (
          <div className="dy-bomb-toast" role="status">
            <Flame size={16} className="shrink-0 text-[#FDE68A]" />
            <span>{bombFlash}！倍率 ×{view.multiplier}</span>
          </div>
        )}

        {/* Center stage: draw deck pill + active played cards OR round settlement */}
        <div
          className="dy-center-zone"
          style={
            {
              '--center-y': `${centerTopNum}%`,
              '--m-center-y': `${mobileCenterTopNum}%`,
            } as CSSProperties
          }
        >
          {/* Draw pile + multiplier */}
          <div className="dy-deck-bar">
            <span className="dy-deck-pill" title="中央摸牌堆">
              <span className="dy-deck-mini" aria-hidden="true">
                <img src="/assets/dengyan/card-back.webp" alt="" className="h-full w-full rounded-[2px] object-cover" />
              </span>
              <span>余 {view.drawPileCount} 张</span>
            </span>
            <span className={`dy-mult-pill ${view.multiplier > 1 ? 'is-hot' : ''}`}>
              倍率 ×{view.multiplier}
            </span>
          </div>

          {view.phase === 'playing' ? (
            view.trick ? (
              <div key={`trick-${view.lastPlay?.seq ?? 0}`} className="dy-trick-area">
                <div className="dy-trick-cards" data-dense={view.trick.cards.length >= 5 ? '' : undefined}>
                  {view.trick.cards.map((card, idx) => (
                    <DyCard
                      key={`${view.lastPlay?.seq ?? 0}-${card}`}
                      card={card}
                      size="md"
                      highlight={isBombKind(view.trick!.combo.kind)}
                      animate
                      delayMs={idx * 45}
                    />
                  ))}
                </div>
                <div className="dy-trick-meta">
                  <span className="font-extrabold text-[#FEF3C7]">{trickOwner?.nickname}</span>
                  <span>·</span>
                  <span className="font-bold text-[#FDE68A]">{view.trick.combo.label}</span>
                </div>
              </div>
            ) : (
              <div className="dy-empty-trick">
                <span>
                  {view.currentSeat === mySeatIndex
                    ? '你获得先手，可出任意合法牌型'
                    : `等待 ${view.players.find((p) => p.seatIndex === view.currentSeat)?.nickname ?? ''} 领出新牌…`}
                </span>
              </div>
            )
          ) : (
            /* Round settlement board */
            <div className="dy-round-board">
              <p className="text-xs font-extrabold text-[#FDE68A]">
                第 {view.roundNumber} 局结算 ·{' '}
                {view.players.find((p) => p.seatIndex === view.lastRoundWinner)?.nickname ?? ''} 获胜
              </p>
              <ul className="mt-1.5 space-y-1 text-[11px]">
                {view.lastRoundRows.map((row) => {
                  const pl = view.players.find((p) => p.seatIndex === row.seatIndex);
                  if (!pl) return null;
                  return (
                    <li key={row.seatIndex} className="flex items-center justify-between gap-2 text-[#FFFDF9]">
                      <span className="flex items-center gap-1 min-w-0">
                        <span className="font-bold">{pl.nickname}</span>
                        {row.cardsLeft > 0 ? (
                          <span className="text-[10px] text-white/70">剩 {row.cardsLeft} 张</span>
                        ) : (
                          <span className="rounded bg-[#166534] px-1 text-[9px] font-bold text-[#DCFCE7]">出完</span>
                        )}
                        {row.shutout && (
                          <span className="rounded bg-[#B91C1C] px-1 text-[9px] font-extrabold text-white">关门×2</span>
                        )}
                      </span>
                      <span
                        className={`font-extrabold tabular-nums ${
                          row.roundDelta >= 0 ? 'text-[#86EFAC]' : 'text-[#FCA5A5]'
                        }`}
                      >
                        {row.roundDelta >= 0 ? `+${row.roundDelta}` : row.roundDelta}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        {/* Opponent seats */}
        {opponents.map((p, i) => {
          const pos = positions[i] ?? { x: 50, y: 20 };
          const mPos = mobilePositions[i] ?? pos;
          const seat = seatMap.get(p.seatIndex);
          const isTurn = view.phase === 'playing' && view.currentSeat === p.seatIndex;
          const isDealer = view.dealerSeat === p.seatIndex;
          const isWinner = view.phase !== 'playing' && view.lastRoundWinner === p.seatIndex;
          const isLow = view.phase === 'playing' && p.handCount > 0 && p.handCount <= 2;

          return (
            <button
              key={p.seatIndex}
              type="button"
              onClick={() => setInspectSeat(p.seatIndex)}
              className={`dy-seat ${isTurn ? 'is-turn' : ''} ${p.passedThisTrick ? 'is-passed' : ''} ${isWinner ? 'is-winner' : ''}`}
              data-side={mobileSide(mPos)}
              style={
                {
                  '--sx': `${pos.x}%`,
                  '--sy': `${pos.y}%`,
                  '--mx': `${mPos.x}%`,
                  '--my': `${mPos.y}%`,
                } as CSSProperties
              }
              aria-label={`${p.nickname}，剩 ${p.handCount} 张牌，积分 ${p.totalScore}`}
            >
              {/* Small fan of remaining cards (or revealed hand on round_over) */}
              {view.phase !== 'playing' && p.revealedHand && p.revealedHand.length > 0 ? (
                <div className="dy-seat-reveal">
                  {p.revealedHand.slice(0, 5).map((card) => (
                    <DyCard key={card} card={card} size="xs" className="-ml-2 first:ml-0" />
                  ))}
                  {p.revealedHand.length > 5 && (
                    <span className="ml-1 text-[10px] font-extrabold text-[#FDE68A]">+{p.revealedHand.length - 5}</span>
                  )}
                </div>
              ) : (
                p.handCount > 0 && (
                  <div className="dy-seat-fan" aria-hidden="true">
                    {Array.from({ length: Math.min(4, p.handCount) }, (_, ci) => (
                      <DyCard key={ci} faceDown size="xs" className="-ml-4 first:ml-0" />
                    ))}
                    <span className={`dy-count-pill ${isLow ? 'is-alert' : ''}`}>{p.handCount}</span>
                  </div>
                )
              )}

              {/* Full unbroken nickname plate */}
              <div className="dy-seat-plate">
                {isDealer && (
                  <span className="dy-seat-dealer-float" title="本局先手庄家">
                    <DealerButton size={22} />
                  </span>
                )}
                <span className="dy-seat-name-row">
                  <span className="dy-seat-name">{p.nickname}</span>
                  {p.isBot && <AiMark size={12} />}
                  {!p.isBot && seat?.isMember && <MemberMark height={11} />}
                </span>
                <span className="dy-seat-sub-row">
                  <AvatarBadge seat={p.seatIndex} avatarId={p.avatarId} frameId={seat?.frameId} size="sm" className="!h-6 !w-6 shrink-0" />
                  <span className="whitespace-nowrap text-[13px] font-extrabold leading-none tabular-nums text-[#FDE68A]">
                    {p.totalScore >= 0 ? `+${p.totalScore}` : p.totalScore} 分
                  </span>
                </span>
              </div>

              <div className="dy-seat-badges">
                {isLow && <span className="dy-badge-alert">{p.handCount === 1 ? '报单!' : '仅2张'}</span>}
                {view.phase === 'playing' && p.lastAction && (
                  <span
                    key={`dy-act-${p.seatIndex}-${view.seq}`}
                    className={`dy-badge-act ${p.passedThisTrick ? 'is-pass' : ''}`}
                  >
                    {p.lastAction}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Viewer's own seat: overlaid on bottom rail on desktop, seamless wood large-hand shelf on mobile */}
      {me && (
        <div className={`dy-my-seat ${isMyTurn ? 'is-turn' : ''}`} aria-label="我的手牌与积分">
          <div className="dy-my-meta-bar">
            <div className="flex items-center gap-1.5 min-w-0">
              <AvatarBadge
                avatarId={me.avatarId}
                seat={me.seatIndex}
                frameId={myRoomSeat?.frameId}
                size="sm"
                className="!h-6 !w-6 shrink-0"
              />
              <span className="truncate text-[13px] font-extrabold text-[#FFFDF9]">{me.nickname}</span>
              {isMyDealer && <DealerButton size={19} />}
              <span className="whitespace-nowrap rounded-full bg-[#FDE68A]/20 px-2 py-0.5 text-[15px] font-black leading-none text-[#FDE68A] tabular-nums">
                {me.totalScore >= 0 ? `+${me.totalScore}` : me.totalScore} 分
              </span>
              <span className="whitespace-nowrap text-xs font-bold text-[#E7DCC9]/90 tabular-nums">
                余{view.myHand.length}张
              </span>
            </div>

            <div className="shrink-0 text-[11px] font-bold">
              {activeCombo ? (
                <span className={`dy-sel-chip ${isBombKind(activeCombo.kind) ? 'is-bomb' : ''}`}>
                  {activeCombo.label}
                </span>
              ) : selected.length > 0 ? (
                <span className="dy-sel-chip is-bad">
                  {view.trick ? '压不过' : '非法牌型'}
                </span>
              ) : noPlayAtAll ? (
                <span className="dy-sel-chip is-bad">无牌可压</span>
              ) : isMyTurn ? (
                <span className="dy-sel-chip is-turn">{view.trick ? '轮到你压牌' : '你先手出牌'}</span>
              ) : null}
            </div>
          </div>

          <div
            className="dy-table-hand-row"
            data-dense={view.myHand.length >= 7 ? '' : undefined}
            data-ultra={view.myHand.length >= 10 ? '' : undefined}
            aria-label="我的手牌"
          >
            {view.myHand.length > 0 ? (
              view.myHand.map((card, idx) => (
                <DyCard
                  key={`${view.roundNumber}-h-${card}`}
                  card={card}
                  size="lg"
                  selected={selected.includes(card)}
                  onClick={view.phase === 'playing' ? () => onToggleCard(card) : undefined}
                  animate
                  delayMs={idx * 25}
                  className="dy-hand-card"
                />
              ))
            ) : (
              <span className="rounded-full bg-[#166534]/90 px-3 py-1 text-xs font-extrabold text-[#DCFCE7]">
                手牌已全部出完！
              </span>
            )}
          </div>
        </div>
      )}
      </div>

      {/* Player detail modal */}
      {inspectPlayer && (
        <DetailSheet onClose={() => setInspectSeat(null)}>
          <div className="flex flex-col items-center gap-1.5">
            <AvatarBadge avatarId={inspectPlayer.avatarId} frameId={inspectRoomSeat?.frameId} size="md" />
            <p className="flex items-center gap-1 text-base font-extrabold text-[#2C241D] [overflow-wrap:anywhere]">
              {inspectPlayer.nickname}
              {inspectPlayer.isBot && <AiMark size={15} />}
              {!inspectPlayer.isBot && inspectRoomSeat?.isMember && <MemberMark height={14} />}
            </p>
            <p className="text-[11px] text-[#786B5D]">
              {inspectPlayer.isBot ? (
                <AiLevelChip level={inspectRoomSeat?.botLevel ?? 'normal'} />
              ) : (
                `Lv.${inspectRoomSeat?.level ?? 1}`
              )}
            </p>
          </div>
          <ul className="mt-3 space-y-1.5 text-left text-xs">
            {[
              { label: '当前剩余手牌', value: `${inspectPlayer.handCount} 张` },
              {
                label: '累计积分',
                value: inspectPlayer.totalScore >= 0 ? `+${inspectPlayer.totalScore}` : String(inspectPlayer.totalScore),
              },
              { label: '赢下局数', value: `${inspectPlayer.roundsWon} 局` },
              { label: '打出炸弹', value: `${inspectPlayer.bombsPlayed} 次` },
              { label: '关门对手 / 被关门', value: `${inspectPlayer.shutoutsGiven} / ${inspectPlayer.shutoutsTaken}` },
              { label: '累计出牌', value: `${inspectPlayer.cardsPlayed} 张` },
            ].map((row) => (
              <li key={row.label} className="flex items-center justify-between rounded-xl bg-[#FAF5EC] px-3 py-2">
                <span className="font-semibold text-[#6B5E50]">{row.label}</span>
                <span className="font-extrabold text-[#2C241D] tabular-nums">{row.value}</span>
              </li>
            ))}
          </ul>
        </DetailSheet>
      )}
    </div>
  );
}
