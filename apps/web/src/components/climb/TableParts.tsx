import { useMemo, useRef, type CSSProperties, type ReactNode } from 'react';
import type { RoomSeat } from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { AiMark } from '../AiMark';
import { MemberMark } from '../MemberMark';
import { DyCard } from '../dengyan/DengyanCards';
import '../dengyan/dengyan.css';
import './climb.css';

/*
 * Pieces shared by the card tables (干瞪眼, 斗地主, 掼蛋): the played cards left lying on the felt, and an
 * opponent's seat. Positions are percentages of the table, given for the wide and the phone layout.
 */

type Point = { x: number; y: number };

export interface TableDiscard {
  seatIndex: number;
  cards: number[];
  seq: number;
}

/** Same numbers for the same play on every screen, so the pile looks alike for everyone. */
function seeded(seed: number) {
  let x = (seed * 2654435761) >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Finished plays lie where they were thrown: a little way from the thrower towards the middle, turned at
 * random. The live trick (liveSeq) stays in the middle; pass null at the end of a hand to pile everything.
 */
export function usePlayPile({
  discards,
  liveSeq,
  desktop,
  mobile,
  topSeat,
}: {
  discards: TableDiscard[];
  liveSeq: number | null;
  /** Where each seat sits, the viewer's own included. */
  desktop: Map<number, Point>;
  mobile: Map<number, Point>;
  /** A seat on the top edge of the phone table: keep the pile clear of it. */
  topSeat: boolean;
}) {
  const pile = useMemo(
    () =>
      discards
        .filter((d) => d.seq !== liveSeq && d.cards.length > 0)
        .map((d) => {
          const r = seeded(d.seq * 131 + d.cards[0]);
          const at = (from: Point | undefined, mid: Point, box: number[]) => {
            const s = from ?? mid;
            return {
              x: clamp(mid.x + (s.x - mid.x) * 0.3 + (r() - 0.5) * 18, box[0], box[1]),
              y: clamp(mid.y + (s.y - mid.y) * 0.3 + (r() - 0.5) * 14, box[2], box[3]),
            };
          };
          return {
            ...d,
            dp: at(desktop.get(d.seatIndex), { x: 50, y: 43 }, [28, 72, 24, 64]),
            mp: at(mobile.get(d.seatIndex), { x: 50, y: 49 }, [27, 73, topSeat ? 34 : 26, 72]),
            turn: (r() - 0.5) * 50,
            tilts: d.cards.map(() => (r() - 0.5) * 10),
            step: d.cards.length > 1 ? Math.min(13, Math.round(110 / (d.cards.length - 1))) : 0,
          };
        }),
    [discards, liveSeq, desktop, mobile, topSeat],
  );
  // Only plays that land while the page is open drop in from the middle.
  const seen = useRef<number | null>(null);
  if (seen.current === null) seen.current = Math.max(-1, ...discards.map((d) => d.seq));
  return { pile, seen: seen.current };
}

export function PlayPile({
  pile,
  seen,
  renderCard,
}: ReturnType<typeof usePlayPile> & { renderCard: (card: number) => ReactNode }) {
  if (!pile.length) return null;
  return (
    <div className="climb-pile" aria-hidden="true">
      {pile.map((d) => (
        <div
          key={d.seq}
          className={`climb-pile-play ${d.seq > seen ? 'is-new' : ''}`}
          style={
            {
              '--dx': `${d.dp.x}%`,
              '--dy': `${d.dp.y}%`,
              '--mx': `${d.mp.x}%`,
              '--my': `${d.mp.y}%`,
              '--turn': `${d.turn}deg`,
              '--step': `${d.step}px`,
            } as CSSProperties
          }
        >
          {d.cards.map((c, i) => (
            <span key={c} style={{ '--tilt': `${d.tilts[i]}deg` } as CSSProperties}>
              {renderCard(c)}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

/**
 * An opponent: avatar with a role ribbon, the full name and score under it, and the hand as a small card
 * stack with the count on it, on the side facing the middle. What the player just did hangs under the
 * stack; a hand shown at the end hangs under the seat.
 */
export function TableSeat({
  seatIndex,
  nickname,
  avatarId,
  isBot,
  roomSeat,
  handCount,
  revealedHand,
  score,
  tag,
  said,
  passed,
  turn,
  winner = false,
  low,
  corner,
  side,
  pos,
  mPos,
  label,
  onOpen,
  renderCard,
}: {
  seatIndex: number;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  roomSeat?: RoomSeat;
  handCount: number;
  revealedHand: number[] | null;
  score: string;
  tag?: { text: string; tone: 'gold' | 'teal' | 'red' | 'gray' } | null;
  said: string | null;
  passed: boolean;
  turn: boolean;
  winner?: boolean;
  /** Warning on the stack, e.g. 报单. */
  low: string | null;
  /** Extra badge on the avatar's top-left corner, e.g. the dealer button. */
  corner?: ReactNode;
  side: 'l' | 'r' | 't';
  pos: Point;
  mPos: Point;
  label: string;
  onOpen: () => void;
  renderCard: (card: number) => ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`dy-seat climb-seat ${turn ? 'is-turn' : ''} ${passed ? 'is-passed' : ''} ${winner ? 'is-winner' : ''}`}
      data-side={side}
      style={{ '--sx': `${pos.x}%`, '--sy': `${pos.y}%`, '--mx': `${mPos.x}%`, '--my': `${mPos.y}%` } as CSSProperties}
      aria-label={label}
    >
      <span className="climb-seat-who">
        <span className="climb-seat-face">
          <AvatarBadge seat={seatIndex} avatarId={avatarId} frameId={roomSeat?.frameId} size="md" />
          {isBot && <AiMark size={15} className="climb-seat-bot" />}
          {corner && <span className="climb-seat-corner">{corner}</span>}
          {tag && <span className={`climb-tag is-${tag.tone} climb-seat-role`}>{tag.text}</span>}
        </span>
        <span className="climb-seat-name">
          {nickname}
          {!isBot && roomSeat?.isMember && <MemberMark height={10} />}
        </span>
        <span className="climb-seat-score">{score}</span>
      </span>
      {revealedHand && revealedHand.length > 0 && (
        <span className="climb-seat-reveal">
          {revealedHand.slice(0, 8).map((card) => (
            <span key={card}>{renderCard(card)}</span>
          ))}
          {revealedHand.length > 8 && <b>+{revealedHand.length - 8}</b>}
        </span>
      )}
      <span className="climb-seat-hand">
        {!revealedHand?.length && handCount > 0 && (
          <span className={`climb-seat-stack ${low ? 'is-low' : ''}`} aria-hidden="true">
            <DyCard faceDown size="sm" />
            <DyCard faceDown size="sm" />
            <b>{handCount}</b>
            {low && <i>{low}</i>}
          </span>
        )}
        {said && (
          <span key={`a-${seatIndex}-${said}`} className={`climb-seat-say ${passed ? 'is-pass' : ''}`}>
            {said}
          </span>
        )}
      </span>
    </button>
  );
}
