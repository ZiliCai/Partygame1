import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Flame } from 'lucide-react';
import type { RoomSeat } from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { AiLevelChip, AiMark } from '../AiMark';
import { DetailSheet } from '../GrowthArt';
import { MemberMark } from '../MemberMark';
import { TableTurnPointer } from '../TableTurnPointer';
import { DyCard } from '../dengyan/DengyanCards';
import '../dengyan/dengyan.css';
import './climb.css';

/*
 * The shared table for shedding games (斗地主, 掼蛋): opponents round the felt, the last play in the
 * middle, and the viewer's hand underneath, grouped into columns by rank so 20–27 cards fit a phone.
 * Each game hands in its own seat facts, centre chips and card faces.
 */

export interface ClimbSeat {
  seatIndex: number;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  handCount: number;
  revealedHand: number[] | null;
  /** Under the avatar: score or level. */
  score: string;
  /** Small coloured tag over the plate: 地主 / 农民 / 队友 / 头游 … */
  tag?: { text: string; tone: 'gold' | 'teal' | 'red' | 'gray' } | null;
  lastAction: string | null;
  passed: boolean;
  /** Rows for the details card. */
  details: Array<{ label: string; value: string }>;
}

export interface ClimbTrick {
  cards: number[];
  label: string;
  owner: string;
  ownerSeat: number;
  bomb: boolean;
  seq: number;
}

const DESKTOP: Record<number, Array<{ x: number; y: number }>> = {
  2: [
    { x: 16, y: 40 },
    { x: 84, y: 40 },
  ],
  3: [
    { x: 12.7, y: 44 },
    { x: 50, y: 14 },
    { x: 87.3, y: 44 },
  ],
};
const MOBILE: Record<number, Array<{ x: number; y: number }>> = {
  2: [
    { x: 0, y: 26 },
    { x: 100, y: 26 },
  ],
  3: [
    { x: 0, y: 46 },
    { x: 50, y: 0 },
    { x: 100, y: 46 },
  ],
};

function side(pos: { x: number }): 'l' | 'r' | 't' {
  return pos.x < 35 ? 'l' : pos.x > 65 ? 'r' : 't';
}

function mobileAnchor(pos: { x: number; y: number }) {
  const s = side(pos);
  return s === 'l' ? { x: 15, y: pos.y } : s === 'r' ? { x: 85, y: pos.y } : { x: 50, y: 14 };
}

/** A table picture that falls back to the 干瞪眼 felt while a game's own is missing. */
function TableImg({ src, fallback, className }: { src: string; fallback: string; className: string }) {
  const [failed, setFailed] = useState(false);
  return <img src={failed ? fallback : src} alt="" draggable={false} onError={() => setFailed(true)} className={className} />;
}

