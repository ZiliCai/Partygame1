import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Megaphone, RotateCcw, RotateCw, Search, Trophy, X } from 'lucide-react';
import {
  LC_COLORS,
  LC_COLOR_NAMES,
  LC_DECK,
  LC_KIND_NAMES,
  lcCard,
  lcCardName,
  lcHandPoints,
  lcPlayable,
  type LcAction,
  type LcColor,
  type LcEvent,
  type LcView,
  type RoomState,
} from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { EmoteButton } from '../EmoteBar';
import { sound } from '../../lib/sound';
import { LcCardBack, LcCardFace } from './LcCard';
import './lastcard.css';
import { MarkedLog } from '../LogText';
import { RuleText, type RuleTerm } from '../RuleText';

interface Props {
  room: RoomState;
  view: LcView;
  mySeatIndex: number | null;
  onAction: (action: LcAction) => Promise<void>;
  onEmote: (emoteId: string) => void;
}

const KIND_ORDER = { num: 0, skip: 1, reverse: 2, draw2: 3, wild: 4, wild4: 5 } as const;

function sortHand(hand: number[]) {
  return [...hand].sort((a, b) => {
    const x = LC_DECK[a];
    const y = LC_DECK[b];
    const cx = x.color ? LC_COLORS.indexOf(x.color) : 4;
    const cy = y.color ? LC_COLORS.indexOf(y.color) : 4;
    return cx - cy || KIND_ORDER[x.kind] - KIND_ORDER[y.kind] || x.value - y.value || a - b;
  });
}

const calm = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Fly card backs from `from` to `to`, one after another; the copies remove themselves. */
function flyBacks(from: Element | null, to: Element | null, count: number) {
  if (!from || !to || calm()) return;
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  if (!a.width || !b.width) return;
  for (let i = 0; i < Math.min(count, 8); i++) {
    const ghost = document.createElement('span');
    ghost.className = 'lc-back lc-ghost';
    Object.assign(ghost.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
    document.body.appendChild(ghost);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2);
    const dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const anim = ghost.animate(
      [
        { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1 },
        { transform: `translate(${dx}px,${dy}px) scale(0.55) rotate(${dx > 0 ? 14 : -14}deg)`, opacity: 0.2 },
      ],
      { duration: 420, delay: i * 120, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'both' },
    );
    anim.onfinish = () => ghost.remove();
  }
}

/** Slide the pile's new top card in from where it was played. */
function flyIn(card: HTMLElement | null, from: Element | null) {
  if (!card || !from || calm()) return;
  const a = from.getBoundingClientRect();
  const b = card.getBoundingClientRect();
  if (!a.width || !b.width) return;
  const dx = a.left + a.width / 2 - (b.left + b.width / 2);
  const dy = a.top + a.height / 2 - (b.top + b.height / 2);
  card.animate(
    [
      { transform: `translate(${dx}px,${dy}px) rotate(${dx > 0 ? 24 : -24}deg) scale(0.7)` },
      { transform: 'translate(0,0) rotate(0deg) scale(1.08)', offset: 0.8 },
      { transform: 'none' },
    ],
    { duration: 460, easing: 'cubic-bezier(.25,.8,.25,1)' },
  );
}

type Banner = { key: number; text: string; tone: 'skip' | 'reverse' | 'penalty' | 'win' | 'color' };
type Reveal = { key: number; who: string; color: LcColor; cards: number[] };

/** Colours and action cards in the rule sheet (RuleText). */
const LC_HEX = { 红: '#d64535', 黄: '#b7801a', 绿: '#2f9e6e', 蓝: '#3a6fd0' } as const;
const LC_TERMS: readonly RuleTerm[] = [
  ...(Object.keys(LC_HEX) as Array<keyof typeof LC_HEX>).map((c): RuleTerm => ({ match: new RegExp(`${c}(?=[红黄绿蓝]|色|四色)`), bg: LC_HEX[c], fg: '#fff' })),
  { match: /「?(?:变色加四|变色|跳过|反转|加二)」?/, bg: '#2c241d', fg: '#fff', label: (w) => w.replace(/[「」]/g, '') },
  { match: ['万能牌', '功能牌', '数字牌'], bg: '#efe6d3', fg: '#5a4526' },
];
const LcText = ({ text }: { text: string }) => <RuleText text={text} terms={LC_TERMS} />;

