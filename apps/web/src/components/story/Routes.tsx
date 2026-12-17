import { useEffect, useRef, useState } from 'react';
import {
  Bell, ChevronLeft, ChevronRight, Link, Package, Play, Radio, RefreshCw, SkipForward, Sun, TriangleAlert, Undo2, Waves, Zap, type LucideIcon,
} from 'lucide-react';
import {
  RAIL_CARS, RAIL_MOVES, rehearseRail, type ExpressBoard, type Train, type UndertowBoard,
} from '@partygame/shared';
import { sound } from '../../lib/sound';
import { Sheet } from '../club/Sheet';
import { Table } from './Table';
import { storyText } from './StoryText';
import { Choices, EventCard, namedGroup, Pawn, Pips, Segments, Tile, Tiles, type TableProps } from './common';

/** What each ruin gives, as an icon and a number. The full sentence is in the preview once a dive is picked. */
const GIFTS: [LucideIcon, string][] = [[Bell, ''], [TriangleAlert, '−1'], [Zap, '+2'], [Link, '+2'], [RefreshCw, ''], [Zap, '+1']];

export function Undertow({ v, c }: TableProps<UndertowBoard>) {
  const b = v.body, hunter = b.ray === v.me;
  const g = namedGroup(v, c, b.reefs[b.tide].label);
  const arc = hunter && g.name === '双点回波';
  const cooldown = !hunter && v.me !== null ? b.trails[v.me] : [];
  const active = b.reefs.findIndex((l) => l.label === g.name);
  return (
    <Table v={v} c={c} verb={hunter ? '扫描' : '下潜'} tip={hunter ? '选一处扫描' : '选采集或静航'}
      board={<>
        <Tiles>
          <Tile label="信号" icon={<Radio size={12} />} bar={b.signal / b.target}><b>{b.signal}</b>/{b.target}</Tile>
          <Tile label="警戒" icon={<TriangleAlert size={12} />} tone="danger" bar={b.alarm / b.ceiling}><b>{b.alarm}</b>/{b.ceiling}</Tile>
          <Tile label="声能" icon={<Waves size={12} />} tone="blue"><Pips n={b.power} max={2} /></Tile>
          {b.charge !== null && <Tile label="电量" lock tone="amber"><Pips n={b.charge} max={2} /></Tile>}
        </Tiles>
        <div className="tale-ocean">
          <svg className="tale-sonar" viewBox="0 0 320 202" aria-hidden>
            <g fill="none" stroke="#99ffff" strokeWidth=".65">
              {[27, 48, 69, 90, 111, 132, 154].map((r) => <circle cx="160" cy="101" r={r} key={r} />)}
              <path strokeDasharray="4 6" d="M0 101h320M160 0v202M30 0l260 202M30 202 290 0" />
              <path d="M160 101 300 69l-15 58Z" fill="#8fecdb" fillOpacity=".42" stroke="none" className="tale-scanner" />
            </g>
          </svg>
          {b.reefs.map((r, l) => {
            const cold = cooldown.includes(l);
            const key = arc ? (l % 3) + ':arc' : l + ':ping';
            const on = hunter ? key === c.key : active === l;
            const riders = b.last.flatMap((site, i) => site === l ? [i] : []);
            const [Gift, amount] = GIFTS[l];
            return (
              <button key={r.label} type="button" className={'tale-reef site-' + l + (l === b.tide ? ' glow' : '')}
                aria-pressed={on} disabled={cold || !v.choices.length}
                data-coach-reason={cold ? '刚到过这处遗址，等冷却结束再来。' : undefined}
                data-choice={hunter ? key : undefined}
                onClick={() => hunter ? c.pick(key) : c.group([r.label])}>
                <b>{l === b.tide && <Sun size={13} aria-label="潮光" />}{r.label}</b>
                {cold ? <span>冷却中</span> : hunter && riders.length
                  ? <span className="tale-riders">{riders.map((i) => <Pawn v={v} i={i} key={i} />)}</span>
                  : <span><i><Radio size={12} aria-label="信号" />+{r.yield + Number(l === b.tide)}</i><i title={r.gift}><Gift size={12} aria-label={r.gift} />{amount}</i></span>}
              </button>
            );
          })}
        </div>
      </>}
      actions={hunter ? g.labels.length > 1 && <Segments labels={g.labels} selected={g.name} change={(name) => c.group([name])} />
        : <Choices id={v.id} c={c} choices={g.choices} compact />}
    />
  );
}

