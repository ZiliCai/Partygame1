import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, Hourglass, Trophy } from 'lucide-react';
import {
  SIX_HAND,
  SIX_ROW_MAX,
  SIX_TARGET,
  sixSum,
  sixTargetRow,
  type RoomState,
  type SixAction,
  type SixStep,
  type SixView,
} from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { EmoteButton } from '../EmoteBar';
import { sound } from '../../lib/sound';
import { Flame, NumCard } from './SixPieces';
import { SixFeed } from './SixFeed';
import './sixth.css';


interface Props {
  room: RoomState;
  view: SixView;
  mySeatIndex: number | null;
  onAction: (action: SixAction) => Promise<void>;
  onEmote: (emoteId: string) => void;
}

/** Timing (ms), mirrored by the server's bot delays for 谁是牛头王. */
const REVEAL_MS = 900;
const STEP_MS = 480;
const SUMMARY_MS = 2600;

interface Timeline {
  key: string;
  before: number[][];
  plays: { seat: number; card: number }[];
  steps: SixStep[];
  final: boolean;
  roundEnd: NonNullable<SixView['last']>['roundEnd'];
  after: number[][] | null;
}

function timelineOf(v: SixView): Timeline | null {
  if (v.phase === 'pick' && v.pendingBefore)
    return {
      key: `${v.round}-${v.turn}`,
      before: v.pendingBefore,
      plays: [...v.pending.map(({ seat, card }) => ({ seat, card })), ...v.queue],
      steps: v.pending,
      final: false,
      roundEnd: null,
      after: null,
    };
  if (v.last)
    return {
      key: `${v.last.round}-${v.last.turn}`,
      before: v.last.before,
      plays: v.last.plays,
      steps: v.last.steps,
      final: true,
      roundEnd: v.last.roundEnd,
      after: v.last.after,
    };
  return null;
}

function applySteps(before: number[][], steps: SixStep[]) {
  const rows = before.map((r) => [...r]);
  for (const st of steps) {
    if (st.took.length) rows[st.row] = [st.card];
    else rows[st.row].push(st.card);
  }
  return rows;
}

type Stage = 'reveal' | 'place' | 'summary' | 'done';
interface Progress {
  key: string | null;
  idx: number;
  stage: Stage;
}

