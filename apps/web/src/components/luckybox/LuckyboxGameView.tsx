import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, X } from 'lucide-react';
import {
  LB_BOX_POINTS,
  LB_ROUNDS,
  LB_TURNS,
  lbBonusTargets,
  lbCard,
  lbCardNo,
  lbCurrent,
  lbMarkOptions,
  lbScore,
  lbStarPoints,
  type LbAction,
  type LbBonus,
  type LbBox,
  type LbPlayer,
  type LbState,
  type RoomState,
} from '@partygame/shared';
import { useGameLayout } from '../../lib/gameLayout';
import { AvatarBadge } from '../AvatarBadge';
import { EmoteButton } from '../EmoteBar';
import { BonusIcon, KindIcon, LB_DIGIT_HEX } from './LuckyboxPieces';
import { RuleText, type RuleTerm } from '../RuleText';
import { MarkedLog } from '../LogText';

interface Props {
  room: RoomState;
  state: LbState;
  mySeatIndex: number | null;
  onAction: (action: LbAction) => Promise<void>;
  onEmote: (emoteId: string) => void;
}

const INK = '#2C241D';

type CellHint = { cost: number } | null;

/** A 3×3 Lucky Box with its row (right) and column (bottom) bonuses. */
function BoxCard({
  box,
  cell,
  hints,
  picked,
  recent,
  onCell,
  stamp,
}: {
  box: LbBox;
  cell: number;
  hints?: Map<number, CellHint>;
  picked?: number | null;
  recent?: Set<number>;
  onCell?: (ci: number) => void;
  stamp?: string | null;
}) {
  const card = lbCard(box.cardId);
  const icon = Math.max(14, Math.round(cell * 0.44));
  const full = box.marks.every(Boolean);
  const anyHint = !!hints && hints.size > 0;
  return (
    <div
      className={`relative shrink-0 rounded-[14px] p-1.5 transition ${anyHint ? 'ring-2 ring-[#F59E0B]' : ''}`}
      style={{ background: `url(/assets/luckybox/paper.jpg) center / 256px, #FFF8EA`, boxShadow: '0 2px 6px rgba(120,70,10,0.18), inset 0 0 0 1px rgba(180,120,40,0.25)' }}
    >
      <div className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(3, ${cell}px) ${icon + 4}px`, gridTemplateRows: `repeat(3, ${cell}px) ${icon + 4}px` }}>
        {[0, 1, 2].map((r) => (
          <FragmentRow key={r}>
            {[0, 1, 2].map((c) => {
              const ci = r * 3 + c;
              const n = card.grid[ci];
              const marked = box.marks[ci];
              const hint = hints?.get(ci);
              const can = hint !== undefined;
              return (
                <Cell
                  key={ci}
                  onClick={can ? () => onCell?.(ci) : undefined}
                  className={`relative flex items-center justify-center rounded-[9px] font-black leading-none transition ${
                    can ? 'active:scale-90' : ''
                  } ${picked === ci ? 'ring-[3px] ring-[#E8590C] scale-105' : ''}`}
                  style={{
                    fontSize: cell * 0.6,
                    color: marked ? '#BFB2A0' : LB_DIGIT_HEX[n],
                    background: marked ? '#F1E8D8' : can ? (hint && hint.cost > 0 ? '#FFF1C9' : '#FFE08A') : '#FFFFFF',
                    boxShadow: can ? 'inset 0 0 0 2px #F59E0B' : 'inset 0 0 0 1px #EADFCB',
                  }}
                  aria-label={`${n}${marked ? ' 已划' : ''}`}
                >
                  {n}
                  {marked && <Cross fresh={recent?.has(ci)} />}
                  {hint && hint.cost > 0 && (
                    <span className="absolute -right-1 -top-1 flex items-center rounded-full bg-[#F08C00] px-1 text-[9px] font-black leading-[14px] text-white shadow-xs">
                      ⚡{hint.cost}
                    </span>
                  )}
                </Cell>
              );
            })}
            <span className="flex items-center justify-center">
              <BonusIcon b={card.lines[r]} size={icon} faded={box.claimed[r]} />
            </span>
          </FragmentRow>
        ))}
        {[0, 1, 2].map((c) => (
          <span key={`c${c}`} className="flex items-center justify-center">
            <BonusIcon b={card.lines[3 + c]} size={icon} faded={box.claimed[3 + c]} />
          </span>
        ))}
        <span className="flex items-end justify-end pr-0.5 text-[8px] font-bold text-[#C4B49C]">{lbCardNo(box.cardId)}</span>
      </div>
      {full && stamp && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="rotate-[-12deg] rounded-xl border-[3px] border-[#C2410C] bg-[#FFF8EA]/85 px-2.5 py-0.5 text-[15px] font-black tracking-wider text-[#C2410C] shadow-sm">{stamp}</span>
        </span>
      )}
    </div>
  );
}

/** A square: a button only when it can be tapped (disabled buttons would swallow a parent's tap). */
function Cell({ onClick, ...rest }: React.HTMLAttributes<HTMLElement> & { onClick?: () => void }) {
  return onClick ? <button type="button" onClick={onClick} {...rest} /> : <span role="img" {...rest} />;
}

function FragmentRow({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

/** Marker stroke over a crossed number. */
function Cross({ fresh }: { fresh?: boolean }) {
  return (
    <svg viewBox="0 0 40 40" className={`pointer-events-none absolute inset-0 h-full w-full ${fresh ? 'animate-lb-cross' : ''}`} aria-hidden>
      <path d="M9 10 L31 31 M31 9 L10 31" stroke="#C2410C" strokeWidth="4.2" strokeLinecap="round" fill="none" opacity="0.9" />
    </svg>
  );
}

/** A box card as offered in the draft. */
function OfferCard({ cardId, cell, selected, onClick }: { cardId: number; cell: number; selected: boolean; onClick: () => void }) {
  const box: LbBox = { cardId, marks: Array(9).fill(false), claimed: Array(6).fill(false), doneRound: null };
  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onClick={onClick}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onClick()}
      className={`relative cursor-pointer rounded-[16px] transition ${selected ? '-translate-y-1 ring-[3px] ring-[#E8590C]' : 'opacity-90'}`}
    >
      <BoxCard box={box} cell={cell} />
      {selected && (
        <span className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#E8590C] text-white shadow">
          <Check className="h-4 w-4" />
        </span>
      )}
    </div>
  );
}

function liveScore(s: LbState, p: LbPlayer) {
  return s.phase === 'finished' && p.final ? p.final.total : lbScore(s, p).total;
}

/* ------------------------------------------------------------------ */
/* View                                                                */
/* ------------------------------------------------------------------ */

/** Bonus icons in the rule sheet (RuleText). */
const LB_TERMS: readonly RuleTerm[] = [
  { match: '闪电', icon: <KindIcon kind="bolt" size={16} />, bg: '#fff1d6', fg: '#9a5b00' },
  { match: '月亮', icon: <KindIcon kind="moon" size={16} />, bg: '#e9e5fb', fg: '#3b2a8f' },
  { match: ['星星', '星'], icon: <KindIcon kind="star" size={16} />, bg: '#fff6cc', fg: '#8a6a00' },
  { match: '盒子', bg: '#efe6d3', fg: '#5a4526' },
  { match: /\d+\s?分/, bg: '#fdf1d2', fg: '#7a4b06' },
];
const LbText = ({ text }: { text: string }) => <RuleText text={text} terms={LB_TERMS} />;

export function LuckyboxGameView({ state, mySeatIndex, onAction, onEmote }: Props) {
  const { ref: rootRef, width, wide, wideH } = useGameLayout<HTMLDivElement>();
  const s = state;
  const meIdx = mySeatIndex === null ? -1 : s.players.findIndex((p) => p.seatIndex === mySeatIndex);
  const me = meIdx >= 0 ? s.players[meIdx] : null;
  const finished = s.phase === 'finished';
  const n = lbCurrent(s);
  const [busy, setBusy] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [peek, setPeek] = useState<number | null>(null);
  const [keep, setKeep] = useState<number[]>([]);
  /** A square that costs lightning waits for a second tap. */
  const [pick, setPick] = useState<{ box: number; cell: number; cost: number } | null>(null);
  const [pendingSel, setPendingSel] = useState(0);
  /** Show squares reachable with lightning (always on when nothing matches exactly). */
  const [useBolts, setUseBolts] = useState(false);

  useEffect(() => {
    setPick(null);
    setPendingSel(0);
  }, [s.seq]);
  useEffect(() => setUseBolts(false), [s.round, s.revealed.length]);
  useEffect(() => setKeep([]), [s.round, s.phase]);

  const act = async (a: LbAction) => {
    if (busy) return;
    setBusy(true);
    try {
      await onAction(a);
      setPick(null);
    } finally {
      setBusy(false);
    }
  };

  /* Sizes: two boxes per row on a phone. */
  // Wide: the right column gets 1.2 of 2.2 shares (see the grid below).
  const colW = wide ? Math.max(360, ((width - 12) * 1.2) / 2.2) : width;
  const perRow = colW >= 600 ? 3 : 2;
  // Box width ≈ 3.44·cell (3 squares + bonus column) + 25px (gaps and padding); the section adds ~20px.
  const cell = Math.max(24, Math.min(wide ? 52 : 46, Math.floor((colW - 20 - (perRow - 1) * 8 - perRow * 25) / (perRow * 3.5))));

  /* What can I click? */
  const status = me && !finished ? me.status : 'done';
  const hintsByBox = useMemo(() => {
    const m = new Map<number, Map<number, CellHint>>();
    if (!me || finished) return m;
    const add = (b: number, c: number, h: CellHint) => {
      if (!m.has(b)) m.set(b, new Map());
      m.get(b)!.set(c, h);
    };
    if (status === 'mark' && n !== null) {
      const opts = lbMarkOptions(me, n);
      const exact = opts.some(([, , c]) => c === 0);
      for (const [b, c, cost] of opts) if (cost === 0 || useBolts || !exact) add(b, c, { cost });
    }
    if (status === 'bonus') {
      const pd = me.pending[Math.min(pendingSel, me.pending.length - 1)];
      if (pd) for (const [b, c] of lbBonusTargets(me, pd)) add(b, c, null);
    }
    return m;
  }, [me, status, n, pendingSel, finished, useBolts]);
  const exactAvailable = status === 'mark' && me && n !== null && lbMarkOptions(me, n).some(([, , c]) => c === 0);

  const onCell = (b: number, c: number) => {
    if (!me || busy) return;
    if (status === 'mark') {
      const cost = hintsByBox.get(b)?.get(c)?.cost ?? 0;
      if (cost > 0 && !(pick && pick.box === b && pick.cell === c)) return setPick({ box: b, cell: c, cost });
      void act({ type: 'mark', box: b, cell: c });
    } else if (status === 'bonus') {
      void act({ type: 'bonus', pending: Math.min(pendingSel, me.pending.length - 1), box: b, cell: c });
    }
  };

  /* ---------------- number strip ---------------- */
  const seen = Array(10).fill(0);
  for (const x of s.revealed) seen[x] += 1;
  const numberEl = (
    <section className="flex items-center gap-2.5 rounded-[18px] border border-[#F2D7A6] bg-gradient-to-br from-[#FFF4DC] to-[#FFE3B0] px-2.5 py-2 shadow-xs">
      <div
        key={`${s.round}-${s.revealed.length}`}
        className="animate-lb-flip flex h-[62px] w-[48px] shrink-0 items-center justify-center rounded-[12px] bg-white text-[38px] font-black leading-none shadow"
        style={{ color: n ? LB_DIGIT_HEX[n] : '#C4B49C', boxShadow: '0 3px 8px rgba(150,90,10,0.25), inset 0 0 0 2px #F3C76B' }}
        aria-label={n ? `本张数字 ${n}` : '还没翻牌'}
      >
        {finished ? '终' : s.phase === 'draft' ? '·' : n}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-1.5 text-[12px] font-bold text-[#7A4B00]">
          <span className="text-[14px] font-black text-[#2C241D]">
            第 {Math.min(s.round, LB_ROUNDS)}/{LB_ROUNDS} 轮
          </span>
          {s.phase === 'play' && (
            <span>
              第 {s.revealed.length}/{LB_TURNS} 张
            </span>
          )}
          <span className="ml-auto text-[11px] font-semibold text-[#9A6A1F]">本轮满盒 {LB_BOX_POINTS[Math.min(s.round, LB_ROUNDS) - 1]} 分</span>
        </div>
        {/* 1-9 tracker: two pips each, filled when that copy came up this round. */}
        <div className="mt-1 grid grid-cols-9 gap-[3px]">
          {Array.from({ length: 9 }, (_, i) => i + 1).map((d) => (
            <div key={d} className="flex flex-col items-center rounded-[6px] bg-white/70 py-[1px]">
              <span className="text-[12px] font-black leading-[15px]" style={{ color: seen[d] >= 2 ? '#C9BBA5' : LB_DIGIT_HEX[d] }}>
                {d}
              </span>
              <span className="flex gap-[2px] pb-[2px]">
                {[0, 1].map((k) => (
                  <span key={k} className="h-[4px] w-[4px] rounded-full" style={{ background: k < seen[d] ? LB_DIGIT_HEX[d] : '#E8DCC6' }} />
                ))}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );

  /* ---------------- opponents ---------------- */
  const others = s.players.filter((_, i) => i !== meIdx);
  const othersEl = others.length > 0 && (
    <section className={`grid gap-1.5 ${wide ? 'grid-cols-2' : others.length > 3 ? 'grid-cols-3' : others.length === 1 ? 'grid-cols-1' : others.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
      {others.map((p) => {
        const busyP = !finished && p.status !== 'done';
        const won = finished && s.winnerSeatIndices.includes(p.seatIndex);
        return (
          <button
            key={p.seatIndex}
            type="button"
            onClick={() => setPeek(p.seatIndex)}
            className={`flex min-w-0 items-center gap-1 rounded-[14px] border bg-[#FFFDF9] px-1 py-1 text-left active:scale-[0.98] ${won ? 'border-[#E0A100] ring-2 ring-[#E0A100]/50' : 'border-[#E7DFD1]'}`}
          >
            <span className="relative shrink-0">
              <AvatarBadge seat={p.seatIndex} avatarId={p.avatarId} size="lg" className="!h-[42px] !w-[42px]" />
              <span
                className={`absolute -bottom-0.5 -right-0.5 flex h-[14px] w-[14px] items-center justify-center rounded-full border-2 border-white ${busyP ? 'bg-[#F59E0B] animate-pulse' : 'bg-[#2F9E44]'}`}
                aria-label={busyP ? '思考中' : '已完成'}
              />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block [overflow-wrap:anywhere] text-[11px] font-bold leading-[13px] text-[#2C241D]">{p.nickname}</span>
              <span className="flex items-center gap-1 text-[10px] font-semibold leading-[14px] text-[#786B5D]">
                <span className="font-black text-[#B45309]">{liveScore(s, p)}</span>
                <span className="inline-flex items-center"><KindIcon kind="moon" size={11} />{p.moons}</span>
                <span className="inline-flex items-center"><KindIcon kind="bolt" size={11} />{p.bolts}</span>
              </span>
            </span>
          </button>
        );
      })}
    </section>
  );

  /* ---------------- me ---------------- */
  const recent = new Map<number, Set<number>>();
  for (const [b, c] of me?.lastMarks ?? []) {
    if (!recent.has(b)) recent.set(b, new Set());
    recent.get(b)!.add(c);
  }
  const roundStars = me ? me.stars[Math.min(s.round, LB_ROUNDS) - 1] : 0;
  const myEl = me && (
    <section className="flex flex-col gap-2 rounded-[18px] border border-[#E7DFD1] bg-[#FFFDF9]/95 p-2">
      <div className="flex items-center gap-2">
        <AvatarBadge seat={me.seatIndex} avatarId={me.avatarId} size="lg" className="!h-[44px] !w-[44px]" />
        <span className="text-[13px] font-black text-[#2C241D]">我</span>
        <span className="rounded-full bg-[#FFF1D6] px-2 text-[12px] font-black leading-[22px] text-[#B45309]">{liveScore(s, me)} 分</span>
        <span className="ml-auto flex items-center gap-2 text-[12px] font-black text-[#574C41]">
          <span className="inline-flex items-center gap-0.5" title="本轮星星">
            {[0, 1, 2].map((k) => (
              <span key={k} className={k < roundStars ? '' : 'opacity-25 grayscale'}>
                <KindIcon kind="star" size={15} />
              </span>
            ))}
          </span>
          <span className="inline-flex items-center gap-0.5"><KindIcon kind="bolt" size={16} />{me.bolts}</span>
          <span className="inline-flex items-center gap-0.5"><KindIcon kind="moon" size={16} />{me.moons}</span>
        </span>
      </div>
      {me.status === 'draft' && !finished ? (
        <div className="flex flex-col gap-1.5">
          <p className="text-[12px] font-bold text-[#7A4B00]">
            挑 {me.keep} 张{s.round === 1 ? '开局' : '新'}盒子（已选 {keep.length}/{me.keep}）
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {me.offer.map((id) => (
              <OfferCard
                key={id}
                cardId={id}
                cell={cell}
                selected={keep.includes(id)}
                onClick={() =>
                  setKeep((k) => (k.includes(id) ? k.filter((x) => x !== id) : me.keep === 1 ? [id] : k.length < me.keep ? [...k, id] : k))
                }
              />
            ))}
          </div>
        </div>
      ) : null}
      {me.boxes.length > 0 && (
        <div className="flex flex-wrap justify-center gap-2">
          {me.boxes.map((b, bi) => (
            <BoxCard
              key={`${b.cardId}`}
              box={b}
              cell={cell}
              hints={hintsByBox.get(bi)}
              picked={pick && pick.box === bi ? pick.cell : null}
              recent={recent.get(bi)}
              onCell={(ci) => onCell(bi, ci)}
              stamp={b.doneRound ? `满 +${LB_BOX_POINTS[b.doneRound - 1]}` : null}
            />
          ))}
        </div>
      )}
      {me.status === 'draft' && me.boxes.length > 0 && <p className="text-center text-[11px] text-[#8C7E6F]">↑ 手上还没划满的盒子，下一轮继续</p>}
    </section>
  );

  /* ---------------- final ---------------- */
  const finalEl = finished && (
    <section className="rounded-[18px] border border-[#F2D7A6] bg-[#FFFBF2] p-2.5">
      <h3 className="mb-1.5 text-[13px] font-black text-[#2C241D]">终局计分</h3>
      <table className="w-full text-[11px] text-[#574C41]">
        <thead>
          <tr className="text-[#8C7E6F]">
            <th className="text-left font-semibold">玩家</th>
            <th className="font-semibold">满盒</th>
            <th className="font-semibold">星星</th>
            <th className="font-semibold">散格</th>
            <th className="font-semibold">月亮</th>
            <th className="font-semibold">合计</th>
          </tr>
        </thead>
        <tbody>
          {[...s.players]
            .sort((a, b) => (b.final?.total ?? 0) - (a.final?.total ?? 0) || b.moons - a.moons)
            .map((p) => (
              <tr key={p.seatIndex} className={s.winnerSeatIndices.includes(p.seatIndex) ? 'font-black text-[#B45309]' : ''}>
                <td className="max-w-[110px] [overflow-wrap:anywhere] py-0.5 leading-tight">{p.seatIndex === mySeatIndex ? '我' : p.nickname}</td>
                <td className="text-center">{p.final?.boxes}</td>
                <td className="text-center">{p.final?.stars}</td>
                <td className="text-center">{p.final?.leftover}</td>
                <td className="text-center">{p.final && (p.final.moons > 0 ? `+${p.final.moons}` : p.final.moons)}</td>
                <td className="text-center font-black">{p.final?.total}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </section>
  );

  /* ---------------- bar ---------------- */
  const waiting = s.players.filter((p) => p.status !== 'done' && p.seatIndex !== mySeatIndex).length;
  let promptLine: React.ReactNode = '';
  const buttons: React.ReactNode[] = [];
  const btn = 'shrink-0 rounded-2xl px-4 h-10 text-[13px] font-black active:scale-95 transition disabled:opacity-50';
  if (finished) {
    const top = s.players.filter((p) => s.winnerSeatIndices.includes(p.seatIndex));
    promptLine =
      top.length > 3
        ? `${top.length} 人并列获胜！`
        : `${top.map((p) => (p.seatIndex === mySeatIndex ? '你' : p.nickname)).join('、')} 获胜！`;
  } else if (!me) {
    promptLine = s.phase === 'draft' ? '大家在挑盒子…' : `翻出 ${n}，大家在划格子…`;
  } else if (status === 'draft') {
    promptLine = `挑 ${me.keep} 张盒子`;
    buttons.push(
      <button key="ok" type="button" disabled={keep.length !== me.keep || busy} onClick={() => void act({ type: 'draft', keep })} className={`${btn} bg-[#E8590C] text-white`}>
        就要这{me.keep === 1 ? '张' : '几张'}
      </button>,
    );
  } else if (status === 'mark' && n !== null) {
    if (pick) {
      const target = lbCard(me.boxes[pick.box].cardId).grid[pick.cell];
      promptLine = (
        <>
          花 <KindIcon kind="bolt" size={13} />×{pick.cost}，把 {n} 当成 {target} 划掉？
        </>
      );
      buttons.push(
        <button key="yes" type="button" disabled={busy} onClick={() => void act({ type: 'mark', box: pick.box, cell: pick.cell })} className={`${btn} bg-[#F08C00] text-white`}>
          花闪电划掉
        </button>,
        <button key="no" type="button" onClick={() => setPick(null)} className={`${btn} bg-[#EFE6D6] text-[#2C241D]`}>
          取消
        </button>,
      );
    } else if (exactAvailable) {
      promptLine = useBolts ? `翻出 ${n}：带 ⚡ 的格子要花闪电` : `翻出 ${n}：点一个亮着的格子划掉`;
      if (me.bolts > 0) {
        buttons.push(
          <button
            key="bolt"
            type="button"
            onClick={() => setUseBolts((v) => !v)}
            className={`shrink-0 flex h-10 items-center gap-1 rounded-2xl px-3 text-[13px] font-black ${useBolts ? 'bg-[#F08C00] text-white' : 'bg-[#EFE6D6] text-[#2C241D]'}`}
          >
            <KindIcon kind="bolt" size={16} />
            {useBolts ? '收起闪电' : '用闪电'}
          </button>,
        );
      }
    } else {
      promptLine = `没有 ${n}。可以花闪电改数字（带 ⚡ 的格子），或者这回合不划`;
      buttons.push(
        <button key="skip" type="button" disabled={busy} onClick={() => void act({ type: 'skip' })} className={`${btn} bg-[#EFE6D6] text-[#2C241D]`}>
          不划
        </button>,
      );
    }
  } else if (status === 'bonus') {
    const sel = Math.min(pendingSel, me.pending.length - 1);
    promptLine = me.pending.length > 1 ? '连锁奖励：先选一个，再点格子' : `连锁奖励：${me.pending[0]?.kind === 'wild' ? '问号，任选一格划掉' : `再划一个 ${me.pending[0]?.n}`}`;
    if (me.pending.length > 1) {
      me.pending.forEach((pd, i) =>
        buttons.push(
          <button
            key={`p${i}`}
            type="button"
            onClick={() => setPendingSel(i)}
            className={`shrink-0 flex h-10 items-center gap-1 rounded-2xl px-3 text-[13px] font-black ${i === sel ? 'bg-[#E8590C] text-white' : 'bg-[#EFE6D6] text-[#2C241D]'}`}
          >
            <BonusIcon b={pd.kind === 'wild' ? { kind: 'wild' } : { kind: 'num', n: pd.n! }} size={18} />
            {pd.kind === 'wild' ? '任意' : pd.n}
          </button>,
        ),
      );
    }
  } else {
    promptLine = s.phase === 'draft' ? `等其他人挑盒子（还有 ${waiting} 人）` : waiting ? `已划好，等其他人（还有 ${waiting} 人）` : '…';
  }
  const myTurn = !!me && !finished && status !== 'done';
  const barEl = (
    <div className={wide ? '' : 'sticky bottom-0 z-30 mt-auto pt-2 safe-bottom'}>
      <div className={`game-bar flex flex-col justify-center gap-1.5 px-3 py-2 ${myTurn ? 'ring-2 ring-[#E0A100]/70' : ''}`}>
        <p className="flex items-center gap-0.5 text-[12px] font-bold leading-[17px] text-[#3D3228]">{promptLine}</p>
        <div className="flex flex-wrap items-center gap-2">
          {buttons}
          <span className="ml-auto" />
          <button type="button" onClick={() => setShowRules(true)} className="shrink-0 flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F3EDE2] text-[#786B5D]" aria-label="规则">
            <BookOpen className="h-4 w-4" />
          </button>
          <EmoteButton onSend={onEmote} />
        </div>
      </div>
    </div>
  );

  /* ---------------- log ---------------- */
  const logRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [s.logs.at(-1)?.id]);
  const toneColor: Record<string, string> = { info: '#574C41', good: '#B45309', round: '#2C241D' };
  const logsEl = (
    <section className="rounded-[16px] border border-[#E7DFD1] bg-[#FFFDF9]/95 px-2.5 py-2">
      <div className="mb-1 text-[11px] font-black text-[#2C241D]">记录</div>
      <ol ref={logRef} className={`flex flex-col gap-0.5 overflow-y-auto ${wide ? 'max-h-none' : 'max-h-[110px]'}`}>
        {s.logs.slice(-40).map((l) => (
          <li key={l.id} className="text-[11px] leading-[16px]" style={{ color: toneColor[l.tone], fontWeight: l.tone === 'round' ? 800 : 400 }}>
            <MarkedLog text={l.text} names={s.players.map((p) => ({ name: p.nickname }))} />
          </li>
        ))}
      </ol>
    </section>
  );

  const peekP = peek !== null ? s.players.find((p) => p.seatIndex === peek) : null;

  return (
    <div ref={rootRef} className="flex flex-1 flex-col" style={{ color: INK }}>
      {wide ? (
        <div className="grid flex-1 gap-3" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(360px,1.2fr)', height: wideH }}>
          <div className="flex min-h-0 flex-col gap-2 overflow-y-auto pr-1">
            {othersEl}
            {finalEl}
            {logsEl}
          </div>
          <div className="flex min-h-0 flex-col gap-2 overflow-y-auto">
            {numberEl}
            {myEl}
            {barEl}
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col gap-2">
          {numberEl}
          {othersEl}
          {finalEl}
          {myEl}
          {logsEl}
          {barEl}
        </div>
      )}
      {peekP && <PeekSheet s={s} p={peekP} cell={Math.max(24, cell - 6)} onClose={() => setPeek(null)} />}
      {showRules && <RulesSheet onClose={() => setShowRules(false)} />}
    </div>
  );
}

function PeekSheet({ s, p, cell, onClose }: { s: LbState; p: LbPlayer; cell: number; onClose: () => void }) {
  const sc = lbScore(s, p);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-[2px] md:items-center md:p-6" onClick={onClose}>
      <div className="w-full max-w-lg max-h-[85dvh] overflow-y-auto rounded-t-3xl md:rounded-3xl bg-[#FFFDF9] p-4 pb-5 safe-bottom shadow-2xl animate-sheet-up" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex items-center gap-2">
          <AvatarBadge seat={p.seatIndex} avatarId={p.avatarId} size="lg" className="!h-[44px] !w-[44px]" />
          <h3 className="min-w-0 [overflow-wrap:anywhere] text-base font-black leading-tight text-[#2C241D]">{p.nickname}</h3>
          <span className="rounded-full bg-[#FFF1D6] px-2 text-[12px] font-black leading-[22px] text-[#B45309]">{s.phase === 'finished' && p.final ? p.final.total : sc.total} 分</span>
          <button type="button" onClick={onClose} className="ml-auto flex h-9 w-9 items-center justify-center rounded-xl bg-[#F3EDE2] text-[#786B5D]" aria-label="关闭">
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-semibold text-[#574C41]">
          <span className="inline-flex items-center gap-0.5"><KindIcon kind="bolt" size={14} />闪电 {p.bolts}</span>
          <span className="inline-flex items-center gap-0.5"><KindIcon kind="moon" size={14} />月亮 {p.moons}</span>
          <span className="inline-flex items-center gap-0.5">
            <KindIcon kind="star" size={14} />
            星星 {p.stars.slice(0, Math.min(s.round, LB_ROUNDS)).map((k) => Math.min(3, k)).join(' / ')}（{p.stars.reduce((t, k) => t + lbStarPoints(k), 0)} 分）
          </span>
          <span>满盒 {p.stats.filled} 个</span>
        </p>
        {p.boxes.length ? (
          <div className="flex flex-wrap justify-center gap-2">
            {p.boxes.map((b) => (
              <BoxCard key={b.cardId} box={b} cell={cell} stamp={b.doneRound ? `满 +${LB_BOX_POINTS[b.doneRound - 1]}` : null} />
            ))}
          </div>
        ) : (
          <p className="text-center text-[12px] text-[#8C7E6F]">桌上没有盒子</p>
        )}
      </div>
    </div>
  );
}

function RulesSheet({ onClose }: { onClose: () => void }) {
  const ex = (kind: LbBonus) => <BonusIcon b={kind} size={22} />;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-[2px] md:items-center md:p-6" onClick={onClose}>
      <div className="w-full max-w-lg max-h-[85dvh] overflow-y-auto rounded-t-3xl md:rounded-3xl bg-[#FFFDF9] p-4 pb-5 safe-bottom shadow-2xl animate-sheet-up" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex items-center gap-2">
          <h3 className="text-base font-black text-[#2C241D]">超级幸运盒子 · 规则速查</h3>
          <button type="button" onClick={onClose} className="ml-auto flex h-9 w-9 items-center justify-center rounded-xl bg-[#F3EDE2] text-[#786B5D]" aria-label="关闭">
            <X className="h-4 w-4" />
          </button>
        </div>
        <ul className="flex flex-col gap-1 rounded-xl bg-[#F7F3EC] px-3 py-2 text-[12px] leading-[18px] text-[#574C41]">
          <li><LbText text="共 4 轮，每轮从 18 张数字牌（1–9 各 2 张）里翻 9 张。" /></li>
          <li><LbText text="每翻一张，所有人同时在自己任意一个盒子里划掉 1 个相同数字；有就必须划，没有就跳过。" /></li>
          <li><LbText text="闪电：每花 1 个，本次数字 ±1，9 和 1 相连。开局每人 4 个。" /></li>
          <li><LbText text="划满一行或一列，拿那一行/列的奖励；奖励可以连锁。" /></li>
          <li>轮末：本轮划满的盒子每个得 {LB_BOX_POINTS.join(' / ')} 分（第 1–4 轮），然后移走；再摸 3 张新盒子留 1 张。没划满的留着继续。</li>
          <li><LbText text="终局：没划满的盒子每 2 个叉 1 分；月亮最多 +6、最少 −6（两人局不扣）；同分月亮多者胜。" /></li>
        </ul>
        <div className="mt-2 flex flex-col gap-1.5 text-[12px] text-[#574C41]">
          <div className="flex items-center gap-2">{ex({ kind: 'star' })}<b className="w-12 text-[#2C241D]">星星</b>本轮 1 / 2 / 3 颗得 1 / 4 / 9 分</div>
          <div className="flex items-center gap-2">{ex({ kind: 'moon' })}<b className="w-12 text-[#2C241D]">月亮</b>攒着，终局比多少</div>
          <div className="flex items-center gap-2">{ex({ kind: 'bolt', n: 1 })}<b className="w-12 text-[#2C241D]">闪电</b>拿 1 或 2 个闪电</div>
          <div className="flex items-center gap-2">{ex({ kind: 'num', n: 7 })}<b className="w-12 text-[#2C241D]">数字</b>马上在任意盒子再划一个这个数</div>
          <div className="flex items-center gap-2">{ex({ kind: 'wild' })}<b className="w-12 text-[#2C241D]">问号</b>马上任选一格划掉</div>
        </div>
        <p className="mt-2 text-[11px] text-[#8C7E6F]">原作 60 张盒子卡的卡面没有公开资料，这里的卡面按规则提示重新生成。</p>
      </div>
    </div>
  );
}

