import { useState } from 'react';
import { Clock3, Fish, Flame, Footprints, HeartPulse, House, LockKeyhole, Route } from 'lucide-react';
import type { BeaconBoard, RewindBoard } from '@partygame/shared';
import { Sheet } from '../club/Sheet';
import { Table } from './Table';
import { storyText } from './StoryText';
import { Choices, Copy, DecisionTitle, namedGroup, Secret, Segments, type TableProps } from './common';

const stores = [Fish, Flame, House, HeartPulse];
export function Beacon({ v, c }: TableProps<BeaconBoard>) {
  const b = v.body, p = b.vow, shift = v.phase === 'shift', audit = v.phase === 'audit';
  const covert = v.choices.filter((o) => Number(o.key) > 3);
  const plans = b.crisis.plans;
  return (
    <Table v={v} c={c} verb={shift ? '值班' : audit ? '查验' : '投票'}
      tip={shift ? '点一格物资安排本班。第二班后投票处理危机。' : '平票从值班长起顺位决定危机选项。'}
      board={<>
        {p && <Secret title={p.name} danger={p.id === 4}>
          {p.id === 4 ? (p.isolated ? '暗耗已封锁' : '让灯塔失守 · 暗耗 ' + p.leaks + '/3') :
            b.jobs[p.id] + ' ' + p.progress + '/3 · 守满六夜'}
        </Secret>}
        <DecisionTitle tip={'值班长 ' + (b.captain + 1) + ' 号'}>物资与每夜消耗</DecisionTitle>
        <div className="tale-stock">
          {b.names.map((name, j) => {
            const Icon = stores[j], left = b.stores[j] - b.use[j];
            return (
              <button key={name} className={left < Number(j > 1) ? 'risk' : ''} type="button"
                aria-pressed={c.key === String(j) && shift} disabled={!shift || !v.choices.length}
                onClick={() => c.pick(String(j))} data-choice={shift ? j : undefined}>
                <span><Icon size={15} />{name}</span>
                <b>{b.stores[j]}<small> / {b.caps[j]}</small></b>
                <span>夜耗 {b.use[j]}</span>
                {shift && <strong>{b.jobs[j]}</strong>}
              </button>
            );
          })}
        </div>
        <Copy>{v.excerpt}</Copy>
        {shift && <div className="tale-forecast">{plans.map(([name, d]) => <p key={name}>
          <b>{name}</b>
          <span>{storyText(v.id, d.flatMap((x, j) => x ? [b.names[j] + (x > 0 ? ' +' : ' −') + Math.abs(x)] : []).join(' '))}</span>
        </p>)}</div>}
        {b.trail.length > 0 && <div className="tale-traces"><Footprints size={15} />
          仓门脚印　{b.trail.map(([a, d]) => (a + 1) + '、' + (d + 1) + ' 号').join(' / ')}
          {b.exposed !== null && <b>　离岸者 {b.exposed + 1} 号</b>}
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
      tip={truth ? '先选人物与地标，再选最后的回拨条件。' : !selectable ? '点选具体目标后再确认。' : '先选干预方式，再点地标。每轮三天，场上压力会累积。'}
      board={<>
        <div className="tale-loopbar">
          <span><Clock3 size={15} />回拨 {b.hits}/2</span>
          <div className="tale-days">
            {days.map((name, i) => {
              const m = b.trace.find((t) => t.loop === b.loop && t.day === i);
              return <b className={m?.hit ? 'lit' : !m && b.day === i ? 'now' : ''} key={name}>{name}{m ? m.hit ? '●' : '○' : ''}</b>;
            })}
          </div>
          <button type="button" className="tale-link" onClick={() => setShow(true)}><Route size={15} />时间线</button>
        </div>
        {b.key && <Secret title="守钟人">{storyText(v.id, b.key.map((x, j) => names[j][x]).join(' → ') + ' · ' + b.causes[b.key[2]][1])}</Secret>}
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
        <div className="tale-clock-prose"><Copy>{v.excerpt}</Copy></div>
        <p className="tale-clock-short tale-note">{truth ? '每项分别表决，三项全对才能赢。' : storyText(v.id, [
          '目标人物所在处压力 ≥ 2，忘记名字。',
          '目标地标压力 ≥ 3，倒影消失。',
          '四种条件中只有一种会触发回拨。',
        ][b.day])}</p>
        {!truth && <div className="tale-note">
          <b>尚有可能 · </b>{storyText(v.id, b.possible[b.day].map((j) => names[b.day][j]).join('、'))}
        </div>}
        {!truth && !master && b.day === 2 && <details className="tale-details">
          <summary>查看回拨条件</summary>{b.causes.map(([title, text]) => <p key={title}>{storyText(v.id, title + ' · ' + text)}</p>)}
        </details>}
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
        {selectable && g.choices.length > 0 ? <div className="tale-note">{storyText(v.id, g.name + ' · ' + g.choices[0].hint.replace('钟楼', '所选地点'))}</div>
          : <Choices id={v.id} c={c} choices={truth ? g.choices.filter((a) => a.path?.[1] === site) : g.choices} compact={!truth} />}
      </>}
    />
  );
}
