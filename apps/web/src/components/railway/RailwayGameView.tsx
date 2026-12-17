import {RoundExtras} from '../room/RoundExtras';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MapPin, Ticket, X } from 'lucide-react';
import {
  RAIL_COLORS,
  RAIL_INKS,
  RAIL_POINTS,
  RAIL_ROUTES,
  RAIL_TICKETS,
  railActions,
  railAvailable,
  type RailAction,
  type RailCard,
  type RailHand,
  type RailwayView,
  type MatchResult,
} from '@partygame/shared';
import { fleet, RailMap } from './RailMap';
import { RailLog } from './RailLog';
import './railway.css';

// Switch to Astra's v2 card art once it lands; until then fall back to the first-round faces.
const V2_CARDS = true;
const cardArt = (c: RailCard | 'back') =>
  V2_CARDS ? '/assets/railway/v2/card-' + c + '.webp' : c === 'back' ? '/assets/railway/ticket.svg' : '/assets/railway/' + c + '.svg';
const allCards: RailCard[] = [...RAIL_COLORS, 'loco'];
type Send = (a: RailAction) => Promise<void>;
type Claim = Extract<RailAction, { type: 'claim' }>;

const calm = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Fly a small card face from one rectangle to another (purely decorative). */
function fly(card: RailCard, from: DOMRect, to: DOMRect, delay = 0) {
  const el = document.createElement('div');
  el.className = 'rw-fly';
  el.style.backgroundImage = 'url(' + cardArt(card) + ')';
  el.style.left = from.left + from.width / 2 - 20 + 'px';
  el.style.top = from.top + from.height / 2 - 30 + 'px';
  document.body.appendChild(el);
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const a = el.animate(
    [
      { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 0.2 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 40}px) scale(1.15) rotate(-8deg)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${dx}px, ${dy}px) scale(.7) rotate(0deg)`, opacity: 0.9 },
    ],
    { duration: 620, delay, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'both' },
  );
  a.onfinish = () => el.remove();
  a.oncancel = () => el.remove();
}

function pulse(el: Element | null | undefined, delay = 0) {
  el?.animate(
    [{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }],
    { duration: 380, delay, easing: 'ease-out' },
  );
}

function payLabel(chosenLength: number, a: Claim) {
  const own = chosenLength - a.locos;
  return (own ? RAIL_INKS[a.color].mark + '×' + own : '') + (own && a.locos ? ' ' : '') + (a.locos ? '机×' + a.locos : '');
}

function TicketDesk({
  view,
  send,
  busy,
  focus,
  focused,
}: {
  view: RailwayView;
  send: Send;
  busy: boolean;
  focus: (id: number) => void;
  focused: number | null;
}) {
  const [kept, setKept] = useState<number[]>([]);
  const min = view.phase === 'setup' ? 2 : 1;
  const active = view.viewer === view.active;
  return (
    <section className="rw-paper rw-ticketdesk">
      <div className="rw-head">
        <h2>
          <Ticket size={18} /> {view.phase === 'setup' ? '选择起程车票' : '挑选新车票'}
        </h2>
        <span>至少留 {min} 张 · 点 <MapPin size={12} className="inline" /> 在地图上看</span>
      </div>
      <div className="rw-offers">
        {view.offer.map((id, i) => {
          const t = RAIL_TICKETS[id];
          return (
            <div key={id} className={kept.includes(id) ? 'picked' : ''} style={{ animationDelay: i * 90 + 'ms' }}>
              <label>
                <input
                  type="checkbox"
                  checked={kept.includes(id)}
                  onChange={(e) => setKept(e.target.checked ? [...kept, id] : kept.filter((x) => x !== id))}
                />
                <b>
                  {t.a} — {t.b}
                </b>
                <strong>{t.points} 分</strong>
              </label>
              <button
                aria-label={'在地图上定位' + t.a + '和' + t.b}
                aria-pressed={focused === id}
                onClick={() => focus(id)}
              >
                <MapPin size={15} />
              </button>
            </div>
          );
        })}
      </div>
      <button
        className="rw-primary"
        disabled={!active || busy || kept.length < min}
        onClick={() => void send({ type: 'keep', ids: kept })}
      >
        {active ? '保留所选车票（' + kept.length + '）' : '已发票，等待轮到你确认'}
      </button>
    </section>
  );
}

function PlayerStrip({ view }: { view: RailwayView }) {
  const refs = useRef<Record<number, HTMLDivElement | null>>({});
  const prev = useRef<Record<number, { hand: number; points: number }>>({});
  useLayoutEffect(() => {
    const quiet = calm();
    for (const p of view.players) {
      const old = prev.current[p.seatIndex];
      const el = refs.current[p.seatIndex];
      if (old && !quiet) {
        if (p.points > old.points) pulse(el?.querySelector('strong'));
        else if (p.handCount > old.hand && p.seatIndex !== view.viewer) pulse(el?.querySelector('.rw-cnt-hand'));
      }
      prev.current[p.seatIndex] = { hand: p.handCount, points: p.points };
    }
  }, [view]);
  return (
    <section className="rw-strip" aria-label="车队记分">
      {view.players.map((p) => (
        <div
          key={p.seatIndex}
          ref={(el) => {
            refs.current[p.seatIndex] = el;
          }}
          className="rw-chip"
          data-active={view.phase !== 'finished' && p.seatIndex === view.active}
          data-me={p.seatIndex === view.viewer}
        >
          <div className="rw-chip-top">
            <img src={fleet(p.seatIndex)} alt={'车队 ' + (p.seatIndex + 1)} data-seat-avatar={p.seatIndex} />
            <strong>{p.final?.total ?? p.points}</strong>
          </div>
          <b className="[overflow-wrap:anywhere]">{p.nickname}</b>
          <small>
            <span>{p.trains}节</span>
            <span className="rw-cnt-hand">{p.handCount}牌</span>
            <span>{p.ticketCount}票</span>
          </small>
        </div>
      ))}
    </section>
  );
}

function Hand({
  hand,
  spend,
  refs,
}: {
  hand: RailHand;
  spend: Partial<Record<RailCard, number>>;
  refs: React.MutableRefObject<Partial<Record<RailCard, HTMLDivElement | null>>>;
}) {
  const total = allCards.reduce((n, c) => n + hand[c], 0);
  return (
    <section className="rw-paper rw-hand" aria-label={'我的手牌，共 ' + total + ' 张'}>
      {allCards.map((c) => (
        <div
          key={c}
          ref={(el) => {
            refs.current[c] = el;
          }}
          className="rw-mini"
          data-card={c}
          data-empty={!hand[c]}
          data-spend={spend[c] ? true : undefined}
          title={RAIL_INKS[c].name + ' ' + hand[c] + ' 张'}
          aria-label={RAIL_INKS[c].name + ' ' + hand[c] + ' 张'}
        >
          <img src={cardArt(c)} alt="" draggable={false} />
          <b>{hand[c]}</b>
          {spend[c] ? <em>−{spend[c]}</em> : null}
        </div>
      ))}
    </section>
  );
}

export function RailwayGameView({
  view,
  onAction,
  onRematch,
  result,
}: {
  view: RailwayView;
  onAction: Send;
  onRematch: () => void;
  result: MatchResult | null;
}) {
  const [route, setRoute] = useState<number | null>(null);
  const [payment, setPayment] = useState(0);
  const [ticket, setTicket] = useState<number | null>(null);
  const [trailSeat, setTrailSeat] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState<Set<number>>(new Set());
  const inFlight = useRef(false);
  const mapArea = useRef<HTMLDivElement>(null);
  const deckRef = useRef<HTMLButtonElement>(null);
  const marketRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const handRefs = useRef<Partial<Record<RailCard, HTMLDivElement | null>>>({});
  const drawSource = useRef<DOMRect | null>(null);
  const prevHand = useRef<RailHand | null>(view.hand);
  const prevMarket = useRef<RailCard[]>(view.market);
  const prevOwners = useRef<(number | null)[]>(view.owners);
  const root = useRef<HTMLElement>(null);

  // Soft "home" view: the pinned hand, the map and the draw row fill one screen, and the page
  // gently snaps there when you scroll near it (proximity snapping, so you can still scroll past).
  const choosing = view.offer.length > 0;
  useEffect(() => {
    const html = document.documentElement;
    if (choosing) {
      html.classList.remove('rw-snap');
      if (view.phase === 'choose') window.scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' });
      return;
    }
    html.classList.add('rw-snap');
    const el = root.current;
    if (!el) return () => html.classList.remove('rw-snap');
    const fit = () => {
      const hand = el.querySelector<HTMLElement>('.rw-hand');
      const map = el.querySelector<HTMLElement>('.rw-map');
      const frame = el.querySelector<HTMLElement>('.rw-map-frame');
      const head = map?.querySelector<HTMLElement>('.rw-head');
      const market = el.querySelector<HTMLElement>('.rw-market');
      const handH = hand?.offsetHeight ?? 0;
      el.style.setProperty('--rw-hand-h', handH + 'px');
      el.style.setProperty('--rw-top', el.getBoundingClientRect().top + window.scrollY + 'px');
      if (!frame || window.innerWidth >= 850) {
        el.style.removeProperty('--rw-frame-h');
        return;
      }
      // 6px sticky offset + 12px gap above the map, a 34px hint line under it, 12px gap, the draw row, 8px slack.
      const rest = 6 + handH + 12 + (head?.offsetHeight ?? 46) + 2 + 34 + 12 + (market?.offsetHeight ?? 0) + 8;
      el.style.setProperty('--rw-frame-h', Math.max(240, window.innerHeight - rest) + 'px');
    };
    fit();
    const ro = new ResizeObserver(fit);
    el.querySelectorAll('.rw-hand, .rw-market').forEach((n) => ro.observe(n));
    window.addEventListener('resize', fit);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', fit);
      html.classList.remove('rw-snap');
    };
  }, [view.phase === 'finished', !!view.hand, choosing]);
  const wasChoosing = useRef(choosing);
  useEffect(() => {
    if (wasChoosing.current && !choosing && view.hand)
      requestAnimationFrame(() => mapArea.current?.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' }));
    wasChoosing.current = choosing;
  }, [choosing]);

  const me = view.players.find((p) => p.seatIndex === view.viewer);
  const active = view.players.find((p) => p.seatIndex === view.active)!;
  const finished = view.phase === 'finished',
    myTurn = view.viewer === view.active && !finished;
  const actions = railActions(view);
  const chosen = route === null ? null : RAIL_ROUTES[route];
  const hand = view.hand;
  const claims = actions
    .filter((a): a is Claim => a.type === 'claim' && a.route === route)
    .sort((a, b) => a.locos - b.locos || (hand ? hand[b.color] - hand[a.color] : 0));
  const pay = claims[payment] ?? claims[0];
  const spend: Partial<Record<RailCard, number>> = {};
  if (pay && chosen) {
    if (chosen.length - pay.locos) spend[pay.color] = chosen.length - pay.locos;
    if (pay.locos) spend.loco = pay.locos;
  }
  const can = (type: RailAction['type']) => !busy && actions.some((a) => a.type === type);
  const trail = new Set(
    view.players
      .filter((p) => (trailSeat === null ? p.final?.bonus : p.seatIndex === trailSeat))
      .flatMap((p) => p.final?.path ?? []),
  );

  // My draws: a card flies from where I tapped (or the deck) into its slot in my hand.
  useLayoutEffect(() => {
    const old = prevHand.current;
    prevHand.current = view.hand;
    if (!old || !view.hand) return;
    const from = drawSource.current ?? deckRef.current?.getBoundingClientRect();
    drawSource.current = null;
    if (calm() || !from) return;
    let n = 0;
    for (const c of allCards) {
      const gained = view.hand[c] - old[c];
      const slot = handRefs.current[c];
      for (let i = 0; i < gained && slot; i++, n++) {
        fly(c, from, slot.getBoundingClientRect(), n * 120);
        pulse(slot, 560 + n * 120);
      }
    }
  }, [view.hand]);

  // Market: when a face-up card is taken the rest slide left and a new one is dealt at the end.
  useLayoutEffect(() => {
    const old = prevMarket.current,
      now = view.market;
    prevMarket.current = now;
    if (calm() || old.join() === now.join()) return;
    const deal = (i: number, delay = 0) =>
      marketRefs.current[i]?.animate(
        [
          { transform: 'translateY(-14px) rotateY(90deg)', opacity: 0 },
          { transform: 'translateY(0) rotateY(0)', opacity: 1 },
        ],
        { duration: 380, delay, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' },
      );
    let taken = -1;
    if (old.length === now.length)
      for (let i = 0; i < old.length && taken < 0; i++) {
        const rest = [...old.slice(0, i), ...old.slice(i + 1)];
        if (rest.every((c, j) => now[j] === c)) taken = i;
      }
    if (taken < 0) {
      now.forEach((_, i) => deal(i, i * 70));
      return;
    }
    for (let j = taken; j < now.length - 1; j++)
      marketRefs.current[j]?.animate(
        [{ transform: 'translateX(calc(100% + 5px))' }, { transform: 'translateX(0)' }],
        { duration: 260, easing: 'ease-out' },
      );
    deal(now.length - 1, 120);
  }, [view.market]);

  // Newly claimed routes: cars drop in one after another.
  useLayoutEffect(() => {
    const old = prevOwners.current;
    prevOwners.current = view.owners;
    const added = view.owners.flatMap((o, i) => (o !== null && old[i] === null ? [i] : []));
    if (!added.length || calm()) return;
    setFresh(new Set(added));
    const timer = window.setTimeout(() => setFresh(new Set()), 1400);
    return () => window.clearTimeout(timer);
  }, [view.owners]);

  function select(id: number) {
    setRoute(id);
    setPayment(0);
    setTicket(null);
  }
  function focus(id: number) {
    setTicket((prev) => (prev === id ? null : id));
    setRoute(null);
    mapArea.current?.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' });
  }
  async function send(a: RailAction, source?: Element | null) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    drawSource.current = source?.getBoundingClientRect() ?? null;
    try {
      await onAction(a);
      if (a.type === 'claim') setRoute(null);
    } catch {
      drawSource.current = null;
      /* RoomPage displays the server error. */
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  const phaseText = finished
    ? '终局结算'
    : view.phase === 'setup'
      ? '开局选票'
      : view.phase === 'choose'
        ? '保留车票'
        : view.phase === 'second'
          ? '再摸一张车厢牌'
          : '摸牌、铺路或取票';
  function routeStatus() {
    if (!chosen) return '';
    const owner = view.players.find((p) => p.seatIndex === view.owners[chosen.id]);
    if (owner) return '已由 ' + owner.nickname + ' 铺通';
    if (me && !railAvailable(view.owners, view.players.length, me.seatIndex, chosen.id))
      return '双线的另一条已被占，人数不足 4 人时只能铺一条';
    if (me && me.trains < chosen.length) return '剩余车厢不足';
    if (!me) return '空闲线路';
    if (!myTurn) return '还没轮到你';
    if (view.phase === 'setup') return '先选好开局车票，再来铺路';
    if (view.phase === 'choose') return '先选好要保留的车票';
    if (view.phase !== 'turn') return '这回合已经摸过牌了';
    return '手牌不够：需要 ' + chosen.length + ' 张' + (chosen.color === 'gray' ? '同色' : RAIL_INKS[chosen.color].name) + '（机车可代替）';
  }
  const ticketObj = ticket === null ? null : RAIL_TICKETS[ticket];
  const mapFooter = chosen ? (
    <div className="rw-claimbar" key={chosen.id}>
      <div className="rw-claimbar-head">
        <b>
          {chosen.a} — {chosen.b}
        </b>
        <span>
          <i data-ink={chosen.color} style={{ background: RAIL_INKS[chosen.color].hex }} />
          {RAIL_INKS[chosen.color].name} {chosen.length} 节 · {RAIL_POINTS[chosen.length]} 分
        </span>
        <button aria-label="取消选择" onClick={() => setRoute(null)}>
          <X size={16} />
        </button>
      </div>
      {pay ? (
        <div className="rw-pay">
          {claims.length > 1 && (
            <div className="rw-pay-options" role="radiogroup" aria-label="支付组合">
              {claims.map((a, i) => (
                <button
                  key={i}
                  role="radio"
                  aria-checked={a === pay}
                  onClick={() => setPayment(i)}
                >
                  {payLabel(chosen.length, a)}
                </button>
              ))}
            </div>
          )}
          <button className="rw-primary" disabled={busy} onClick={() => void send(pay)}>
            铺设 · 付 {payLabel(chosen.length, pay)}
          </button>
        </div>
      ) : (
        <small>{routeStatus()}</small>
      )}
    </div>
  ) : ticketObj ? (
    <footer className="rw-focusbar">
      <span>
        <MapPin size={14} /> 正在看 <strong>{ticketObj.a}</strong> ↔ <strong>{ticketObj.b}</strong> · {ticketObj.points} 分
      </span>
      <button onClick={() => setTicket(null)}>取消定位</button>
    </footer>
  ) : (
    <footer>{myTurn && view.phase === 'turn' ? '点地图上的线路来铺设 · 拖动查看全线' : '拖动查看全线 · 点线路看详情'}</footer>
  );

  return (
    <main className="rw-game" ref={root}>
      <section className="rw-banner" data-mine={myTurn}>
        <img src="/assets/railway/cover.jpg" alt="" />
        <div>
          <p>
            {finished ? '行程结束' : view.phase === 'setup' ? '始发站' : '第 ' + (view.turns + 1) + ' 回合'}
            {view.remainingTurns !== null && !finished && <b> · 末轮剩 {view.remainingTurns} 个回合</b>}
          </p>
          <span aria-live="polite">
            {!finished && (myTurn ? '你的回合' : active.nickname) + ' · '}
            {phaseText}
          </span>
        </div>
      </section>
      <PlayerStrip view={view} />
      {view.offer.length > 0 && (
        <TicketDesk
          key={view.phase + '-' + view.offer.join('-')}
          view={view}
          send={send}
          busy={busy}
          focus={focus}
          focused={ticket}
        />
      )}
      {finished && (
        <section className="rw-paper rw-final">
          <div className="rw-head">
            <h2>终局计分</h2>
            {me && <button onClick={onRematch}>再来一局</button>}
          </div>
          <RoundExtras/>
        <p className="rw-winners">
            {result?.participants
              .filter((p) => p.rank === 1)
              .map((p) => p.nickname)
              .join('、')}{' '}
            获胜
          </p>
          <table>
            <caption>总分并列时，依次比较完成票数和最长线节数。</caption>
            <thead>
              <tr>
                {['玩家', '线路', '车票', '最长奖励', '总分'].map((l) => (
                  <th key={l}>{l}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...view.players]
                .sort(
                  (a, b) =>
                    b.final!.total - a.final!.total ||
                    b.final!.completed - a.final!.completed ||
                    b.final!.longest - a.final!.longest,
                )
                .map((p) => (
                  <tr key={p.seatIndex}>
                    <th>
                      第 {result?.participants.find((r) => r.seatIndex === p.seatIndex)?.rank} 名<br />
                      {p.nickname}
                    </th>
                    <td>{p.points}</td>
                    <td>{p.final!.ticketPoints}</td>
                    <td>{p.final!.bonus}</td>
                    <td>
                      <b>{p.final!.total}</b>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
          {view.players.map((p) => (
            <details key={p.seatIndex}>
              <summary>
                {p.nickname} 的车票 · 完成 {p.final!.completed} 张 · 最长 {p.final!.longest} 节
              </summary>
              {p.tickets?.map(({ id, done }) => (
                <div key={id}>
                  {RAIL_TICKETS[id].a}—{RAIL_TICKETS[id].b}　{done ? '+' : '−'}
                  {RAIL_TICKETS[id].points}
                </div>
              ))}
            </details>
          ))}
          <label>
            地图标出最长线{' '}
            <select
              value={trailSeat ?? ''}
              onChange={(e) => setTrailSeat(e.target.value === '' ? null : Number(e.target.value))}
            >
              <option value="">全部获奖车队</option>
              {view.players.map((p) => (
                <option key={p.seatIndex} value={p.seatIndex}>
                  车队 {p.seatIndex + 1} · {p.final!.longest} 节
                </option>
              ))}
            </select>
          </label>
        </section>
      )}
      {hand && <Hand hand={hand} spend={spend} refs={handRefs} />}
      <div className="rw-layout">
        <div className="rw-column">
          <div ref={mapArea} className="rw-mapwrap">
            <RailMap
              view={view}
              selected={route}
              onSelect={(id) => (route === id ? setRoute(null) : select(id))}
              ticket={ticket}
              trail={trail}
              fresh={fresh}
              footer={mapFooter}
              title={
                finished ? (
                  '城市线路图'
                ) : (
                  <span className="rw-maptitle" data-mine={myTurn}>
                    {myTurn ? '你的回合' : active.nickname}
                    <small>{phaseText}</small>
                  </span>
                )
              }
            />
          </div>
        </div>
        <div className="rw-column">
          {!finished && (
            <section className="rw-paper rw-market" data-live={myTurn && view.phase !== 'choose'}>
              <header className="rw-head">
                <h2>摸车厢牌</h2>
                <span>
                  {myTurn && view.phase === 'second' ? '再摸 1 张（不能拿明牌机车）' : '每回合摸 2 张 · 明牌机车只能拿 1 张'}
                </span>
              </header>
              <div className="rw-cards">
                {view.market.map((c, slot) => (
                  <button
                    key={slot}
                    ref={(el) => {
                      marketRefs.current[slot] = el;
                    }}
                    disabled={busy || !actions.some((a) => a.type === 'face' && a.slot === slot)}
                    onClick={(e) => void send({ type: 'face', slot }, e.currentTarget)}
                    aria-label={'拿第 ' + (slot + 1) + ' 张明牌' + RAIL_INKS[c].name}
                  >
                    <img src={cardArt(c)} alt="" draggable={false} />
                  </button>
                ))}
                <button
                  ref={deckRef}
                  className="rw-deck"
                  disabled={!can('blind')}
                  onClick={(e) => void send({ type: 'blind' }, e.currentTarget)}
                  aria-label={'暗摸车厢牌，余 ' + view.supply + ' 张'}
                >
                  <img src={cardArt('back')} alt="" draggable={false} />
                  <span>暗摸 · {view.supply}</span>
                </button>
              </div>
              <div className="rw-supply">
                <button disabled={!can('tickets')} onClick={() => void send({ type: 'tickets' })}>
                  <Ticket size={16} />
                  抽 3 张车票 <small>余 {view.ticketsLeft}</small>
                </button>
                {can('pass') && <button onClick={() => void send({ type: 'pass' })}>无可用行动，跳过</button>}
              </div>
            </section>
          )}
          {me && (
            <section className="rw-paper">
              <div className="rw-head">
                <h2>我的车票</h2>
                <span>点票在地图上定位</span>
              </div>
              <div className="rw-tickets">
                {me.tickets?.map(({ id, done }) => {
                  const t = RAIL_TICKETS[id];
                  return (
                    <button key={id} aria-pressed={id === ticket} data-done={done} onClick={() => focus(id)}>
                      <span>
                        {t.a} — {t.b}
                      </span>
                      <small>
                        {done ? '✓ 已接通' : '待接通'} · {t.points} 分
                      </small>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
          <RailLog view={view} />
        </div>
      </div>
    </main>
  );
}