/** Astra's five cars share one baseline: flat roof 22% down, windows across the middle, wheels on the bottom edge. */
const CAR_ART = ['head', 'dining', 'garden', 'sleeper', 'tail'];

/** One postage label, the same everywhere: where it goes (in that car's colour) over what it pays. */
function Parcel({ to, value, more }: { to: number; value: number; more?: boolean }) {
  return (
    <span className={'tale-tile' + (more ? ' stacked' : '')} data-car={to}>
      <span className="tale-tile-head"><Package size={11} strokeWidth={2.4} aria-hidden />{RAIL_CARS[to]}</span>
      <span className="tale-tile-body"><b>{value}</b>分</span>
    </span>
  );
}

function Coaches({ v, train, inspect }: { v: TableProps<ExpressBoard>['v']; train: Train; inspect: (car: number) => void }) {
  return (
    <div className="tale-railroad">
      {RAIL_CARS.map((name, l) => {
        const at = train.riders.flatMap((p, i) => p.car === l ? [i] : []);
        const top = train.stock[l][0];
        const car = v.me !== null && train.riders[v.me].car === l;
        return (
          <button type="button" className={'tale-wagon' + (car ? ' current' : '')} key={l}
            onClick={() => inspect(l)} aria-label={'查看' + name + '的包裹和邮差'}>
            <span className="tale-car">
              <img src={'/assets/express/train/' + CAR_ART[l] + '.webp'} alt="" draggable={false} />
              <span className="tale-roof">{at.filter((i) => train.riders[i].roof).map((i) => <Pawn v={v} i={i} key={i} />)}</span>
              <span className="tale-cabin">{at.filter((i) => !train.riders[i].roof).map((i) => <Pawn v={v} i={i} key={i} />)}</span>
            </span>
            <span className="tale-plate">
              <b data-car={l}>{name}</b>
              {top ? <Parcel to={top.to} value={top.value} more={train.stock[l].length > 1} /> : <span className="tale-tile empty">无包裹</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function TrainTable({ v, plan = '' }: { v: TableProps<ExpressBoard>['v']; plan?: string }) {
  const b = v.body;
  const [slide, setSlide] = useState({ frame: -1, running: false });
  const [car, setCar] = useState<number | null>(null);
  const last = useRef({ round: v.round, plan });
  useEffect(() => {
    if (v.round !== last.current.round) {
      setCar(null);
      if (b.replay.length && !matchMedia('(prefers-reduced-motion: reduce)').matches) setSlide({ frame: 0, running: true });
      else setSlide({ frame: -1, running: false });
    } else if (last.current.plan !== plan) {
      setSlide({ frame: -1, running: false });
    }
    last.current = { round: v.round, plan };
  }, [v.round, b.replay.length, plan]);
  useEffect(() => {
    if (!slide.running) return;
    const id = window.setTimeout(() => {
      if (slide.frame + 1 >= b.replay.length) setSlide({ frame: -1, running: false });
      else { setSlide({ frame: slide.frame + 1, running: true }); sound.playStep(); }
    }, slide.frame === 0 ? 470 : 950);
    return () => clearTimeout(id);
  }, [slide, b.replay.length]);
  const frame = b.replay[slide.frame];
  const train = frame ?? b;
  const me = v.me === null ? null : train.riders[v.me];
  const [event, effect = ''] = v.excerpt.split(' · ');
  return (
    <>
      {!frame && !v.ending && <EventCard name={event} aside={b.replay.length > 0 && <button type="button" className="tale-round" aria-label="回放上站"
        onClick={() => setSlide({ frame: 0, running: true })}><Play size={15} /></button>}>
        {storyText(v.id, effect)}
      </EventCard>}
      {(frame || (v.ending && b.replay.length > 0)) && <div className="tale-replay" data-replaying={!!frame}>
        {frame ? <>
          <button className="tale-link" aria-label="上一拍" disabled={slide.frame <= 0} onClick={() => setSlide({ frame: slide.frame - 1, running: false })}><ChevronLeft size={18} /></button>
          <div><b>{frame.label}</b><p>{storyText(v.id, frame.notes.join('，'))}</p></div>
          <button className="tale-link" aria-label="下一拍" disabled={slide.frame === b.replay.length - 1} onClick={() => setSlide({ frame: slide.frame + 1, running: false })}><ChevronRight size={18} /></button>
          <button className="tale-link" aria-label="回到当前站" onClick={() => setSlide({ frame: -1, running: false })}><SkipForward size={16} /></button>
        </> : <button className="tale-link" onClick={() => setSlide({ frame: 0, running: true })}><Play size={14} />回放末站</button>}
      </div>}
      <Coaches v={v} train={train} inspect={(l) => { setSlide({ ...slide, running: false }); setCar(l); }} />
      {car !== null && <Sheet title={RAIL_CARS[car] + ' · ' + (frame?.label ?? '当前站')} onClose={() => setCar(null)}>
        <div className="tale-notebook">
          <section><b>待取包裹 · 先取第一件</b>
            {train.stock[car].length ? train.stock[car].map((p, j) =>
              <p key={j}>{j + 1} · 寄往{RAIL_CARS[p.to]} · {p.value} 分{p.to === b.contract ? '，送达可拿委托奖励' : ''}</p>
            ) : <p>已经取完，下站补齐。</p>}
          </section>
          <section><b>本节邮差</b>
            {!train.riders.some((p) => p.car === car) && <p>这里暂时没有人。</p>}
            {train.riders.map((p, i) => p.car === car && <p key={i}>
              {v.players[i].nickname} · {p.roof ? '车顶' : '车内'} · {p.bag ? '寄往' + RAIL_CARS[p.bag.to] + ' ' + p.bag.value + ' 分' : '空手'}
            </p>)}
          </section>
          <p>{storyText(v.id, '空手才能截件：和对手在同一节、同一层时拿走对方的包裹。有几人可截时，截座位最靠前的那位。')}</p>
        </div>
      </Sheet>}
      {!v.ending && me && <Tiles>
        <Tile label="委托" lock><em data-car={b.contract!}>{RAIL_CARS[b.contract!]}</em><b>+2</b></Tile>
        <Tile label="手里" icon={<Package size={12} />}>{me.bag
          ? <><em data-car={me.bag.to}>{RAIL_CARS[me.bag.to]}</em><b>{me.bag.value}</b></> : <span className="tale-none">空手</span>}</Tile>
        <Tile label="已得"><b>{me.score}</b>分</Tile>
      </Tiles>}
    </>
  );
}
export function Express({ v, c }: TableProps<ExpressBoard>) {
  const b = v.body, plan = c.key;
  const rehearsal = v.me !== null && plan.length ? rehearseRail(b, v.me, plan, (j) => v.players[j].nickname) : null;
  return (
    <Table v={v} c={c} verb="发车" tip={plan ? '还差 ' + (b.beats - plan.length) + ' 拍' : '排好 ' + b.beats + ' 拍再发车'}
      detail={rehearsal && <>{storyText(v.id, rehearsal.steps.join(' → '))}，最后在{RAIL_CARS[rehearsal.rider.car]}{rehearsal.rider.roof ? '车顶' : ''}</>}
      board={<TrainTable v={v} plan={plan} />}
      actions={<>
        <div className="tale-program">
          {Array.from({ length: b.beats }, (_, j) => (
            <button key={j} onClick={() => c.pick(plan.slice(0, j))} disabled={j >= plan.length}>
              {j + 1} · {storyText(v.id, RAIL_MOVES.find((x) => x.key === plan[j])?.label ?? '待排')}
            </button>
          ))}
          <button aria-label="撤销一拍" disabled={!plan} onClick={() => c.pick(plan.slice(0, -1))}><Undo2 size={16} /></button>
        </div>
        <div className="tale-commands">
          {RAIL_MOVES.map((move) => (
            <button key={move.key} type="button" disabled={plan.length === b.beats} data-command={move.key}
              data-coach-reason={plan.length === b.beats ? '计划已排满。撤销一拍可以改动。' : undefined}
              onClick={() => c.pick(plan + move.key)}>
              {storyText(v.id, move.label)}
            </button>
          ))}
        </div>
      </>}
    />
  );
}