export function ClimbTable({
  table,
  players,
  seats,
  mySeatIndex,
  currentSeat,
  turnActive,
  trick,
  emptyText,
  centerChips,
  board,
  renderCard,
  hand,
  groupOf,
  selected,
  onToggle,
  handEnabled,
  meScore,
  meTag,
  selection,
}: {
  /** Folder under /assets holding table-desktop.webp and table-mobile.webp. */
  table: string;
  players: ClimbSeat[];
  seats: RoomSeat[];
  mySeatIndex: number | null;
  currentSeat: number | null;
  turnActive: boolean;
  trick: ClimbTrick | null;
  emptyText: string;
  centerChips: ReactNode;
  /** Shown in the middle instead of the trick (between hands). */
  board: ReactNode | null;
  renderCard: (card: number, opts: { size: 'xs' | 'sm' | 'md' | 'lg'; selected?: boolean; onClick?: () => void; animate?: boolean; delayMs?: number; className?: string }) => ReactNode;
  hand: number[];
  groupOf: (card: number) => number;
  selected: number[];
  onToggle: (card: number) => void;
  handEnabled: boolean;
  meScore: string;
  meTag?: ClimbSeat['tag'];
  /** Chip on the viewer's bar: what the selection reads as, or whose turn. */
  selection: ReactNode;
}) {
  const [inspect, setInspect] = useState<number | null>(null);
  const [flights, setFlights] = useState<Array<{ id: string; from: { x: number; y: number } }>>([]);
  const [bombFlash, setBombFlash] = useState<string | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const ordered = useMemo(() => [...players].sort((a, b) => a.seatIndex - b.seatIndex), [players]);
  const anchor = mySeatIndex ?? ordered[0]?.seatIndex ?? 0;
  const anchorIdx = Math.max(0, ordered.findIndex((p) => p.seatIndex === anchor));
  const opponents = useMemo(() => {
    const out: ClimbSeat[] = [];
    for (let i = 1; i < ordered.length; i++) out.push(ordered[(anchorIdx + i) % ordered.length]);
    return out;
  }, [ordered, anchorIdx]);
  const desk = DESKTOP[opponents.length] ?? DESKTOP[3];
  const mob = MOBILE[opponents.length] ?? MOBILE[3];
  const me = mySeatIndex !== null ? players.find((p) => p.seatIndex === mySeatIndex) ?? null : null;

  const coords = useMemo(() => {
    const d = new Map<number, { x: number; y: number }>();
    const m = new Map<number, { x: number; y: number }>();
    opponents.forEach((p, i) => {
      d.set(p.seatIndex, desk[i]);
      m.set(p.seatIndex, mobileAnchor(mob[i]));
    });
    d.set(anchor, { x: 50, y: 88 });
    m.set(anchor, { x: 50, y: 100 });
    return { d, m };
  }, [opponents, desk, mob, anchor]);

  // Played cards fly in from the seat that played them; bombs shake the table.
  const lastSeq = useRef(trick?.seq ?? -1);
  useEffect(() => {
    if (!trick || trick.seq === lastSeq.current) return;
    lastSeq.current = trick.seq;
    const owner = trick.ownerSeat;
    const mobile = (stageRef.current?.offsetWidth ?? 1000) <= 640;
    const from = (mobile ? coords.m : coords.d).get(owner) ?? { x: 50, y: 20 };
    const id = `f${trick.seq}`;
    setFlights((f) => [...f.slice(-4), { id, from }]);
    const t1 = window.setTimeout(() => setFlights((f) => f.filter((x) => x.id !== id)), 620);
    let t2 = 0;
    if (trick.bomb) {
      setBombFlash(trick.label);
      t2 = window.setTimeout(() => setBombFlash(null), 1300);
    }
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [trick, players, coords]);

  const seatMap = new Map(seats.map((s) => [s.seatIndex, s]));
  const inspectP = inspect !== null ? players.find((p) => p.seatIndex === inspect) ?? null : null;
  const inspectSeat = inspect !== null ? seatMap.get(inspect) : undefined;
  const isMyTurn = turnActive && me !== null && currentSeat === me.seatIndex;
  const actor = players.find((p) => p.seatIndex === currentSeat) ?? null;

  // Hand columns: cards of one rank stack downward in one column.
  const columns: number[][] = [];
  let lastKey: number | null = null;
  for (const c of hand) {
    const k = groupOf(c);
    if (k !== lastKey) columns.push([]);
    columns[columns.length - 1].push(c);
    lastKey = k;
  }

  return (
    <div className="dy-table-wrap climb-wrap">
      <div className="dy-table-shell">
        <div ref={stageRef} className={`dy-table-stage ${bombFlash ? 'is-bomb-shake' : ''}`} data-opponents={opponents.length}>
          <TableImg src={`/assets/${table}/table-desktop.webp`} fallback="/assets/dengyan/table-desktop.webp" className="dy-table-bg dy-table-bg-desktop" />
          <TableImg src={`/assets/${table}/table-mobile.webp`} fallback="/assets/dengyan/table-mobile.webp" className="dy-table-bg dy-table-bg-mobile" />

          <TableTurnPointer
            active={turnActive}
            desktopTarget={currentSeat !== null ? coords.d.get(currentSeat) ?? null : null}
            mobileTarget={currentSeat !== null ? coords.m.get(currentSeat) ?? null : null}
            desktopCenter={{ x: 50, y: 43 }}
            mobileCenter={{ x: 50, y: 49 }}
            desktopRadii={{ x: 24, y: 22 }}
            mobileRadii={{ x: 24.5, y: 24.5 }}
            label={actor ? `轮到 ${actor.nickname}` : undefined}
          />

          {flights.length > 0 && (
            <div className="dy-flight-layer" aria-hidden="true">
              {flights.map((f) => (
                <span
                  key={f.id}
                  className="dy-fly-card"
                  style={{ '--from-x': `${f.from.x}%`, '--from-y': `${f.from.y}%`, '--to-x': '50%', '--to-y': '47%' } as CSSProperties}
                >
                  <DyCard faceDown size="xs" />
                </span>
              ))}
            </div>
          )}

          {bombFlash && (
            <div className="dy-bomb-toast" role="status">
              <Flame size={16} className="shrink-0 text-[#FDE68A]" />
              <span>{bombFlash}！</span>
            </div>
          )}

          <div className="dy-center-zone" style={{ '--center-y': '43%', '--m-center-y': '49%' } as CSSProperties}>
            <div className="dy-deck-bar">{centerChips}</div>
            {board ? (
              board
            ) : trick ? (
              <div key={`t-${trick.seq}`} className="dy-trick-area">
                <div className="dy-trick-cards" data-dense={trick.cards.length >= 5 ? '' : undefined}>
                  {trick.cards.map((card, i) => (
                    <span key={`${trick.seq}-${card}`}>{renderCard(card, { size: 'md', animate: true, delayMs: i * 40 })}</span>
                  ))}
                </div>
                <div className="dy-trick-meta">
                  <span className="font-extrabold text-[#FEF3C7]">{trick.owner}</span>
                  <span>·</span>
                  <span className="font-bold text-[#FDE68A]">{trick.label}</span>
                </div>
              </div>
            ) : (
              <div className="dy-empty-trick">
                <span>{emptyText}</span>
              </div>
            )}
          </div>

          {opponents.map((p, i) => {
            const pos = desk[i];
            const mPos = mob[i];
            const seat = seatMap.get(p.seatIndex);
            const isTurn = turnActive && currentSeat === p.seatIndex;
            const low = turnActive && p.handCount > 0 && p.handCount <= 2;
            return (
              <button
                key={p.seatIndex}
                type="button"
                onClick={() => setInspect(p.seatIndex)}
                className={`dy-seat ${isTurn ? 'is-turn' : ''} ${p.passed ? 'is-passed' : ''}`}
                data-side={side(mPos)}
                style={{ '--sx': `${pos.x}%`, '--sy': `${pos.y}%`, '--mx': `${mPos.x}%`, '--my': `${mPos.y}%` } as CSSProperties}
                aria-label={`${p.nickname}，剩 ${p.handCount} 张`}
              >
                {p.revealedHand && p.revealedHand.length > 0 ? (
                  <div className="dy-seat-reveal">
                    {p.revealedHand.slice(0, 6).map((card) => (
                      <span key={card} className="-ml-2 first:ml-0">
                        {renderCard(card, { size: 'xs' })}
                      </span>
                    ))}
                    {p.revealedHand.length > 6 && <span className="ml-1 text-[10px] font-extrabold text-[#FDE68A]">+{p.revealedHand.length - 6}</span>}
                  </div>
                ) : (
                  p.handCount > 0 && (
                    <div className="dy-seat-fan" aria-hidden="true">
                      {Array.from({ length: Math.min(4, p.handCount) }, (_, k) => (
                        <DyCard key={k} faceDown size="xs" className="-ml-4 first:ml-0" />
                      ))}
                      <span className={`dy-count-pill ${low ? 'is-alert' : ''}`}>{p.handCount}</span>
                    </div>
                  )
                )}
                <div className="dy-seat-plate">
                  {p.tag && <span className={`climb-tag is-${p.tag.tone}`}>{p.tag.text}</span>}
                  <span className="dy-seat-name-row">
                    <span className="dy-seat-name">{p.nickname}</span>
                    {p.isBot && <AiMark size={12} />}
                    {!p.isBot && seat?.isMember && <MemberMark height={11} />}
                  </span>
                  <span className="dy-seat-sub-row">
                    <AvatarBadge seat={p.seatIndex} avatarId={p.avatarId} frameId={seat?.frameId} size="sm" className="!h-6 !w-6 shrink-0" />
                    <span className="whitespace-nowrap text-[13px] font-extrabold leading-none tabular-nums text-[#FDE68A]">{p.score}</span>
                  </span>
                </div>
                <div className="dy-seat-badges">
                  {low && <span className="dy-badge-alert">{p.handCount === 1 ? '报单!' : '报双!'}</span>}
                  {p.lastAction && (
                    <span key={`a-${p.seatIndex}-${p.lastAction}`} className={`dy-badge-act ${p.passed ? 'is-pass' : ''}`}>
                      {p.lastAction}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {me && (
          <div className={`dy-my-seat ${isMyTurn ? 'is-turn' : ''}`} aria-label="我的手牌">
            <div className="dy-my-meta-bar">
              <div className="flex min-w-0 items-center gap-1.5">
                <AvatarBadge avatarId={me.avatarId} seat={me.seatIndex} frameId={seatMap.get(me.seatIndex)?.frameId} size="sm" className="!h-6 !w-6 shrink-0" />
                <span className="text-[13px] font-extrabold text-[#FFFDF9] [overflow-wrap:anywhere]">{me.nickname}</span>
                {meTag && <span className={`climb-tag is-${meTag.tone} is-inline`}>{meTag.text}</span>}
                <span className="whitespace-nowrap rounded-full bg-[#FDE68A]/20 px-2 py-0.5 text-[14px] font-black leading-none text-[#FDE68A] tabular-nums">{meScore}</span>
                <span className="whitespace-nowrap text-xs font-bold text-[#E7DCC9]/90 tabular-nums">余{hand.length}张</span>
              </div>
              <div className="shrink-0 text-[11px] font-bold">{selection}</div>
            </div>
            <div className="climb-hand-box">
              <div className="climb-hand" aria-label="我的手牌" style={{ '--cols': columns.length } as CSSProperties}>
                {columns.length === 0 ? (
                  <span className="rounded-full bg-[#166534]/90 px-3 py-1 text-xs font-extrabold text-[#DCFCE7]">手牌出完了</span>
                ) : (
                  columns.map((col, ci) => (
                    <div
                      key={`${ci}-${col[0]}`}
                      className="climb-col"
                      style={{ '--depth': col.length, '--dy': `${Math.min(18, Math.floor(96 / Math.max(1, col.length - 1)))}px` } as CSSProperties}
                    >
                      {col.map((card, k) => (
                        <div key={card} className={`climb-slot ${selected.includes(card) ? 'is-up' : ''}`} style={{ '--k': k } as CSSProperties}>
                          {renderCard(card, {
                            size: 'lg',
                            selected: selected.includes(card),
                            onClick: handEnabled ? () => onToggle(card) : undefined,
                            className: 'climb-card',
                          })}
                        </div>
                      ))}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {inspectP && (
        <DetailSheet onClose={() => setInspect(null)}>
          <div className="flex flex-col items-center gap-1.5">
            <AvatarBadge avatarId={inspectP.avatarId} frameId={inspectSeat?.frameId} size="md" />
            <p className="flex items-center gap-1 text-base font-extrabold text-[#2C241D] [overflow-wrap:anywhere]">
              {inspectP.nickname}
              {inspectP.isBot && <AiMark size={15} />}
              {!inspectP.isBot && inspectSeat?.isMember && <MemberMark height={14} />}
            </p>
            <p className="text-[11px] text-[#786B5D]">
              {inspectP.isBot ? <AiLevelChip level={inspectSeat?.botLevel ?? 'normal'} /> : `Lv.${inspectSeat?.level ?? 1}`}
            </p>
          </div>
          <ul className="mt-3 space-y-1.5 text-left text-xs">
            {inspectP.details.map((row) => (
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
