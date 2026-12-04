import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { HoldemPublicPlayer, HoldemView, RoomSeat } from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { AiLevelChip, AiMark } from '../AiMark';
import { DetailSheet } from '../GrowthArt';
import { MemberMark } from '../MemberMark';
import { TableTurnPointer } from '../TableTurnPointer';
import { ChipIcon, DealerButton, PlayingCard } from './HoldemCards';

/**
 * Desktop (5:3 horizontal stadium table) clockwise opponent anchors riding the walnut rim.
 * Calibrated for 2-8 players (1-7 opponents) with wide bottom clearance for the viewer's own
 * integrated seat & hole cards at (50%, ~90%).
 */
const OPPONENT_POSITIONS: Record<number, Array<{ x: number; y: number }>> = {
  1: [{ x: 50, y: 14 }],
  2: [
    { x: 25, y: 16 },
    { x: 75, y: 16 },
  ],
  3: [
    { x: 12.7, y: 45 },
    { x: 50, y: 14 },
    { x: 87.3, y: 45 },
  ],
  4: [
    { x: 16, y: 69 },
    { x: 24, y: 16 },
    { x: 76, y: 16 },
    { x: 84, y: 69 },
  ],
  5: [
    { x: 16.5, y: 71 },
    { x: 15.5, y: 28 },
    { x: 50, y: 14 },
    { x: 84.5, y: 28 },
    { x: 83.5, y: 71 },
  ],
  6: [
    { x: 16.5, y: 71 },
    { x: 13.2, y: 34 },
    { x: 33, y: 14.5 },
    { x: 67, y: 14.5 },
    { x: 86.8, y: 34 },
    { x: 83.5, y: 71 },
  ],
  7: [
    { x: 18, y: 74 },
    { x: 12.2, y: 45 },
    { x: 24, y: 16 },
    { x: 50, y: 13.5 },
    { x: 76, y: 16 },
    { x: 87.8, y: 45 },
    { x: 82, y: 74 },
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
    { x: 0, y: 44 },
    { x: 50, y: 0 },
    { x: 100, y: 44 },
  ],
  4: [
    { x: 0, y: 72 },
    { x: 0, y: 30 },
    { x: 100, y: 30 },
    { x: 100, y: 72 },
  ],
  5: [
    { x: 0, y: 74 },
    { x: 0, y: 34 },
    { x: 50, y: 0 },
    { x: 100, y: 34 },
    { x: 100, y: 74 },
  ],
  6: [
    { x: 0, y: 81 },
    { x: 0, y: 51 },
    { x: 0, y: 21 },
    { x: 100, y: 21 },
    { x: 100, y: 51 },
    { x: 100, y: 81 },
  ],
  7: [
    { x: 0, y: 82 },
    { x: 0, y: 56 },
    { x: 0, y: 30 },
    { x: 50, y: 0 },
    { x: 100, y: 30 },
    { x: 100, y: 56 },
    { x: 100, y: 82 },
  ],
};

/** Which rail a phone seat sits on; the seat is pinned to that edge. */
function mobileSide(pos: { x: number }): 'l' | 'r' | 't' {
  return pos.x < 35 ? 'l' : pos.x > 65 ? 'r' : 't';
}

/** Rough centre of a pinned phone seat, for chip flights and the turn pointer. */
function mobileAnchor(pos: { x: number; y: number }): { x: number; y: number } {
  const side = mobileSide(pos);
  return side === 'l' ? { x: 15, y: pos.y } : side === 'r' ? { x: 85, y: pos.y } : { x: 50, y: 13 };
}

interface ChipFlight {
  id: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  amount: number;
  delayMs: number;
  label?: string;
}

interface Props {
  view: HoldemView;
  seats: RoomSeat[];
  mySeatIndex: number | null;
  myRoomSeat?: RoomSeat;
}

