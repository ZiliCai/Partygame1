import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import {
  ArrowLeftRight, ChevronRight, Coins, Dices, DoorOpen, Gavel, KeyRound, Landmark, Lock, ReceiptText,
  CloudFog, ScrollText, Ship, Skull, Sparkles, TrainFront, Trophy, Wind, X,
} from 'lucide-react';
import { monoGetMap, type MonoEvent, type MonoMapDef, type MonoView } from '@partygame/shared';
import { Building } from './MonoLot';
import { MONO_SEAT_META } from './MonoPieces';
import { mapPainted, tileArt } from './NanjingTile';

type Tone = 'good' | 'bad' | undefined;

/** Seats an event is about, so the viewer's own rows can be highlighted. */
function eventSeats(e: MonoEvent): number[] {
  switch (e.kind) {
    case 'rent': case 'trade': case 'port_fee': return [e.from, e.to];
    case 'auction': return e.winner === null ? [] : [e.winner];
    case 'game_end': return e.winners;
    case 'note': return [];
    default: return [e.seat];
  }
}

/** Red for losses, green for gains, judged from the viewer's side where money changes hands. */
function eventTone(e: MonoEvent, me: number | null): Tone {
  switch (e.kind) {
    case 'rent': case 'port_fee': return e.from === me ? 'bad' : e.to === me ? 'good' : undefined;
    case 'tax': return e.seat === me ? 'bad' : undefined;
    case 'jail': return e.action === 'enter' ? 'bad' : undefined;
    case 'bankrupt': return 'bad';
    case 'buy': case 'game_end': return 'good';
    case 'build': return e.sold ? 'bad' : 'good';
    case 'auction': return e.winner === null ? undefined : 'good';
    default: return undefined;
  }
}

function TileThumb({ map, tile }: { map: MonoMapDef; tile: number }) {
  return mapPainted(map) ? <img className="mono-feed-thumb" src={tileArt(map.id, map.nodes[tile])} alt="" /> : <Landmark />;
}

function eventIcon(e: MonoEvent, map: MonoMapDef): ReactNode {
  switch (e.kind) {
    case 'roll': return <Dices />;
    case 'buy': return <TileThumb map={map} tile={e.tile} />;
    case 'auction': return <Gavel />;
    case 'rent': return <Coins />;
    case 'card': return <Sparkles />;
    case 'tax': return <ReceiptText />;
    case 'jail': return e.action === 'enter' ? <Lock /> : <KeyRound />;
    case 'build': return <span className="mono-feed-building"><Building kind={e.houses >= 5 && !e.sold ? 'hotel' : 'house'} /></span>;
    case 'mortgage': return <Landmark />;
    case 'trade': return <ArrowLeftRight />;
    case 'bankrupt': return <Skull />;
    case 'game_end': return <Trophy />;
    case 'metro': return <TrainFront />;
    case 'port_fee': return <Ship />;
    case 'note': return e.feature === 'wind' ? <Wind /> : e.feature === 'gate' ? <DoorOpen /> : e.feature === 'fog' ? <CloudFog /> : <Sparkles />;
  }
}

interface Ctx { map: MonoMapDef; nameOf: (seat: number) => string }

/** A player's name as a small tag in their seat colour, so who did what reads at a glance. */
function Who({ seat, ctx }: { seat: number; ctx: Ctx }) {
  return <b className="mono-feed-who" style={{ '--who': MONO_SEAT_META[seat % MONO_SEAT_META.length].color } as CSSProperties}>
    {ctx.nameOf(seat)}
  </b>;
}

/** A place in serif type on a wash of its district colour (neutral for non-property tiles). */
function Place({ name, color }: { name: string; color?: string }) {
  return <span className="mono-feed-place" style={{ '--place': color ?? '#b49a74' } as CSSProperties}>{name}</span>;
}

function placeColor(map: MonoMapDef, name: string): string | undefined {
  const node = map.nodes.find(n => n.name === name);
  if (node?.group) return map.groups[node.group]?.color;
  const region = map.regions.find(r => r.name === name);
  return region?.color;
}

function Tile({ idx, ctx }: { idx: number; ctx: Ctx }) {
  const node = ctx.map.nodes[idx];
  return <Place name={node.name} color={node.group ? ctx.map.groups[node.group]?.color : undefined} />;
}

function Money({ n, ctx }: { n: number; ctx: Ctx }) {
  return <b className="mono-feed-money">{ctx.map.currency}{n}</b>;
}

/** Free text from the engine: names in 「」 become place tags. */
function Rich({ text, map }: { text: string; map: MonoMapDef }) {
  return <>{text.split(/「(.+?)」/).map((part, i) => i % 2 ? <Place key={i} name={part} color={placeColor(map, part)} /> : part)}</>;
}

