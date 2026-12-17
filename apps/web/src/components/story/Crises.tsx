import { useState } from 'react';
import { Clock3, Fish, Flame, Footprints, HeartPulse, House, MoonStar, Route } from 'lucide-react';
import type { BeaconBoard, RewindBoard } from '@partygame/shared';
import { Sheet } from '../club/Sheet';
import { Table } from './Table';
import { storyText } from './StoryText';
import { Choices, Copy, EventCard, namedGroup, Pips, Segments, Tile, Tiles, type TableProps } from './common';

const stores = [Fish, Flame, House, HeartPulse];
export function Beacon({ v, c }: TableProps<BeaconBoard>) {
  const b = v.body, p = b.vow, shift = v.phase === 'shift', audit = v.phase === 'audit';
  const covert = v.choices.filter((o) => Number(o.key) > 3);
  const plans = b.crisis.plans;
  return (
    <Table v={v} c={c} verb={shift ? '值班' : audit ? '查验' : '投票'}
      tip={shift ? '选一项工作' : audit ? '选择查谁' : '选一个办法'}
      board={<>
        {p && <Tiles>
          <Tile label="身份" lock tone={p.id === 4 ? 'danger' : undefined}>{p.name}</Tile>
          {p.id === 4 ? <Tile label="暗耗" tone="danger">{p.isolated ? '已封锁' : <Pips n={p.leaks} max={3} />}</Tile>
            : <Tile label={'履约 · ' + b.jobs[p.id]}><Pips n={p.progress} max={3} /></Tile>}
        </Tiles>}
        <div className="tale-stock">
          {b.names.map((name, j) => {
            const Icon = stores[j], left = b.stores[j] - b.use[j];
            return (
              <button key={name} className={left < Number(j > 1) ? 'risk' : ''} type="button"
                aria-pressed={c.key === String(j) && shift} disabled={!shift || !v.choices.length}
                onClick={() => c.pick(String(j))} data-choice={shift ? j : undefined}>
                <span><Icon size={15} />{name}</span>
                <b>{b.stores[j]}<small>/{b.caps[j]}</small></b>
                <span className="tale-use"><MoonStar size={12} aria-label="每夜消耗" />−{b.use[j]}</span>
                {shift && <strong>{b.jobs[j]}</strong>}
              </button>
            );
          })}
        </div>
        {shift ? <EventCard name={b.crisis.name}>
          {plans.map(([name, d]) => <p key={name}>
            <span>{name}</span>
            <span className="tale-parts">{d.flatMap((x, j) => x ? [<i key={j}>{storyText(v.id, b.names[j] + (x > 0 ? ' +' : ' −') + Math.abs(x))}</i>] : [])}</span>
          </p>)}
        </EventCard> : !audit && <Copy>{b.crisis.text}</Copy>}
        {b.trail.length > 0 && <div className="tale-traces"><Footprints size={15} />
          仓门脚印　{b.trail.map(([a, d]) => v.players[a].nickname + '和' + v.players[d].nickname).join(' / ')}
        </div>}
      </>}
      actions={shift ? <>
        {!!covert.length && <Choices id={v.id} c={c} choices={covert} compact />}
        {b.report && <div className="tale-note">{storyText(v.id, b.report)}</div>}
      </> : <Choices id={v.id} c={c} choices={v.choices} columns={audit ? 3 : 1} compact={audit} full={!audit} />}
    />
  );
}

