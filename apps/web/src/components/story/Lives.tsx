import { Feather, Flame, Heart, MoonStar, ScrollText, SunMedium, Wallet } from 'lucide-react';
import type { DuetBoard, StarlitBoard } from '@partygame/shared';
import { Table } from './Table';
import { storyText } from './StoryText';
import { Choices, DecisionTitle, Gauge, namedGroup, Secret, type TableProps } from './common';

const icons = [SunMedium, MoonStar, Feather];
export function Starlit({ v, c }: TableProps<StarlitBoard>) {
  const b = v.body, me = v.me === null ? null : b.people[v.me];
  const start = v.phase === 'origin', g = namedGroup(v, c);
  return (
    <Table v={v} c={c} verb={start ? '启程' : '掷骰'}
      tip={start ? '能力从 1 起步，选出身获得加成。' : '选择星火数量后查看单独挑战的成功率。'}
      board={<>
        {b.fate && <Secret title={b.fate.name}>{storyText(v.id, b.fate.text)}</Secret>}
        {start ? <p className="tale-prose">{v.excerpt}</p> : <>
          <div className="tale-star-values">
            {me ? <>
              <b>{b.origins[me.origin]}</b>
              <span><Flame size={15} />{me.fire}/4</span>
              <span>声望 {me.fame}{v.players.length === 1 ? ' / ' + b.goal : ''}</span>
            </> : <b>星盘上的试炼</b>}
            <button className="tale-link" onClick={() => c.open('journal')}><ScrollText size={14} />传记</button>
          </div>
          {me && <div className="tale-skills">
            {b.virtues.map((virtue, j) => <span key={virtue}>{virtue} <b>{me.skills[j]}</b> · {b.marks[j]} {me.marks[j]}</span>)}
          </div>}
          <div className="tale-trials">
            {b.trials.map((t) => {
              const Icon = icons[t.mark];
              return (
                <button key={t.title} className={'tale-trial sigil-' + t.mark} aria-pressed={g.name === t.title}
                  disabled={!v.choices.length} onClick={() => c.group([t.title])}>
                  <span><Icon size={20} />{b.marks[t.mark]}</span>
                  <b>{t.title}</b>
                  <span>{b.virtues[t.skill]} ≥ {t.dc}</span>
                  <strong>+{t.fame} 声望</strong>
                </button>
              );
            })}
          </div>
          {me?.result && <div className="tale-note"><b>上次 · </b>{storyText(v.id, me.result)}。{me.story.at(-1)}。</div>}
        </>}
      </>}
      actions={start ? <Choices id={v.id} c={c} choices={v.choices} /> : <>
        <DecisionTitle>投入星火</DecisionTitle>
        <div className="tale-note">{b.trials.find((t) => t.title === g.name)?.task}</div>
        <Choices id={v.id} c={c} choices={g.choices} compact columns={3} />
      </>}
    />
  );
}
export function Duet({ v, c }: TableProps<DuetBoard>) {
  const b = v.body, wish = v.phase === 'wish', recall = v.phase === 'recall';
  return (
    <Table v={v} c={c} verb={wish ? '封存' : recall ? '作答' : b.last ? '赴约' : '回应'}
      tip={recall ? '想一想，对方那天怎么回答的？' : '点选后预览含义，再确认自己的选择。'}
      board={<>
        {!wish && <div className="tale-row">
          <Gauge label="亲密" now={b.bond} max={12}><Heart size={15} /></Gauge>
          <Gauge label="店资" now={b.funds} max={12} warning={!b.funds}><Wallet size={15} /></Gauge>
        </div>}
        <p className="tale-prose">{v.excerpt}</p>
        {b.wish && <Secret title={b.wish.name}>{storyText(v.id, b.wish.goal)}</Secret>}
        {!wish && <div className="tale-couple">
          {b.dreams.map((x, i) => <span key={i}>{i === v.me ? '你' : (i + 1) + '号'} · 梦想 {x}　默契 {b.memories[i]}</span>)}
        </div>}
        {!!b.letter && <div className="tale-note">
          {b.history.length > 0 && <b>上幕 · {b.history.at(-1)?.lines.map((line, i) => (i === v.me ? '你' : (i + 1) + '号') + '「' + line + '」').join('　')} </b>}{b.letter}
        </div>}
      </>}
      actions={wish ? <Choices id={v.id} c={c} choices={v.choices} /> :
        <div className="tale-dialogue">
          {v.choices.map((o) => (
            <button key={o.key} type="button" data-choice={o.key} aria-pressed={c.key === o.key}
              onClick={() => c.pick(o.key)}>
              <b>{o.label}</b><span>{o.hint.split('」')[0].slice(1)}</span>
            </button>
          ))}
        </div>}
    />
  );
}