function eventText(e: MonoEvent, ctx: Ctx): ReactNode {
  const { map } = ctx;
  const P = (seat: number) => <Who seat={seat} ctx={ctx} />;
  const T = (idx: number) => <Tile idx={idx} ctx={ctx} />;
  const M = (n: number) => <Money n={n} ctx={ctx} />;
  switch (e.kind) {
    case 'roll': return <>{P(e.seat)} 掷出 {e.d1}+{e.d2}，来到 {T(e.to)}{e.passedGo && <>，领工薪 {M(map.salary)}</>}</>;
    case 'buy': return <>{P(e.seat)} 买下 {T(e.tile)}，花了 {M(e.price)}</>;
    case 'auction': return e.winner === null ? <>{T(e.tile)} 流拍，留在银行</> : <>{P(e.winner)} 以 {M(e.amount)} 拍下 {T(e.tile)}</>;
    case 'rent': return <>{P(e.from)} 付给 {P(e.to)} 地租 {M(e.amount)}（{T(e.tile)}）</>;
    case 'card': return <>{P(e.seat)} 抽到{e.card.deck === 'chance' ? '机会' : '命运'}卡<b className="mono-feed-card">{e.card.title}</b>：<Rich text={e.card.text} map={map} /></>;
    case 'tax': return <>{P(e.seat)} 缴纳 {M(e.amount)}</>;
    case 'jail': return e.action === 'enter' ? <>{P(e.seat)} 被送往暂留区</>
      : e.action === 'escape' ? <>{P(e.seat)} 离开暂留区</> : <>{P(e.seat)} 没掷出对子，留在暂留区</>;
    case 'build':
      if (e.sold) return <>{P(e.seat)} 拆掉 {T(e.tile)} 的一栋房子</>;
      return e.houses >= 5 ? <>{P(e.seat)} 在 {T(e.tile)} 盖起酒店</> : <>{P(e.seat)} 在 {T(e.tile)} 盖第 {e.houses} 栋小屋</>;
    case 'mortgage': return <>{P(e.seat)} {e.mortgaged ? '抵押' : '赎回'}了 {T(e.tile)}</>;
    case 'trade': return e.accepted ? <>{P(e.from)} 和 {P(e.to)} 成交一笔交易</> : <>{P(e.from)} 向 {P(e.to)} 的交易没谈成</>;
    case 'bankrupt': return <>{P(e.seat)} 破产出局</>;
    case 'game_end': return <>对局结束，{e.winners.map((w, i) => <span key={w}>{i > 0 && '、'}{P(w)}</span>)} 获胜</>;
    case 'metro': return <>{P(e.seat)} 付 {M(e.fare)} 坐地铁：{T(e.from)} → {T(e.to)}</>;
    case 'port_fee': return <>{P(e.from)} 付给 {P(e.to)} 船费 {M(e.amount)}（{T(e.tile)}）</>;
    case 'note': return <Rich text={e.text} map={map} />;
  }
}

function FeedRow({ e, map, nameOf, me }: { e: MonoEvent; map: MonoMapDef; nameOf: (seat: number) => string; me: number | null }) {
  const mine = me !== null && eventSeats(e).includes(me);
  return <li className="mono-feed-row" data-tone={eventTone(e, me)} data-mine={mine || undefined} data-note={e.kind === 'note' || undefined}>
    <span className="mono-feed-icon">{eventIcon(e, map)}</span>
    <span className="mono-feed-text">{eventText(e, { map, nameOf })}</span>
  </li>;
}

/** Compact news card: the latest two events; tapping opens the whole log in a frosted-glass popup. */
export function MonoLogCard({ view, mySeatIndex }: { view: MonoView; mySeatIndex: number | null }) {
  const [open, setOpen] = useState(false);
  const map = monoGetMap(view.mapId);
  const nameOf = (seat: number) =>
    seat === mySeatIndex ? '你' : view.players.find(p => p.seatIndex === seat)?.nickname ?? `玩家${seat + 1}`;
  const latest = view.events.slice(-2).reverse();
  return <>
    <button type="button" className="mono-logcard" onClick={() => setOpen(true)}>
      <span className="mono-logcard-head">
        <ScrollText />城邦见闻
        <span className="mono-logcard-round">第 {view.round} 回合</span>
        <span className="mono-logcard-more">全部<ChevronRight /></span>
      </span>
      {latest.length === 0
        ? <span className="mono-logcard-empty">{view.log.at(-1) ?? '对局即将开始…'}</span>
        : <ol className="mono-feed mono-feed-compact">
          {latest.map(e => <FeedRow key={e.seq} e={e} map={map} nameOf={nameOf} me={mySeatIndex} />)}
        </ol>}
    </button>
    {open && <MonoLogModal view={view} map={map} me={mySeatIndex} nameOf={nameOf} onClose={() => setOpen(false)} />}
  </>;
}

function MonoLogModal({ view, map, me, nameOf, onClose }: {
  view: MonoView; map: MonoMapDef; me: number | null; nameOf: (seat: number) => string; onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => ev.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Newest round first; inside a round, newest event first.
  const rounds = new Map<number, MonoEvent[]>();
  for (const e of view.events) rounds.set(e.round, [...(rounds.get(e.round) ?? []), e]);
  const groups = [...rounds.entries()].sort((a, b) => b[0] - a[0]);

  return <div className="mono-glass-backdrop" onClick={onClose}>
    <div className="mono-glass" role="dialog" aria-label="城邦见闻" onClick={ev => ev.stopPropagation()}>
      <div className="mono-glass-head">
        <ScrollText />
        <h3>城邦见闻</h3>
        <span className="mono-glass-hint">点外面关闭</span>
        <button type="button" onClick={onClose} aria-label="关闭"><X /></button>
      </div>
      {groups.length === 0
        ? <p className="mono-logcard-empty">对局即将开始…</p>
        : <div className="mono-glass-body">
          {groups.map(([round, list]) => <section key={round} className="mono-glass-round">
            <h4>第 {round} 回合</h4>
            <ol className="mono-feed">
              {[...list].reverse().map(e => <FeedRow key={e.seq} e={e} map={map} nameOf={nameOf} me={me} />)}
            </ol>
          </section>)}
        </div>}
    </div>
  </div>;
}