export function LastcardGameView({ room, view, mySeatIndex, onAction, onEmote }: Props) {
  const v = view;
  const finished = v.phase === 'finished';
  const me = v.players.find((p) => p.seatIndex === mySeatIndex) ?? null;
  const myTurn = !!me && !finished && v.turn === mySeatIndex;
  const top = v.discard[v.discard.length - 1];
  const hand = useMemo(() => sortHand(v.hand ?? []), [v.hand]);
  const name = (seat: number | null) => (seat === mySeatIndex ? '你' : (v.players.find((p) => p.seatIndex === seat)?.nickname ?? ''));
  /** Sentence subject: a nickname gets a space before the verb, 你 doesn't. */
  const subj = (seat: number | null) => (seat === mySeatIndex ? '你' : name(seat) + ' ');

  const [sel, setSel] = useState<number | null>(null);
  const [picking, setPicking] = useState<number | null>(null);
  const [called, setCalled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [bubbles, setBubbles] = useState<Record<number, { key: number; text: string }>>({});
  const [reveal, setReveal] = useState<Reveal | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const handRef = useRef<HTMLDivElement>(null);
  const deckRef = useRef<HTMLButtonElement>(null);
  const topRef = useRef<HTMLSpanElement>(null);
  const seenSeq = useRef(v.seq);
  const timers = useRef<number[]>([]);

  const playable = (id: number) =>
    myTurn &&
    (v.phase !== 'drawn' || id === v.drawn) &&
    (v.pending === 0 || v.config.stack) &&
    lcPlayable(id, top, v.color, v.pending);
  const canChallenge = myTurn && !!v.challenge && v.pending > 0;
  const anyPlayable = hand.some(playable);
  const canCall = myTurn && v.config.callRule && hand.length === 2 && anyPlayable;

  // Every state change starts a fresh choice; a just-drawn playable card comes pre-selected.
  useEffect(() => {
    setPicking(null);
    setSel(myTurn && v.phase === 'drawn' ? v.drawn : null);
    if (!myTurn || hand.length !== 2) setCalled(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.seq]);

  useEffect(() => {
    if (myTurn) sound.playHeartbeat();
  }, [myTurn]);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const seatEl = (seat: number) =>
    seat === mySeatIndex ? handRef.current : rootRef.current?.querySelector(`[data-lc-seat="${seat}"]`) ?? null;

  const bubble = (seat: number, text: string) => {
    const key = Date.now() + Math.random();
    setBubbles((b) => ({ ...b, [seat]: { key, text } }));
    later(() => setBubbles((b) => (b[seat]?.key === key ? (({ [seat]: _, ...rest }) => rest)(b) : b)), 1600);
  };
  const shout = (text: string, tone: Banner['tone']) => {
    const key = Date.now() + Math.random();
    setBanner({ key, text, tone });
    later(() => setBanner((b) => (b?.key === key ? null : b)), 1300);
  };

  /* ---------- new events → animations, sounds, callouts ---------- */
  useLayoutEffect(() => {
    const fresh = v.events.filter((e) => e.seq > seenSeq.current);
    seenSeq.current = v.seq;
    if (!fresh.length) return;
    let delay = 0;
    for (const e of fresh as LcEvent[]) {
      const at = delay;
      if (e.kind === 'play') {
        if (e === fresh.filter((x) => x.kind === 'play').at(-1)) flyIn(topRef.current, seatEl(e.seat));
        sound.playStep();
        const c = lcCard(e.card);
        if (!c.color) later(() => shout(`变成${LC_COLOR_NAMES[e.color]}色`, 'color'), 380);
        if (e.call) later(() => bubble(e.seat, 'UNO！'), 200);
        if (e.call) sound.playFinalRound();
        delay += 300;
      } else if (e.kind === 'draw') {
        later(() => {
          flyBacks(deckRef.current?.querySelector('.lc-back') ?? null, seatEl(e.seat), e.count);
          sound.playMove();
          if (e.reason === 'forgot') {
            sound.playCapture();
            shout(`${subj(e.seat)}忘了喊 UNO，罚摸 ${e.count} 张`, 'penalty');
          } else if (e.reason === 'penalty') {
            sound.playCapture();
            shout(`${subj(e.seat)}摸 ${e.count} 张`, 'penalty');
          } else bubble(e.seat, '摸一张');
        }, at);
        delay += 200 + Math.min(e.count, 8) * 80;
      } else if (e.kind === 'skip') {
        later(() => {
          shout(e.seat === mySeatIndex ? '你被跳过了' : `跳过 ${name(e.seat)}`, 'skip');
          sound.playTension();
        }, at + 250);
      } else if (e.kind === 'reverse') {
        later(() => {
          shout('出牌顺序反过来了', 'reverse');
          sound.playTension();
        }, at + 250);
      } else if (e.kind === 'challenge') {
        later(() => {
          sound.playCapture();
          const loser = e.guilty ? e.target : e.seat;
          flyBacks(deckRef.current?.querySelector('.lc-back') ?? null, seatEl(loser), e.count);
          shout(
            e.guilty
              ? `质疑成功：${subj(e.target)}有${LC_COLOR_NAMES[e.color]}色牌，罚摸 ${e.count} 张`
              : `质疑失败：${subj(e.target)}没有${LC_COLOR_NAMES[e.color]}色牌，${subj(e.seat)}摸 ${e.count} 张`,
            'penalty',
          );
          // The challenger gets to see the accused's hand, as at a real table.
          if (e.hand && e.seat === mySeatIndex) {
            const key = Date.now();
            setReveal({ key, who: name(e.target), color: e.color, cards: sortHand(e.hand) });
            later(() => setReveal((r) => (r?.key === key ? null : r)), 5000);
          }
        }, at);
        delay += 400;
      } else if (e.kind === 'pass') {
        later(() => bubble(e.seat, '不出'), at);
      } else if (e.kind === 'win') {
        later(() => {
          shout(e.seat === mySeatIndex ? '你出完了手牌！' : `${name(e.seat)} 出完了手牌！`, 'win');
          if (e.seat === mySeatIndex) sound.playWin();
        }, at + 300);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.seq]);

  const act = async (a: LcAction) => {
    if (busy) return;
    setBusy(true);
    try {
      await onAction(a);
    } finally {
      setBusy(false);
    }
  };

  const playCard = (id: number) => {
    if (!lcCard(id).color) {
      setPicking(id);
      return;
    }
    void act({ type: 'play', card: id, call: called && hand.length === 2 });
  };

  const tapCard = (id: number) => {
    if (!playable(id) || busy) return;
    if (sel === id) playCard(id);
    else setSel(id);
  };

  /* ---------- seats ---------- */
  const order = (() => {
    const i = v.players.findIndex((p) => p.seatIndex === mySeatIndex);
    return i < 0 ? v.players : [...v.players.slice(i + 1), ...v.players.slice(0, i)];
  })();
  const nextSeat = (() => {
    const n = v.players.length;
    const i = v.players.findIndex((p) => p.seatIndex === v.turn);
    return v.players[(((i + v.dir) % n) + n) % n]?.seatIndex ?? null;
  })();

  const seatsEl = (
    <div className="lc-seats" data-many={order.length > 6 || undefined}>
      {order.map((p) => {
        const b = bubbles[p.seatIndex];
        return (
          <div
            key={p.seatIndex}
            className="lc-seat"
            data-lc-seat={p.seatIndex}
            data-turn={(!finished && v.turn === p.seatIndex) || undefined}
            data-win={v.winner === p.seatIndex || undefined}
          >
            <AvatarBadge seat={p.seatIndex} avatarId={p.avatarId} size="sm" />
            <div className="lc-seat-info">
              <span className="lc-seat-name">{p.nickname}</span>
              <span className="lc-seat-count">
                <LcCardBack w={11} />
                {p.handCount} 张
                {!finished && nextSeat === p.seatIndex && v.turn !== p.seatIndex && <em className="lc-next">下一个</em>}
              </span>
            </div>
            {p.handCount === 1 && !finished && <span className="lc-one">{p.called ? 'UNO！' : '最后一张'}</span>}
            {b && (
              <span key={b.key} className="lc-bubble">
                {b.text}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );

  /* ---------- table ---------- */
  const pile = v.discard.slice(-3);
  const tilt = (id: number) => ((id * 37) % 23) - 11;
  const deckClickable = myTurn && v.phase === 'play' && !busy;
  const tableEl = (
    <div className="lc-table" data-color={v.color}>
      <div className="lc-center">
        <button
          ref={deckRef}
          type="button"
          className="lc-deck"
          disabled={!deckClickable}
          onClick={() => deckClickable && void act({ type: 'draw' })}
          aria-label={v.pending ? `摸 ${v.pending} 张罚牌` : `摸一张牌，牌堆还剩 ${v.deckCount} 张`}
        >
          <LcCardBack className="lc-deck-under" />
          <LcCardBack />
          <span className="lc-deck-count">剩 {v.deckCount}</span>
        </button>

        <div className="lc-pile" aria-label={`弃牌堆顶：${lcCardName(top)}，当前颜色${LC_COLOR_NAMES[v.color]}`}>
          {pile.map((id, i) => (
            <span
              key={id}
              className="lc-pile-card"
              style={{ transform: `rotate(${i === pile.length - 1 ? tilt(id) / 3 : tilt(id)}deg)` }}
            >
              <span ref={i === pile.length - 1 ? topRef : undefined} className="lc-pile-inner">
                <LcCardFace id={id} className={i === pile.length - 1 ? 'lc-pile-top' : ''} />
              </span>
            </span>
          ))}
          {v.pending > 0 && <span className="lc-pending">+{v.pending}</span>}
        </div>

        <div className="lc-status">
          <span className="lc-color-chip" data-color={v.color}>
            <i />
            {LC_COLOR_NAMES[v.color]}色
          </span>
          <span className="lc-dir" title={v.dir === 1 ? '按座位顺序' : '倒着走'}>
            {v.dir === 1 ? <RotateCw className="h-3.5 w-3.5" /> : <RotateCcw className="h-3.5 w-3.5" />}
            {finished ? '本局结束' : v.turn === mySeatIndex ? '轮到你' : `${name(v.turn)} 出牌`}
          </span>
        </div>

        {banner && (
          <div key={banner.key} className="lc-banner" data-tone={banner.tone} role="status">
            {banner.text}
          </div>
        )}
      </div>
        {reveal && (
          <div key={reveal.key} className="lc-reveal" role="status">
            <p>
              {reveal.who} 的手牌（只有你看得到）
            </p>
            <div>
              {reveal.cards.map((id) => (
                <LcCardFace key={id} id={id} w={30} />
              ))}
            </div>
          </div>
        )}
    </div>
  );

  /* ---------- prompt + hand ---------- */
  const t = lcCard(top);
  const want =
    LC_COLOR_NAMES[v.color] +
    '色' +
    (!t.color ? '' : t.kind === 'num' ? `或数字 ${t.value}` : `或「${LC_KIND_NAMES[t.kind as 'skip' | 'reverse' | 'draw2']}」`);
  // 中文和数字之间留空格：「数字 8 的牌」。
  const wantOf = want + (/\d$/.test(want) ? ' ' : '');
  let prompt: string;
  if (finished) prompt = v.winner === mySeatIndex ? '你出完了手牌，赢了！' : `${name(v.winner)} 出完了手牌，本局结束`;
  else if (!myTurn)
    prompt = v.challenge && v.pending > 0
      ? `${name(v.turn)} 在想：认罚摸 ${v.pending} 张，还是质疑 ${name(v.challenge.offender)}`
      : v.pending > 0
        ? `${name(v.turn)} 要叠一张加牌，或者摸 ${v.pending} 张`
        : `等 ${name(v.turn)} 出牌`;
  else if (canChallenge)
    prompt =
      `${name(v.challenge!.offender)} 出了变色加四：认罚摸 ${v.pending} 张，还是质疑对方其实有${LC_COLOR_NAMES[v.challenge!.color]}色牌？` +
      (anyPlayable ? '（也可以叠一张变色加四传下去）' : '');
  else if (v.pending > 0)
    prompt = anyPlayable
      ? `被加了 ${v.pending} 张：叠一张加牌传给下家，或者认罚摸牌`
      : `被加了 ${v.pending} 张，手里没有能叠的加牌：摸 ${v.pending} 张`;
  else if (v.phase === 'drawn') prompt = `摸到 ${lcCardName(v.drawn!)}，正好能接：出掉，还是留着？`;
  else if (anyPlayable) prompt = `轮到你了：接一张${wantOf}的牌，点一下选中，再点一下打出`;
  else prompt = `轮到你了：没有能接${wantOf}的牌，摸一张`;

  const selPlayable = sel !== null && playable(sel);
  let primary: { label: string; run: () => void; disabled?: boolean };
  if (selPlayable) primary = { label: `出 ${lcCardName(sel!)}`, run: () => playCard(sel!) };
  else if (myTurn && v.phase === 'drawn') primary = { label: '先选刚摸到的牌', run: () => {}, disabled: true };
  else if (myTurn) primary = { label: v.pending ? `摸 ${v.pending} 张` : '摸一张', run: () => void act({ type: 'draw' }) };
  else primary = { label: finished ? '本局结束' : `等 ${name(v.turn)}`, run: () => {}, disabled: true };

  const dockEl = me ? (
    <div className="lc-dock">
      <p className="lc-prompt" data-mine={myTurn || undefined} data-warn={(myTurn && v.pending > 0) || undefined}>
        {prompt}
      </p>
      <div className="lc-hand" ref={handRef} data-count={hand.length}>
        {hand.map((id) => {
          const ok = playable(id);
          return (
            <button
              key={id}
              type="button"
              className="lc-hand-card"
              data-playable={ok || undefined}
              data-dim={(myTurn && !ok) || undefined}
              data-drawn={(v.phase === 'drawn' && v.drawn === id && myTurn) || undefined}
              aria-pressed={sel === id}
              aria-label={lcCardName(id) + (ok ? '，可以出' : '')}
              onClick={() => tapCard(id)}
            >
              <LcCardFace id={id} />
              {v.phase === 'drawn' && v.drawn === id && myTurn && <span className="lc-new">刚摸到</span>}
            </button>
          );
        })}
        {!hand.length && <span className="lc-empty">手牌出完了</span>}
      </div>
      <div className="lc-actions">
        <button type="button" className="lc-primary" disabled={busy || primary.disabled} onClick={primary.run}>
          {primary.label}
        </button>
        {canChallenge && (
          <button type="button" className="lc-secondary lc-challenge" disabled={busy} onClick={() => void act({ type: 'challenge' })}>
            <Search className="h-4 w-4" />
            质疑
          </button>
        )}
        {myTurn && v.phase === 'drawn' && (
          <button type="button" className="lc-secondary" disabled={busy} onClick={() => void act({ type: 'pass' })}>
            留着不出
          </button>
        )}
        {canCall && (
          <button
            type="button"
            className="lc-call"
            aria-pressed={called}
            onClick={() => {
              setCalled((c) => !c);
              if (!called) sound.playFinalRound();
            }}
          >
            <Megaphone className="h-4 w-4" />
            {called ? '已喊 UNO' : '喊 UNO！'}
          </button>
        )}
        <RulesButton stack={v.config.stack} callRule={v.config.callRule} />
        <EmoteButton onSend={onEmote} />
      </div>
    </div>
  ) : (
    <div className="lc-dock lc-dock-watch">
      <span>你在旁观 · 房间 {room.code}</span>
      <RulesButton stack={v.config.stack} callRule={v.config.callRule} />
    </div>
  );

  /* ---------- colour picker for wilds ---------- */
  const pickerEl = picking !== null && (
    <div className="lc-picker-backdrop" onClick={() => setPicking(null)}>
      <div className="lc-picker" role="dialog" aria-label="选一种颜色" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3>出 {lcCardName(picking)}：接下来要什么颜色？</h3>
          <button type="button" className="lc-icon-btn" onClick={() => setPicking(null)} aria-label="取消">
            <X className="h-4 w-4" />
          </button>
        </div>
        {lcCard(picking).kind === 'wild4' && v.pending === 0 && hand.some((id) => LC_DECK[id].color === v.color) && (
          <p className="lc-picker-warn">
            你手里还有{LC_COLOR_NAMES[v.color]}色牌，按规则不该出变色加四。硬出也行，但下家一质疑，就改成你自己摸 4 张。
          </p>
        )}
        <div className="lc-picker-grid">
          {LC_COLORS.map((c: LcColor) => {
            const n = hand.filter((id) => id !== picking && LC_DECK[id].color === c).length;
            return (
              <button
                key={c}
                type="button"
                data-color={c}
                disabled={busy}
                onClick={() => void act({ type: 'play', card: picking, color: c, call: called && hand.length === 2 })}
              >
                <b>{LC_COLOR_NAMES[c]}</b>
                <small>你有 {n} 张</small>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  /* ---------- final ---------- */
  const finalEl = finished && (
    <section className="lc-final">
      <h3>
        <Trophy className="h-4 w-4" /> 本局结果
      </h3>
      <ol>
        {[...v.players]
          .sort((a, b) =>
            a.seatIndex === v.winner ? -1 : b.seatIndex === v.winner ? 1 : lcHandPoints(a.hand ?? []) - lcHandPoints(b.hand ?? []),
          )
          .map((p) => (
            <li key={p.seatIndex} data-win={p.seatIndex === v.winner || undefined}>
              <div className="lc-final-head">
                <span className="[overflow-wrap:anywhere]">{p.seatIndex === mySeatIndex ? `${p.nickname}（你）` : p.nickname}</span>
                <b>{p.seatIndex === v.winner ? '出完了' : `剩 ${lcHandPoints(p.hand ?? [])} 分`}</b>
              </div>
              {!!p.hand?.length && (
                <div className="lc-final-cards">
                  {sortHand(p.hand).map((id) => (
                    <LcCardFace key={id} id={id} w={30} />
                  ))}
                </div>
              )}
            </li>
          ))}
      </ol>
      <p className="lc-final-note">剩牌计分：数字按面值，功能牌 20 分，万能牌 50 分。</p>
    </section>
  );

  return (
    <div className="lc-game" ref={rootRef}>
      {seatsEl}
      {tableEl}
      {finalEl}
      <details className="lc-log">
        <summary>最近动作</summary>
        <ol>
          {[...v.log].reverse().slice(0, 14).map((line, i) => (
            <li key={v.log.length - i}><MarkedLog text={line} names={v.players.map((p) => ({ name: p.nickname }))} /></li>
          ))}
        </ol>
      </details>
      {dockEl}
      {pickerEl}
    </div>
  );
}

function RulesButton({ stack, callRule }: { stack: boolean; callRule: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="lc-icon-btn" aria-label="规则">
        <BookOpen className="h-4 w-4" />
      </button>
      {open && (
        <div className="lc-picker-backdrop" onClick={() => setOpen(false)}>
          <div className="lc-picker lc-rules" role="dialog" aria-label="UNO 规则" onClick={(e) => e.stopPropagation()}>
            <h3>UNO · 规则</h3>
            <ul>
              <li><LcText text="108 张牌：红黄绿蓝四色，每色 0–9 数字牌和「跳过」「反转」「加二」；另有 4 张变色、4 张变色加四。每人 7 张。" /></li>
              <li><LcText text="轮到你时，接一张和牌堆顶颜色相同、或数字/符号相同的牌；万能牌随时能出，并指定下一种颜色。" /></li>
              <li><LcText text="接不上就摸一张。摸到能接的可以马上出，也可以留着。" /></li>
              <li><LcText text="跳过：下家这回合不能出。反转：出牌顺序倒过来（两人局等于跳过）。加二 / 变色加四：下家摸 2 / 4 张并跳过。" /></li>
              <li><LcText text="变色加四只能在手里没有当前颜色的牌时出（数字或符号相同的别色牌不算）。可以虚张声势硬出，但下家可以质疑：对方确实有这个颜色，就改由对方摸 4 张，质疑的人照常出牌；对方没有，质疑的人摸 6 张并跳过。质疑的人能看到对方的手牌。" /></li>
              <li>
                {stack
                  ? '本房开了「叠加」：被加牌时可以叠一张加二（只能叠在加二上）或变色加四传给下家，张数累加，接不住的人全摸。'
                  : '本房没开「叠加」：被加牌的人直接摸牌，不能再叠。'}
              </li>
              <li>
                {callRule
                  ? '出倒数第二张时要先点「喊 UNO！」，忘了喊会罚摸 2 张。'
                  : '本房不用喊 UNO，剩一张也不罚。'}
              </li>
              <li><LcText text="先出完手牌的人获胜；其余人按剩牌分数排名（数字按面值，功能牌 20，万能牌 50，越少越好）。" /></li>
            </ul>
            <button type="button" className="lc-primary mt-2 w-full" onClick={() => setOpen(false)}>
              知道了
            </button>
          </div>
        </div>
      )}
    </>
  );
}