export function HoldemTable({ view, seats, mySeatIndex, myRoomSeat }: Props) {
  const [inspectSeat, setInspectSeat] = useState<number | null>(null);
  const [deskErr, setDeskErr] = useState(false);
  const [mobErr, setMobErr] = useState(false);
  const [flights, setFlights] = useState<ChipFlight[]>([]);
  const [potPulse, setPotPulse] = useState(false);
  const [foldingSeats, setFoldingSeats] = useState<number[]>([]);
  const stageRef = useRef<HTMLDivElement>(null);

  const ordered = useMemo(
    () => [...view.players].sort((a, b) => a.seatIndex - b.seatIndex),
    [view.players],
  );
  const anchorSeat = mySeatIndex ?? ordered[0]?.seatIndex ?? 0;
  const anchorIdx = Math.max(0, ordered.findIndex((p) => p.seatIndex === anchorSeat));
  const opponents = useMemo(() => {
    const out: HoldemPublicPlayer[] = [];
    for (let i = 1; i < ordered.length; i++) {
      out.push(ordered[(anchorIdx + i) % ordered.length]);
    }
    return out;
  }, [ordered, anchorIdx]);

  const oppKey = Math.min(7, Math.max(1, opponents.length));
  const positions = OPPONENT_POSITIONS[oppKey] ?? OPPONENT_POSITIONS[1];
  const mobilePositions = MOBILE_OPPONENT_POSITIONS[oppKey] ?? positions;
  const centerTopNum = 43;
  const mobileCenterTopNum = 49;
  const potY = 34;

  // Map every seatIndex -> approximate table percentage anchor (desktop & mobile) for chips & turn pointer
  const seatCoordMap = useMemo(() => {
    const map = new Map<number, { x: number; y: number }>();
    opponents.forEach((p, i) => {
      map.set(p.seatIndex, positions[i] ?? { x: 50, y: 20 });
    });
    map.set(anchorSeat, { x: 50, y: 89 });
    return map;
  }, [opponents, positions, anchorSeat]);

  const mobileSeatCoordMap = useMemo(() => {
    const map = new Map<number, { x: number; y: number }>();
    opponents.forEach((p, i) => {
      map.set(p.seatIndex, mobileAnchor(mobilePositions[i] ?? { x: 50, y: 0 }));
    });
    map.set(anchorSeat, { x: 50, y: 100 });
    return map;
  }, [opponents, mobilePositions, anchorSeat]);

  // Diff consecutive state snapshots to spawn chip flights, pot pulse, and fold-toss animations
  const prevSnapRef = useRef<{
    seq: number;
    handNumber: number;
    phase: HoldemView['phase'];
    bets: Map<number, number>;
    folded: Set<number>;
  } | null>(null);

  useEffect(() => {
    const currBets = new Map<number, number>();
    const currFolded = new Set<number>();
    for (const p of view.players) {
      currBets.set(p.seatIndex, p.handBet);
      if (p.folded) currFolded.add(p.seatIndex);
    }

    const prev = prevSnapRef.current;
    prevSnapRef.current = {
      seq: view.seq,
      handNumber: view.handNumber,
      phase: view.phase,
      bets: currBets,
      folded: currFolded,
    };

    if (!prev || prev.seq === view.seq) return;

    // Chips fly from where the seat is drawn: phone tables pin seats to the edges.
    const coords = (stageRef.current?.offsetWidth ?? 1000) <= 680 ? mobileSeatCoordMap : seatCoordMap;
    const newFlights: ChipFlight[] = [];
    const newlyFolded: number[] = [];

    // 1. Bets / calls / raises / all-ins within the same hand (or blinds on new hand)
    if (prev.handNumber === view.handNumber) {
      for (const p of view.players) {
        const oldBet = prev.bets.get(p.seatIndex) ?? 0;
        const delta = p.handBet - oldBet;
        if (delta > 0) {
          const from = coords.get(p.seatIndex) ?? { x: 50, y: 24 };
          const count = p.allIn ? 3 : delta >= view.bigBlind * 3 ? 2 : 1;
          for (let k = 0; k < count; k++) {
            newFlights.push({
              id: `bet-${view.seq}-${p.seatIndex}-${k}`,
              fromX: from.x + (k - (count - 1) / 2) * 2.5,
              fromY: from.y,
              toX: 50 + (k - (count - 1) / 2) * 1.8,
              toY: potY,
              amount: delta,
              delayMs: k * 65,
              label: k === 0 ? `+${delta}` : undefined,
            });
          }
        }
        if (p.folded && !prev.folded.has(p.seatIndex) && !p.eliminated) {
          newlyFolded.push(p.seatIndex);
        }
      }
    } else {
      // Fresh hand started: animate small & big blinds sliding to pot
      for (const p of view.players) {
        if (p.handBet > 0) {
          const from = coords.get(p.seatIndex) ?? { x: 50, y: 24 };
          newFlights.push({
            id: `blind-${view.seq}-${p.seatIndex}`,
            fromX: from.x,
            fromY: from.y,
            toX: 50,
            toY: potY,
            amount: p.handBet,
            delayMs: 80,
          });
        }
      }
    }

    // 2. Pot awards flying from center to winners on showdown / fold-win
    if (prev.phase === 'playing' && view.phase !== 'playing' && view.lastAwards.length > 0) {
      const winners = [...new Set(view.lastAwards.flatMap((a) => a.winners))];
      winners.forEach((seat, wi) => {
        const to = coords.get(seat) ?? { x: 50, y: 24 };
        for (let k = 0; k < 3; k++) {
          newFlights.push({
            id: `win-${view.seq}-${seat}-${k}`,
            fromX: 50 + (k - 1) * 2.4,
            fromY: potY,
            toX: to.x,
            toY: to.y,
            amount: Math.max(200, view.totalPot),
            delayMs: 260 + wi * 90 + k * 75,
          });
        }
      });
    }

    const timers: number[] = [];

    if (newFlights.length > 0) {
      setFlights((cur) => [...cur.slice(-12), ...newFlights]);
      setPotPulse(true);
      timers.push(
        window.setTimeout(() => setPotPulse(false), 450),
        window.setTimeout(() => {
          const ids = new Set(newFlights.map((f) => f.id));
          setFlights((cur) => cur.filter((f) => !ids.has(f.id)));
        }, 1100),
      );
    }

    if (newlyFolded.length > 0) {
      setFoldingSeats((cur) => [...new Set([...cur, ...newlyFolded])]);
      timers.push(
        window.setTimeout(() => {
          setFoldingSeats((cur) => cur.filter((s) => !newlyFolded.includes(s)));
        }, 420),
      );
    }

    return () => {
      for (const t of timers) window.clearTimeout(t);
    };
  }, [view.seq, view.handNumber, view.phase, view.players, view.lastAwards, view.bigBlind, view.totalPot, seatCoordMap, mobileSeatCoordMap, potY]);

  const isShowdown = view.phase !== 'playing' && view.lastAwards.some((a) => a.handName !== null);
  const winCards = new Set<number>();
  const winSeats = new Set<number>();
  if (view.phase !== 'playing') {
    for (const a of view.lastAwards) {
      for (const c of a.bestFive) winCards.add(c);
      for (const w of a.winners) winSeats.add(w);
    }
  } else if (view.myBestFive.length === 5) {
    for (const c of view.myBestFive) winCards.add(c);
  }

  const seatMap = new Map(seats.map((s) => [s.seatIndex, s]));
  const inspectPlayer = inspectSeat !== null ? view.players.find((p) => p.seatIndex === inspectSeat) ?? null : null;
  const inspectRoomSeat = inspectSeat !== null ? seatMap.get(inspectSeat) : undefined;

  const streetLabel =
    view.phase === 'hand_over'
      ? '本手结算'
      : view.phase === 'finished'
        ? '牌局结束'
        : view.street === 'preflop'
          ? '翻前'
          : view.street === 'flop'
            ? '翻牌'
            : view.street === 'turn'
              ? '转牌'
              : '河牌';

  const hasTrueSidePots =
    (view.phase !== 'playing' && view.lastAwards.length > 1) ||
    (view.pots.length > 1 && view.players.some((p) => p.allIn && !p.folded));

  const me = mySeatIndex !== null ? view.players.find((p) => p.seatIndex === mySeatIndex) ?? null : null;
  const currentActor =
    view.currentSeat !== null ? view.players.find((p) => p.seatIndex === view.currentSeat) ?? null : null;
  const pointerDesktopTarget = view.currentSeat !== null ? seatCoordMap.get(view.currentSeat) ?? null : null;
  const pointerMobileTarget = view.currentSeat !== null ? mobileSeatCoordMap.get(view.currentSeat) ?? null : null;

  return (
    <div className="hm-table-wrap">
      <div className="hm-table-shell">
      <div ref={stageRef} className="hm-table-stage" data-opponents={opponents.length}>
        {/* Desktop 5:3 horizontal walnut oval table & Mobile 3:4 vertical walnut oval table */}
        <img
          src={deskErr ? '/assets/holdem/table-felt.webp' : '/assets/holdem/table-desktop.webp'}
          alt=""
          draggable={false}
          onError={() => setDeskErr(true)}
          className="hm-table-felt hm-table-felt-desktop"
        />
        <img
          src={mobErr ? '/assets/holdem/table-felt.webp' : '/assets/holdem/table-mobile.webp'}
          alt=""
          draggable={false}
          onError={() => setMobErr(true)}
          className="hm-table-felt hm-table-felt-mobile"
        />

        {/* Brass turn pointer orbiting the inner gold felt rail toward the acting player */}
        <TableTurnPointer
          active={view.phase === 'playing' && view.currentSeat !== null}
          desktopTarget={pointerDesktopTarget}
          mobileTarget={pointerMobileTarget}
          desktopCenter={{ x: 50, y: centerTopNum }}
          mobileCenter={{ x: 50, y: mobileCenterTopNum }}
          desktopRadii={{ x: 24, y: 22 }}
          mobileRadii={{ x: 24.5, y: 25 }}
          label={currentActor ? `当前轮到 ${currentActor.nickname} 行动` : undefined}
        />

        {/* Flying chip animations (bets/calls/raises -> pot, pot -> winners) */}
        {flights.length > 0 && (
          <div className="hm-flight-layer" aria-hidden="true">
            {flights.map((f) => (
              <span
                key={f.id}
                className="hm-fly-chip"
                style={
                  {
                    '--from-x': `${f.fromX}%`,
                    '--from-y': `${f.fromY}%`,
                    '--to-x': `${f.toX}%`,
                    '--to-y': `${f.toY}%`,
                    animationDelay: `${f.delayMs}ms`,
                  } as CSSProperties
                }
              >
                <ChipIcon amount={f.amount} size={18} />
                {f.label && <span className="hm-fly-label">{f.label}</span>}
              </span>
            ))}
          </div>
        )}

        {/* Center pot & community cards */}
        <div
          className="hm-center-zone"
          style={
            {
              '--center-y': `${centerTopNum}%`,
              '--m-center-y': `${mobileCenterTopNum}%`,
            } as CSSProperties
          }
        >
          <div className={`hm-pot-pill ${potPulse ? 'is-pulse' : ''}`}>
            <ChipIcon amount={Math.max(view.totalPot, view.bigBlind)} size={20} />
            <span className="text-xs font-bold text-[#FDE68A]/90">底池</span>
            <span className="text-[17px] font-black leading-none text-white tabular-nums">{view.totalPot}</span>
            <span className="hm-street-tag">{streetLabel}</span>
          </div>

          {hasTrueSidePots && (
            <div className="hm-sidepots">
              {view.pots.map((pot, idx) => (
                <span key={idx} className="hm-sidepot-chip inline-flex items-center gap-1">
                  <span>{idx === 0 ? '主池' : `边池${idx}`}</span>
                  <ChipIcon amount={pot.amount} size={11} />
                  <span>{pot.amount}</span>
                </span>
              ))}
            </div>
          )}

          {/* 5 Community Card Slots: single row on wide desktop, crisp 3+2 two-row grid on vertical mobile table */}
          <div className="hm-community-row" aria-label="公共牌">
            <div className="hm-community-group">
              {[0, 1, 2].map((idx) => {
                const card = view.community[idx];
                if (card === undefined) {
                  return <span key={idx} className="hm-community-slot" aria-hidden="true" />;
                }
                const isWin = isShowdown && winCards.has(card);
                const isDim = isShowdown && winCards.size > 0 && !winCards.has(card);
                return (
                  <PlayingCard
                    key={`${view.handNumber}-c-${card}`}
                    card={card}
                    size="md"
                    highlight={isWin}
                    dim={isDim}
                    animate="flip"
                    delayMs={idx * 120}
                  />
                );
              })}
            </div>
            <div className="hm-community-group">
              {[3, 4].map((idx) => {
                const card = view.community[idx];
                if (card === undefined) {
                  return <span key={idx} className="hm-community-slot" aria-hidden="true" />;
                }
                const isWin = isShowdown && winCards.has(card);
                const isDim = isShowdown && winCards.size > 0 && !winCards.has(card);
                return (
                  <PlayingCard
                    key={`${view.handNumber}-c-${card}`}
                    card={card}
                    size="md"
                    highlight={isWin}
                    dim={isDim}
                    animate="flip"
                    delayMs={60}
                  />
                );
              })}
            </div>
          </div>

          {/* Hand settlement summary banner */}
          {view.phase !== 'playing' && view.lastAwards.length > 0 && (
            <div className="hm-award-banner hm-badge-pop" role="status">
              {view.lastAwards.map((a, idx) => {
                const names = a.winners
                  .map((seat) => view.players.find((p) => p.seatIndex === seat)?.nickname ?? '')
                  .join('、');
                return (
                  <p key={idx} className="leading-snug">
                    <span className="font-extrabold text-[#FEF3C7]">{names}</span>
                    {a.handName ? (
                      <>
                        {' '}以 <span className="font-extrabold text-[#FBBF24]">{a.handName}</span> 赢得
                      </>
                    ) : (
                      ' 赢得'
                    )}
                    {view.lastAwards.length > 1 ? (idx === 0 ? '主池' : `边池${idx}`) : '底池'}{' '}
                    <span className="inline-flex items-center gap-0.5 align-middle font-extrabold tabular-nums text-white">
                      <ChipIcon amount={a.amount} size={13} />
                      {a.amount}
                    </span>
                  </p>
                );
              })}
            </div>
          )}
        </div>

        {/* Opponent seats around the rim */}
        {opponents.map((p, i) => {
          const pos = positions[i] ?? { x: 50, y: 20 };
          const mPos = mobilePositions[i] ?? pos;
          const seat = seatMap.get(p.seatIndex);
          const isTurn = view.phase === 'playing' && view.currentSeat === p.seatIndex;
          const isDealer = view.dealerSeat === p.seatIndex;
          const isWinner = view.phase !== 'playing' && winSeats.has(p.seatIndex);
          const isSb = view.sbSeat === p.seatIndex;
          const isBb = view.bbSeat === p.seatIndex;
          const isTossingFold = foldingSeats.includes(p.seatIndex);

          return (
            <button
              key={p.seatIndex}
              type="button"
              onClick={() => setInspectSeat(p.seatIndex)}
              className={`hm-seat ${isTurn ? 'is-turn' : ''} ${p.folded ? 'is-folded' : ''} ${p.eliminated ? 'is-out' : ''} ${isWinner ? 'is-winner' : ''}`}
              data-side={mobileSide(mPos)}
              style={
                {
                  '--sx': `${pos.x}%`,
                  '--sy': `${pos.y}%`,
                  '--mx': `${mPos.x}%`,
                  '--my': `${mPos.y}%`,
                } as CSSProperties
              }
              aria-label={`${p.nickname}，筹码 ${p.chips}`}
            >
              {/* Opponent hole cards tucked above/behind plate (or fold-toss exit) */}
              {!p.eliminated && (p.hole || p.hasCards || isTossingFold) && (
                <div className={`hm-seat-cards ${isTossingFold ? 'hm-fold-toss' : ''}`}>
                  {p.hole ? (
                    <>
                      <PlayingCard
                        key={`${view.handNumber}-op-${p.seatIndex}-0-${p.hole[0]}`}
                        card={p.hole[0]}
                        size="xs"
                        highlight={isShowdown && isWinner && winCards.has(p.hole[0])}
                        dim={isShowdown && (!isWinner || !winCards.has(p.hole[0]))}
                        animate="flip"
                      />
                      <PlayingCard
                        key={`${view.handNumber}-op-${p.seatIndex}-1-${p.hole[1]}`}
                        card={p.hole[1]}
                        size="xs"
                        highlight={isShowdown && isWinner && winCards.has(p.hole[1])}
                        dim={isShowdown && (!isWinner || !winCards.has(p.hole[1]))}
                        animate="flip"
                        delayMs={110}
                      />
                    </>
                  ) : (
                    <>
                      <PlayingCard faceDown size="xs" className="-rotate-6" />
                      <PlayingCard faceDown size="xs" className="rotate-6 -ml-2" />
                    </>
                  )}
                </div>
              )}

              {/* Two-row compact plate: full-width unbroken nickname on top, avatar + chips below */}
              <div className="hm-seat-plate">
                {isDealer && (
                  <span className="hm-seat-dealer-float">
                    <DealerButton size={26} />
                  </span>
                )}
                <span className="hm-seat-name-row">
                  <span className="hm-seat-name">{p.nickname}</span>
                  {p.isBot && <AiMark size={12} />}
                  {!p.isBot && seat?.isMember && <MemberMark height={11} />}
                </span>
                <span className="hm-seat-sub-row">
                  <span className="hm-seat-avatar-wrap">
                    <AvatarBadge seat={p.seatIndex} avatarId={p.avatarId} frameId={seat?.frameId} size="sm" className="!h-6 !w-6" />
                  </span>
                  <span className="flex items-center gap-1 text-[13px] font-extrabold text-[#FDE68A] tabular-nums leading-none">
                    <ChipIcon amount={p.chips} size={14} />
                    {p.eliminated ? <span className="text-[11px] text-white/50">已出局</span> : p.chips}
                  </span>
                </span>
              </div>

              {/* Action / street bet / showdown / blind badges */}
              <div className="hm-seat-badges">
                {!p.eliminated && isSb && <span className="hm-blind-mini">小盲</span>}
                {!p.eliminated && isBb && <span className="hm-blind-mini is-bb">大盲</span>}
                {p.showdownHandName && view.phase !== 'playing' && (
                  <span className="hm-tag-hand hm-badge-pop">{p.showdownHandName}</span>
                )}
                {view.phase !== 'playing' && p.lastHandDelta !== 0 && !p.eliminated && (
                  <span className={`hm-tag-delta hm-badge-pop ${p.lastHandDelta > 0 ? 'is-pos' : 'is-neg'}`}>
                    {p.lastHandDelta > 0 ? `+${p.lastHandDelta}` : p.lastHandDelta}
                  </span>
                )}
                {view.phase === 'playing' && p.streetBet > 0 && (
                  <span key={`bet-${p.seatIndex}-${p.streetBet}`} className="hm-tag-bet hm-badge-pop">
                    <ChipIcon amount={p.streetBet} size={11} />
                    {p.streetBet}
                  </span>
                )}
                {view.phase === 'playing' && p.lastAction && p.streetBet === 0 && (
                  <span key={`act-${p.seatIndex}-${p.lastAction}`} className={`hm-tag-act hm-badge-pop ${p.folded ? 'is-fold' : ''}`}>
                    {p.lastAction}
                  </span>
                )}
                {view.phase === 'playing' && p.allIn && <span className="hm-tag-allin hm-badge-pop">全下</span>}
              </div>
            </button>
          );
        })}

        {/* If spectating, also show anchorSeat player at bottom of table */}
        {mySeatIndex === null && ordered[anchorIdx] && (() => {
          const p = ordered[anchorIdx];
          const seat = seatMap.get(p.seatIndex);
          const isTurn = view.phase === 'playing' && view.currentSeat === p.seatIndex;
          const isDealer = view.dealerSeat === p.seatIndex;
          return (
            <button
              type="button"
              onClick={() => setInspectSeat(p.seatIndex)}
              className={`hm-seat ${isTurn ? 'is-turn' : ''} ${p.folded ? 'is-folded' : ''} ${p.eliminated ? 'is-out' : ''}`}
              style={{ left: '50%', top: '89%' }}
            >
              <div className="hm-seat-plate">
                {isDealer && (
                  <span className="hm-seat-dealer-float">
                    <DealerButton size={26} />
                  </span>
                )}
                <span className="hm-seat-name-row">
                  <span className="hm-seat-name">{p.nickname}</span>
                  {p.isBot && <AiMark size={12} />}
                </span>
                <span className="hm-seat-sub-row">
                  <span className="hm-seat-avatar-wrap">
                    <AvatarBadge seat={p.seatIndex} avatarId={p.avatarId} frameId={seat?.frameId} size="sm" className="!h-6 !w-6" />
                  </span>
                  <span className="flex items-center gap-1 text-[11px] font-extrabold text-[#FDE68A] tabular-nums">
                    <ChipIcon amount={p.chips} size={13} />
                    {p.chips}
                  </span>
                </span>
              </div>
            </button>
          );
        })()}
      </div>

      {/* Viewer's own seat: overlaid on bottom rail on desktop, seamless deep-walnut large-card shelf on mobile */}
      {me && (() => {
        const isMyTurn = view.phase === 'playing' && view.currentSeat === me.seatIndex;
        const isMyDealer = view.dealerSeat === me.seatIndex;
        const isMySb = view.sbSeat === me.seatIndex;
        const isMyBb = view.bbSeat === me.seatIndex;
        const didIWin = view.phase !== 'playing' && winSeats.has(me.seatIndex);
        const myWinCards = new Set<number>();
        if (isShowdown) {
          for (const a of view.lastAwards) {
            if (a.winners.includes(me.seatIndex)) {
              for (const c of a.bestFive) myWinCards.add(c);
            }
          }
        } else if (view.myBestFive.length === 5) {
          for (const c of view.myBestFive) myWinCards.add(c);
        }

        return (
          <div
            className={`hm-my-seat ${isMyTurn ? 'is-turn' : ''} ${me.folded ? 'is-folded' : ''} ${didIWin ? 'is-winner' : ''}`}
            aria-label={`我的手牌与筹码：${me.nickname}，筹码 ${me.chips}`}
          >
            <div className="hm-my-cards">
              {me.hole ? (
                <>
                  <PlayingCard
                    key={`${view.handNumber}-me-0-${me.hole[0]}`}
                    card={me.hole[0]}
                    size="lg"
                    highlight={!me.folded && myWinCards.has(me.hole[0])}
                    dim={me.folded || (isShowdown && !didIWin)}
                    animate="deal"
                  />
                  <PlayingCard
                    key={`${view.handNumber}-me-1-${me.hole[1]}`}
                    card={me.hole[1]}
                    size="lg"
                    highlight={!me.folded && myWinCards.has(me.hole[1])}
                    dim={me.folded || (isShowdown && !didIWin)}
                    animate="deal"
                    delayMs={110}
                  />
                </>
              ) : (
                <span className="rounded-lg bg-black/50 px-2.5 py-1 text-xs font-bold text-[#E7DCC9]">
                  {me.eliminated ? '已出局' : '待发牌'}
                </span>
              )}
            </div>

            <div className="hm-my-plate">
              {isMyDealer && (
                <span className="hm-seat-dealer-float" title="本手由你坐庄（Dealer）">
                  <DealerButton size={26} />
                </span>
              )}
              <div className="hm-my-plate-top">
                <AvatarBadge
                  avatarId={me.avatarId}
                  seat={me.seatIndex}
                  frameId={myRoomSeat?.frameId}
                  size="sm"
                  className="!h-7 !w-7 shrink-0"
                />
                <span className="hm-my-name">{me.nickname}</span>
                {!me.eliminated && isMySb && <span className="hm-blind-mini">小盲</span>}
                {!me.eliminated && isMyBb && <span className="hm-blind-mini is-bb">大盲</span>}
              </div>

              <div className="hm-my-plate-mid">
                <span className="inline-flex items-center gap-1 text-[15px] font-black leading-none text-[#FDE68A] tabular-nums">
                  <ChipIcon amount={me.chips} size={16} />
                  {me.chips}
                </span>
                {me.streetBet > 0 && view.phase === 'playing' && (
                  <span className="hm-tag-bet">
                    <ChipIcon amount={me.streetBet} size={11} />
                    {me.streetBet}
                  </span>
                )}
                {view.phase !== 'playing' && me.lastHandDelta !== 0 && (
                  <span className={`hm-tag-delta ${me.lastHandDelta > 0 ? 'is-pos' : 'is-neg'}`}>
                    {me.lastHandDelta > 0 ? `+${me.lastHandDelta}` : me.lastHandDelta}
                  </span>
                )}
                {view.phase === 'playing' && me.allIn && <span className="hm-tag-allin">全下</span>}
              </div>

              {view.myHandLabel && !me.folded && !me.eliminated ? (
                <span className="hm-my-hand-pill">{view.myHandLabel}</span>
              ) : me.folded && !me.eliminated && view.phase === 'playing' ? (
                <span className="hm-my-hand-pill is-muted">已弃牌</span>
              ) : null}
            </div>
          </div>
        );
      })()}
      </div>

      {/* Player detail modal on tap */}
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
              { label: '当前筹码', value: String(inspectPlayer.chips) },
              {
                label: '本局盈亏',
                value:
                  inspectPlayer.chips - view.config.startingChips >= 0
                    ? `+${inspectPlayer.chips - view.config.startingChips}`
                    : String(inspectPlayer.chips - view.config.startingChips),
              },
              { label: '赢下手数 / 总手数', value: `${inspectPlayer.handsWon} / ${inspectPlayer.handsPlayed}` },
              { label: '摊牌获胜', value: `${inspectPlayer.showdownsWon} 次` },
              { label: '最大单池赢取', value: String(inspectPlayer.biggestPotWon) },
              { label: '全下次数', value: `${inspectPlayer.allIns} 次` },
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