const calm = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Fly a copy of `from` onto `to` (both stay in place); the copy removes itself. */
function flyNode(from: Element | null, to: Element | null, opts: { shrink?: boolean; ms?: number } = {}) {
  if (!from || !to || calm()) return;
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  if (!a.width || !b.width) return;
  const ghost = from.cloneNode(true) as HTMLElement;
  ghost.classList.add('six-ghost');
  Object.assign(ghost.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
  document.body.appendChild(ghost);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const scale = opts.shrink ? 0.35 : b.width / a.width;
  const ms = opts.ms ?? STEP_MS - 80;
  ghost.animate(
    [
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${dx}px,${dy}px) scale(${scale})`, opacity: opts.shrink ? 0 : 1 },
    ],
    { duration: ms, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'forwards' },
  );
  window.setTimeout(() => ghost.remove(), ms + 40);
}

export function SixthGameView({ room, view, mySeatIndex, onAction, onEmote }: Props) {
  const v = view;
  const me = v.players.find((p) => p.seatIndex === mySeatIndex) ?? null;
  const finished = v.phase === 'finished';
  const name = (seat: number) => v.players.find((p) => p.seatIndex === seat)?.nickname ?? '';
  const tl = useMemo(() => timelineOf(v), [v]);

  /* ---------- turn replay ---------- */
  const [prog, setProg] = useState<Progress>(() => ({ key: tl?.key ?? null, idx: tl?.steps.length ?? 0, stage: 'done' }));
  const [hits, setHits] = useState<Record<number, number>>({});
  const tableRef = useRef<HTMLDivElement>(null);

  // A new turn starts from the reveal; a turn we already saw just continues.
  useLayoutEffect(() => {
    if (!tl) return;
    if (tl.key !== prog.key) setProg({ key: tl.key, idx: 0, stage: 'reveal' });
    else if (prog.stage === 'done' && prog.idx < tl.steps.length) setProg({ ...prog, stage: 'place' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tl?.key, tl?.steps.length]);

  useEffect(() => {
    if (!tl || tl.key !== prog.key) return;
    const fast = calm();
    if (prog.stage === 'reveal') {
      const t = window.setTimeout(() => setProg((p) => ({ ...p, stage: 'place' })), fast ? 150 : REVEAL_MS);
      return () => window.clearTimeout(t);
    }
    if (prog.stage === 'place') {
      if (prog.idx < tl.steps.length) {
        const st = tl.steps[prog.idx];
        const root = tableRef.current;
        const rowsNow = applySteps(tl.before, tl.steps.slice(0, prog.idx));
        if (root) {
          const src = root.querySelector(`[data-reveal="${st.card}"]`);
          const col = st.took.length ? 0 : rowsNow[st.row].length;
          flyNode(src, root.querySelector(`[data-slot="${st.row}-${col}"]`));
          if (st.took.length) {
            const chip = document.querySelector(`[data-six-chip="${st.seat}"]`);
            rowsNow[st.row].forEach((_, i) => flyNode(root.querySelector(`[data-slot="${st.row}-${i}"] .six-card`), chip, { shrink: true, ms: STEP_MS + 120 }));
          }
        }
        if (st.took.length) sound.playCapture();
        else sound.playStep();
        const t = window.setTimeout(() => {
          if (st.took.length) {
            const gained = sixSum(st.took);
            setHits((h) => ({ ...h, [st.seat]: gained }));
            window.setTimeout(() => setHits((h) => {
              const next = { ...h };
              delete next[st.seat];
              return next;
            }), 1600);
          }
          setProg((p) => ({ ...p, idx: p.idx + 1 }));
        }, fast ? 60 : STEP_MS);
        return () => window.clearTimeout(t);
      }
      if (!tl.final) return; // someone is choosing a row to collect
      if (tl.roundEnd) {
        setProg((p) => ({ ...p, stage: 'summary' }));
        return;
      }
      setProg((p) => ({ ...p, stage: 'done' }));
      return;
    }
    if (prog.stage === 'summary') {
      const t = window.setTimeout(() => setProg((p) => ({ ...p, stage: 'done' })), fast ? 900 : SUMMARY_MS);
      return () => window.clearTimeout(t);
    }
  }, [tl, prog]);

  const replaying = !!tl && prog.key === tl.key && prog.stage !== 'done';
  const shownRows = replaying || v.phase === 'pick'
    ? applySteps(tl!.before, tl!.steps.slice(0, Math.min(prog.key === tl!.key ? prog.idx : tl!.steps.length, tl!.steps.length)))
    : v.rows;
  const placed = tl && prog.key === tl.key ? Math.min(prog.idx, tl.steps.length) : (tl?.steps.length ?? 0);
  // Reveal zone: the turn's cards while they are being placed; otherwise who has put a card down.
  const revealItems: { seat: number; card: number | null; state: 'empty' | 'back' | 'face' | 'gone' }[] =
    (replaying && prog.stage !== 'summary') || v.phase === 'pick'
      ? tl!.plays.map((pl, i) => ({ seat: pl.seat, card: pl.card, state: i < placed ? 'gone' : 'face' }))
      : v.phase === 'select'
        ? v.players.map((p) => ({
            seat: p.seatIndex,
            card: p.seatIndex === mySeatIndex ? v.chosen : null,
            state: p.ready ? 'back' : 'empty',
          }))
        : [];
  const summary = prog.stage === 'summary' && tl?.roundEnd ? tl.roundEnd : null;

  /* ---------- my hand ---------- */
  const [sel, setSel] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const hand = v.hand ?? [];
  useEffect(() => {
    if (sel !== null && !hand.includes(sel)) setSel(null);
  }, [hand, sel]);
  const act = async (a: SixAction) => {
    setBusy(true);
    try {
      await onAction(a);
    } finally {
      setBusy(false);
    }
  };
  const canPlay = !!me && v.phase === 'select' && !finished;
  const myPick = v.phase === 'pick' && v.pickSeat === mySeatIndex && prog.stage !== 'reveal' && (prog.key !== tl?.key || prog.idx >= (tl?.steps.length ?? 0));
  const preview = sel !== null && canPlay ? sixTargetRow(v.rows, sel) : null;
  const previewFull = preview !== null && preview >= 0 && v.rows[preview].length >= SIX_ROW_MAX;
  const cheapest = Math.min(...shownRows.map(sixSum));

  /* ---------- players ---------- */
  const best = Math.min(...v.players.map((p) => p.score));
  const notReady = v.phase === 'select' ? v.players.filter((p) => !p.ready) : [];
  const playersEl = (
    <div className="six-players">
      {v.players.map((p) => {
        const status =
          finished ? null : v.phase === 'pick' ? (p.seatIndex === v.pickSeat ? '选列中' : null) : p.ready ? '已出牌' : '思考中';
        const winner = finished && v.winners.includes(p.seatIndex);
        return (
          <div
            key={p.seatIndex}
            className="six-chip"
            data-six-chip={p.seatIndex}
            data-me={p.seatIndex === mySeatIndex || undefined}
            data-ready={(v.phase === 'select' && p.ready) || undefined}
            data-picking={(v.phase === 'pick' && p.seatIndex === v.pickSeat) || undefined}
            data-win={winner || undefined}
          >
            <AvatarBadge seat={p.seatIndex} avatarId={p.avatarId} size="md" className="six-avatar shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="six-chip-name [overflow-wrap:anywhere]">
                {winner && <Trophy className="mr-0.5 inline h-3.5 w-3.5 text-[#B7791F]" />}
                {p.nickname}
              </div>
              <div className="six-chip-sub">
                {status === '已出牌' ? (
                  <Check className="h-3 w-3" />
                ) : status === '思考中' ? (
                  <Hourglass className="h-3 w-3" />
                ) : null}
                {status ?? `本轮 +${p.roundGained}`}
              </div>
            </div>
            <div className="six-chip-score" data-lead={(p.score === best && v.players.length > 1) || undefined}>
              <Flame size={12} />
              {p.score}
            </div>
            {hits[p.seatIndex] !== undefined && (
              <span key={hits[p.seatIndex]} className="six-hit">
                +{hits[p.seatIndex]}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );

  /* ---------- table ---------- */
  const tableEl = (
    <div ref={tableRef} className="six-table" data-picking={myPick || undefined}>
      <div className="six-table-head">
        <span className="six-round">第 {v.round} 轮</span>
        <span className="six-turn">
          第 {Math.min(v.turn, SIX_HAND)} / {SIX_HAND} 手
        </span>
        <span className="ml-auto text-[11px] text-[#8C6F57]">有人到 {v.target} 点时结束</span>
      </div>
      <div className="six-body">
      {revealItems.length > 0 && (
        <div className="six-reveal" data-stage={prog.stage}>
          {revealItems.map((it, i) => (
            <div
              key={it.state === 'face' || it.state === 'gone' ? 'f' + it.card : 's' + it.seat}
              className="six-reveal-item"
              data-state={it.state}
              style={{ animationDelay: prog.stage === 'reveal' ? `${i * 60}ms` : '0ms' }}
            >
              <div data-reveal={it.state === 'face' ? it.card ?? undefined : undefined} className="six-flip">
                {it.state === 'face' || it.state === 'gone' ? <NumCard n={it.card!} /> : it.state === 'back' ? <NumCard n={0} back /> : <span className="six-card six-empty" />}
              </div>
              <span className="six-reveal-name [overflow-wrap:anywhere]" data-me={it.seat === mySeatIndex || undefined}>
                {it.seat === mySeatIndex ? (it.state === 'back' && it.card ? `你 · ${it.card}` : '你') : name(it.seat)}
              </span>
            </div>
          ))}
        </div>
      )}
      <div className="six-rows">
        {shownRows.map((row, r) => {
          const pen = sixSum(row);
          const isPreview = preview === r;
          const clickable = myPick && !busy;
          return (
            <div
              key={r}
              className="six-row"
              data-preview={isPreview || undefined}
              data-full={row.length >= SIX_ROW_MAX || undefined}
              data-cheap={(myPick && pen === cheapest) || undefined}
              role={clickable ? 'button' : undefined}
              tabIndex={clickable ? 0 : undefined}
              aria-label={clickable ? `收走第 ${r + 1} 列，罚 ${pen} 点` : undefined}
              onClick={clickable ? () => void act({ type: 'row', row: r }) : undefined}
              onKeyDown={clickable ? (e) => (e.key === 'Enter' || e.key === ' ') && void act({ type: 'row', row: r }) : undefined}
            >
              {Array.from({ length: SIX_ROW_MAX + 1 }, (_, i) => (
                <div key={i} className="six-slot" data-slot={`${r}-${i}`} data-danger={i === SIX_ROW_MAX || undefined}>
                  {row[i] !== undefined ? (
                    <NumCard n={row[i]} className={i === row.length - 1 ? 'six-end' : ''} />
                  ) : i === SIX_ROW_MAX ? (
                    <Flame size={14} className="six-slot-flame" />
                  ) : null}
                </div>
              ))}
              <div className="six-row-pen" title={`这一列共 ${pen} 点`}>
                <Flame size={11} />
                {pen}
                {clickable && <span className="six-take">收走</span>}
              </div>
            </div>
          );
        })}
      </div>

      </div>

      {summary && (
        <div className="six-summary" role="status">
          <h3>第 {tl!.roundEnd && v.last ? v.last.round : v.round} 轮结束</h3>
          <ol>
            {[...summary]
              .sort((a, b) => a.total - b.total)
              .map((r) => (
                <li key={r.seat}>
                  <span className="[overflow-wrap:anywhere]">{r.seat === mySeatIndex ? '你' : name(r.seat)}</span>
                  <em>+{r.gained}</em>
                  <b>
                    <Flame size={11} />
                    {r.total}
                  </b>
                </li>
              ))}
          </ol>
        </div>
      )}
    </div>
  );

  /* ---------- prompt + hand ---------- */
  let prompt: string;
  if (finished) prompt = '本局结束';
  else if (v.phase === 'pick')
    prompt = myPick
      ? `你的 ${v.queue[0]?.card} 比每列末尾都小：点一列收走，这张牌放到那一列开头`
      : `等 ${name(v.pickSeat!)} 选一列收走…`;
  else if (!me) prompt = notReady.length ? `等 ${notReady.length} 人出牌` : '翻牌中…';
  else if (v.chosen !== null)
    prompt = notReady.length
      ? `已暗出 ${v.chosen}，等 ${notReady.length > 3 ? notReady.length + ' 人' : notReady.map((p) => p.nickname).join('、')}（还能换）`
      : '翻牌中…';
  else if (sel === null) prompt = '挑一张牌暗出，所有人出完后一起翻开';
  else if (preview === -1) prompt = `${sel} 比每列末尾都小：翻开后要选一列收走`;
  else if (previewFull) prompt = `按现在的桌面，${sel} 会成为第 ${preview! + 1} 列的第六张，收走 ${sixSum(v.rows[preview!])} 点`;
  else prompt = `按现在的桌面，${sel} 会接到第 ${preview! + 1} 列`;

  const handEl = me && (
    <div className="six-hand-wrap">
      <p className="six-prompt" data-warn={previewFull || preview === -1 || undefined} data-mine={myPick || (canPlay && v.chosen === null) || undefined}>
        {prompt}
      </p>
      <div className="six-hand">
        {hand.map((c) => (
          <button
            key={c}
            type="button"
            className="six-hand-card"
            disabled={!canPlay || busy}
            aria-pressed={sel === c}
            data-chosen={v.chosen === c || undefined}
            onClick={() => setSel(sel === c ? null : c)}
            onDoubleClick={() => canPlay && void act({ type: 'play', card: c })}
          >
            <NumCard n={c} />
            {v.chosen === c && <span className="six-chosen-tag">已出</span>}
          </button>
        ))}
        {!hand.length && !finished && <span className="text-xs text-[#8C6F57]">这一轮的牌出完了</span>}
      </div>
      <div className="six-actions">
        <button
          type="button"
          className="six-primary"
          disabled={!canPlay || busy || sel === null || sel === v.chosen}
          onClick={() => sel !== null && void act({ type: 'play', card: sel })}
        >
          {v.chosen !== null && sel !== null && sel !== v.chosen ? `改出 ${sel}` : sel !== null && sel !== v.chosen ? `暗出 ${sel}` : v.chosen !== null ? '已出牌' : '出牌'}
        </button>
        <RulesButton />
        <EmoteButton onSend={onEmote} />
      </div>
    </div>
  );

  /* ---------- final ---------- */
  const finalEl = finished && (
    <section className="six-final">
      <h3>
        <Trophy className="h-4 w-4" /> 最终罚点（少者胜）
      </h3>
      <table>
        <thead>
          <tr>
            <th>玩家</th>
            {v.players[0]?.history.map((_, i) => <th key={i}>第{i + 1}轮</th>)}
            <th>合计</th>
          </tr>
        </thead>
        <tbody>
          {[...v.players]
            .sort((a, b) => a.score - b.score)
            .map((p) => (
              <tr key={p.seatIndex} data-win={v.winners.includes(p.seatIndex) || undefined}>
                <td className="[overflow-wrap:anywhere]">{p.nickname}</td>
                {p.history.map((h, i) => (
                  <td key={i}>{h}</td>
                ))}
                <td>
                  <b>{p.score}</b>
                </td>
              </tr>
            ))}
        </tbody>
      </table>
      <p className="mt-1 text-[11px] text-[#8C6F57]">
        收牌次数：{v.players.map((p) => `${p.nickname} ${p.stats.takes}`).join(' · ')}
      </p>
    </section>
  );

  return (
    <div className="six-game">
      {playersEl}
      {tableEl}
      {finalEl}
      {handEl}
      {!me && (
        <div className="six-actions justify-center">
          <span className="text-xs text-[#8C6F57]">你在旁观 · 房间 {room.code}</span>
          <RulesButton />
        </div>
      )}
      <SixFeed view={v} me={mySeatIndex} hideTurn={replaying ? prog.key : null} />
    </div>
  );
}

function RulesButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="six-icon-btn" aria-label="规则">
        <BookOpen className="h-4 w-4" />
      </button>
      {open && (
        <div className="six-rules-backdrop" onClick={() => setOpen(false)}>
          <div className="six-rules" role="dialog" aria-label="谁是牛头王规则" onClick={(e) => e.stopPropagation()}>
            <h3>谁是牛头王 · 规则</h3>
            <ul>
              <li>104 张牌，数字 1–104。每轮每人 10 张，桌上翻开 4 张各起一列。</li>
              <li>每手所有人同时暗出一张，出齐后一起翻开，从小到大依次放下。</li>
              <li>每张牌接到「末尾比它小、且最接近它」的那一列后面。</li>
              <li>如果它是那一列的第 6 张，就收走前 5 张，自己这张起新的一列。</li>
              <li>如果它比 4 列末尾都小，出牌人任选一列收走，这张起新的一列。</li>
              <li>
                罚点：普通牌 1 点，尾数 5 为 2 点，整十 3 点，两位相同（11、22…）5 点，55 是 7 点。
              </li>
              <li>10 手出完算一轮。有人累计到 {SIX_TARGET} 点时本局结束，罚点最少的人获胜。</li>
            </ul>
            <button type="button" className="six-primary mt-2 w-full" onClick={() => setOpen(false)}>
              知道了
            </button>
          </div>
        </div>
      )}
    </>
  );
}