export function Rewind({ v, c }: TableProps<RewindBoard>) {
  const [show, setShow] = useState(false);
  const b = v.body, truth = v.phase === 'truth', master = v.me === b.keeper;
  const names = [b.people, b.places, b.causes.map(([x]) => x)];
  const g = namedGroup(v, c);
  const alternatives = [...new Set(g.choices.map((a) => a.path?.[1] ?? ''))];
  const site = alternatives.includes(c.path[1]) ? c.path[1] : alternatives[0];
  const selectable = !truth && !['调查', '共振'].includes(g.name) && v.choices.length > 0;
  const selected = v.choices.find((a) => a.key === c.key);
  const days = ['人物', '地标', '条件'];
  return (
    <Table v={v} c={c} verb={truth ? '还原' : '干预'}
      tip={truth ? '选出三项因果' : g.name === '调查' ? '选一个猜想' : g.name === '共振' ? '选两处地标' : '点一处地标'}
      board={<>
        <div className="tale-loopbar">
          <span><Clock3 size={14} />回拨<Pips n={b.hits} max={2} /></span>
          <div className="tale-days">
            {days.map((name, i) => {
              const m = b.trace.find((t) => t.loop === b.loop && t.day === i);
              return <b className={m?.hit ? 'lit' : !m && b.day === i ? 'now' : ''} key={name}>{name}{m ? m.hit ? '●' : '○' : ''}</b>;
            })}
          </div>
          <button type="button" className="tale-round" aria-label="时间线" onClick={() => setShow(true)}><Route size={16} /></button>
        </div>
        {b.key && <Tiles>{b.key.map((x, j) => <Tile key={j} label={days[j]} lock tone="plum">{names[j][x]}</Tile>)}</Tiles>}
        {!truth && <div className="tale-city">
          <div className="tale-city-clock" aria-hidden><Clock3 size={64} /></div>
          {b.places.map((p, l) => {
            const choice = g.choices.find((a) => a.label === p);
            const mark = selectable ? selected?.label === p : g.name === '共振' && selected?.label.includes(p);
            return (
              <button type="button" key={p} disabled={!selectable} data-choice={selectable ? choice?.key : undefined}
                onClick={() => choice && c.pick(choice.key)} aria-pressed={!!mark}>
                <span><b>{p}</b> · {b.people[b.route.indexOf(l)]}</span>
                <span className="tale-pressures">
                  {[0, 1, 2, 3, 4, 5].map((j) => <i key={j} className={b.pressure[l] > j ? 'active' : ''} />)}
                  <b>{b.pressure[l]}</b>
                </span>
              </button>
            );
          })}
        </div>}
        {truth ? <Copy>每项分别表决，三项全对才能赢。</Copy> : <EventCard name={['今天 · 有人忘名', '今天 · 倒影消失', '今天 · 齿轮反转'][b.day]}>
          {b.day === 2 ? <details className="tale-more">
            <summary>四种条件只有一种是真的</summary>{b.causes.map(([title, text]) => <p key={title}>{storyText(v.id, title + ' · ' + text)}</p>)}
          </details> : <span>{storyText(v.id, ['那个人所在处压力 ≥ 2 就触发', '那座地标压力 ≥ 3 就触发'][b.day])}</span>}
          <div className="tale-parts" role="group" aria-label="尚有可能">{b.possible[b.day].map((j) => <i key={j}>{storyText(v.id, names[b.day][j])}</i>)}</div>
        </EventCard>}
        {show && <Sheet title="记忆时间线" onClose={() => setShow(false)}>
          <div className="tale-notebook">
            <section><b>仍成立的可能</b>{days.map((title, j) => (
              <p key={title}>{title} · {storyText(v.id, b.possible[j].map((k) => names[j][k]).join('、'))}</p>
            ))}</section>
            {b.trace.slice().reverse().map((m) => (
              <section key={m.loop + '-' + m.day}>
                <b>第 {m.loop} 轮 · 第 {m.day + 1} 天　{m.hit ? '触发' : '阻止'}</b>
                <p>{storyText(v.id, m.text + m.inquiries.join('，'))}</p>
                <p>{storyText(v.id, m.pressure.map((x, j) => b.places[j] + ' ' + x).join(' · '))}</p>
              </section>
            ))}
            <section><b>三日条件</b><p>第一天看关键人物所在处是否达到 2，第二天看关键地标是否达到 3，第三天看下列条件。</p>
              {b.causes.map(([title, text]) => <p key={title}>{storyText(v.id, title + ' · ' + text)}</p>)}
            </section>
          </div>
        </Sheet>}
      </>}
      actions={<>
        <Segments labels={g.labels} selected={g.name} change={(name) => c.group([name])} />
        {truth && <Segments labels={alternatives} selected={site} change={(l) => c.group([g.name, l])} />}
        {!(selectable && g.choices.length > 0) && <Choices id={v.id} c={c} choices={truth ? g.choices.filter((a) => a.path?.[1] === site) : g.choices} compact={!truth} columns={g.name === '共振' ? 3 : 2} />}
      </>}
    />
  );
}
