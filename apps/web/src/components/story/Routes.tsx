import { useEffect, useRef, useState } from 'react';
import { BatteryCharging, ChevronLeft, ChevronRight, Play, SkipForward, Undo2, Waves } from 'lucide-react';
import {
  RAIL_CARS, RAIL_MOVES, rehearseRail, type ExpressBoard, type Train, type UndertowBoard,
} from '@partygame/shared';
import { sound } from '../../lib/sound';
import { Sheet } from '../club/Sheet';
import { Table } from './Table';
import { storyText } from './StoryText';
import { Choices, DecisionTitle, Gauge, namedGroup, Pawn, Secret, Segments, type TableProps } from './common';

export function Undertow({ v, c }: TableProps<UndertowBoard>) {
  const b = v.body, hunter = b.ray === v.me;
  const g = namedGroup(v, c, b.reefs[b.tide].label);
  const arc = hunter && g.name === '双点回波';
  const cooldown = !hunter && v.me !== null ? b.trails[v.me] : [];
  const active = b.reefs.findIndex((l) => l.label === g.name);
  return (
    <Table v={v} c={c} verb={hunter ? '扫描' : '下潜'} tip={hunter ? '点声呐图选择目标，扫描结果同时揭晓。' : '先点遗址，再选择下潜方式。'}
      board={<>
        <div className="tale-row">
          <Gauge label="求救信号" now={b.signal} max={b.target} />
          <Gauge label="警戒" now={b.alarm} max={b.ceiling} warning />
        </div>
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
            const riders = b.last.flatMap((site, i) => site === l ? [i + 1] : []);
            return (
              <button key={r.label} type="button" className={'tale-reef site-' + l + (l === b.tide ? ' glow' : '')}
                aria-pressed={on} disabled={cold || !v.choices.length}
                data-coach-reason={cold ? '刚到过这处遗址，等冷却结束再来。' : undefined}
                data-choice={hunter ? key : undefined}
                onClick={() => hunter ? c.pick(key) : c.group([r.label])}>
                <b>{r.label} <strong>+{r.yield + Number(l === b.tide)}</strong></b>
                <span>{cold ? '冷却中' : hunter && riders.length ? '上轮 ' + riders.join('·') + '号' : r.gift}</span>
              </button>
            );
          })}
          <div className="tale-deep"><Waves size={19} /><span>{b.reefs[b.tide].label}潮光</span></div>
        </div>
        <div className="tale-sonar-info">
          <span>{hunter ? '你是巨鳐' : '巨鳐 · ' + (b.ray + 1) + '号'}　声能 {b.power}/2</span>
          {b.charge !== null && <span><BatteryCharging size={17} />你的电量 {b.charge}/2</span>}
          {hunter && <button className="tale-link" onClick={() => c.open('people')}>潜艇冷却</button>}
        </div>
      </>}
      actions={hunter ? g.labels.length > 1 ? <Segments labels={g.labels} selected={g.name} change={(name) => c.group([name])} />
        : <div className="tale-note">{storyText(v.id, '再蓄 ' + (2 - b.power) + ' 声能可用双点回波。')}</div>
        : <>
          <DecisionTitle tip={active >= 0 ? storyText(v.id, b.reefs[active].gift) : ''}>前往{g.name}</DecisionTitle>
          <Choices id={v.id} c={c} choices={g.choices} compact />
        </>}
    />
  );
}

function Coaches({ v, train, inspect }: { v: TableProps<ExpressBoard>['v']; train: Train; inspect: (car: number) => void }) {
  return (
    <div className="tale-railroad">
      <svg viewBox="0 0 400 95" preserveAspectRatio="none" aria-hidden>
        <path d="M0 86 25 23l23 30L82 0l58 78 50-52 30 32 49-54 60 69 42-55 29 36v41H0" fill="#5e958e" opacity=".28" />
        <path d="m0 70 62-41 48 29 70-8 60 17 46-33 44 31 70-15v45H0" fill="#326c60" opacity=".28" />
      </svg>
      {RAIL_CARS.map((name, l) => {
        const at = train.riders.flatMap((p, i) => p.car === l ? [i] : []);
        const top = train.stock[l][0];
        const car = v.me !== null && train.riders[v.me].car === l;
        return (
          <button type="button" className={'tale-wagon' + (car ? ' current' : '')} key={l}
            onClick={() => inspect(l)} aria-label={'查看' + name + '的包裹和邮差'}>
            <span className="tale-roof">{at.filter((i) => train.riders[i].roof).map((i) => <Pawn v={v} i={i} key={i} />)}</span>
            <span className="tale-cabin">
              <b>{name}</b>
              <span>{at.filter((i) => !train.riders[i].roof).map((i) => <Pawn v={v} i={i} key={i} />)}</span>
            </span>
            <span className="tale-trackbed"><i /><i /></span>
            <span className="tale-pack">{top ? '→' + RAIL_CARS[top.to] : '无包裹'}<small>{top ? top.value + ' 分' : '—'}</small></span>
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
  return (
    <>
      {!v.ending && <div className="tale-note">
        {frame ? <><b>回放 · 第 {v.round - 1} 站</b>　{v.choices.length ? '点新指令可回到当前站。' : '点击快进可回到当前站。'}</> : <><b>{b.priority + 1}号先行</b>　{storyText(v.id, v.excerpt)}</>}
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
              {i + 1}号 · {v.players[i].nickname} · {p.roof ? '车顶' : '车内'} · {p.bag ? '寄往' + RAIL_CARS[p.bag.to] + ' ' + p.bag.value + ' 分' : '空手'}
            </p>)}
          </section>
          <p>{storyText(v.id, '空手才能截件，和对方同一节、同一层时，截取最小座号对手的包裹。')}</p>
        </div>
      </Sheet>}
      {b.replay.length > 0 && <div className="tale-replay" data-replaying={!!frame}>
        {frame ? <>
          <button className="tale-link" aria-label="上一拍" disabled={slide.frame <= 0} onClick={() => setSlide({ frame: slide.frame - 1, running: false })}><ChevronLeft size={18} /></button>
          <div><b>{frame.label}</b><p>{storyText(v.id, frame.notes.join('，'))}</p></div>
          <button className="tale-link" aria-label="下一拍" disabled={slide.frame === b.replay.length - 1} onClick={() => setSlide({ frame: slide.frame + 1, running: false })}><ChevronRight size={18} /></button>
          <button className="tale-link" aria-label="回到当前站" onClick={() => setSlide({ frame: -1, running: false })}><SkipForward size={16} /></button>
        </> : <>
          <span>车顶移 2 格 · 车内移 1 格</span>
          <button className="tale-link" onClick={() => setSlide({ frame: 0, running: true })}><Play size={14} />回放{v.ending ? '末' : '上'}站</button>
        </>}
      </div>}
      {!v.ending && me && <Secret title={'委托 · ' + RAIL_CARS[b.contract!] + ' +2'}>
        {me.bag ? '持件 → ' + RAIL_CARS[me.bag.to] + ' ' + me.bag.value + ' 分' : '空手，可取件或截件'} · 已得 {me.score} 分
      </Secret>}
    </>
  );
}
export function Express({ v, c }: TableProps<ExpressBoard>) {
  const b = v.body, plan = c.key;
  const rehearsal = v.me !== null && plan.length ? rehearseRail(b, v.me, plan) : null;
  return (
    <Table v={v} c={c} verb="发车" tip={'还差 ' + (b.beats - plan.length) + ' 拍。向左或向右移动，翻窗换层，收发需在车内。'}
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
              <b>{move.label}</b><span>{({ L: '←', R: '→', P: '取 / 送', S: '同层', U: '换层' })[move.key]}</span>
            </button>
          ))}
        </div>
        {rehearsal && <div className="tale-note">个人预演 · {storyText(v.id, rehearsal.notes.join(' → '))} · 最后在
          {RAIL_CARS[rehearsal.rider.car]}{rehearsal.rider.roof ? '顶' : '内'}</div>}
      </>}
    />
  );
}
