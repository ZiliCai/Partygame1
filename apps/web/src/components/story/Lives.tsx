import { useState } from 'react';
import { BookHeart, ChevronDown, Feather, Flame, Heart, MoonStar, Star, SunMedium, Wallet } from 'lucide-react';
import type { DuetBoard, StarlitBoard } from '@partygame/shared';
import { keepWords } from '../../lib/keepWords';
import { Table } from './Table';
import { storyText } from './StoryText';
import { Choices, namedGroup, Pawn, Tile, Tiles, type TableProps } from './common';

const icons = [SunMedium, MoonStar, Feather];
const skillTones = ['rust', 'blue', 'pine'] as const;
export function Starlit({ v, c }: TableProps<StarlitBoard>) {
  const b = v.body, me = v.me === null ? null : b.people[v.me];
  const start = v.phase === 'origin', g = namedGroup(v, c);
  // The secret goal is read once while choosing an origin; later its name is enough until you tap it.
  const [goal, setGoal] = useState(false);
  const fate = b.fate && <Tile label="星命" lock tone="plum" onClick={start ? undefined : () => setGoal(!goal)} expanded={start || goal}>
    {b.fate.name}{!start && <ChevronDown size={13} />}
  </Tile>;
  return (
    <Table v={v} c={c} verb={start ? '启程' : '掷骰'} tip={start ? '选一个出身' : '选投入几点星火'}
      board={<>
        {start ? <p className="tale-prose">{keepWords(v.excerpt)}</p> : me && <Tiles>
          <Tile label="星火" icon={<Flame size={12} />} tone="rust"><b>{me.fire}</b>/4</Tile>
          <Tile label="声望" icon={<Star size={12} />} tone="amber"><b>{me.fame}</b>{v.players.length === 1 && '/' + b.goal}</Tile>
          {fate}
        </Tiles>}
        {b.fate && (start ? <div className="tale-goal"><b>{b.fate.name}</b><span>{storyText(v.id, b.fate.text)}</span></div>
          : goal && <div className="tale-goal"><span>{storyText(v.id, b.fate.text)}</span></div>)}
        {!start && <>
          {me && <Tiles>
            {b.virtues.map((virtue, j) => {
              const Icon = icons[j];
              return <Tile key={virtue} label={virtue} tone={skillTones[j]}><b>{me.skills[j]}</b>
                <span className="tale-mark" data-none={!me.marks[j] || undefined}><Icon size={13} aria-label={b.marks[j] + '印'} />{me.marks[j]}</span></Tile>;
            })}
          </Tiles>}
          <div className="tale-trials">
            {b.trials.map((t) => {
              const Icon = icons[t.mark];
              return (
                <button key={t.title} className={'tale-trial sigil-' + t.mark} aria-pressed={g.name === t.title}
                  disabled={!v.choices.length} onClick={() => c.group([t.title])}>
                  <Icon size={22} aria-label={b.marks[t.mark]} />
                  <b>{t.title}</b>
                  <span>{b.virtues[t.skill]} ≥ {t.dc}</span>
                  <strong><Star size={12} aria-label="声望" />+{t.fame}</strong>
                </button>
              );
            })}
          </div>
          {me?.result && <div className="tale-note">{storyText(v.id, me.result)}</div>}
        </>}
      </>}
      actions={<Choices id={v.id} c={c} choices={start ? v.choices : g.choices} compact={!start} columns={start ? 2 : 3}
        brief={(hint) => hint.slice(hint.indexOf('，') + 1).replace('。', '')} />}
    />
  );
}
export function Duet({ v, c }: TableProps<DuetBoard>) {
  const b = v.body, wish = v.phase === 'wish', recall = v.phase === 'recall';
  const [goal, setGoal] = useState(false);
  const before = b.letter ? b.history.at(-1) : undefined;
  return (
    <Table v={v} c={c} verb={wish ? '封存' : recall ? '作答' : b.last ? '赴约' : '回应'}
      tip={wish ? '选一个心愿' : recall ? '对方那天怎么回答的' : '选一句回答'}
      board={<>
        {!wish && <>
          <Tiles>
            <Tile label="亲密" icon={<Heart size={12} />} tone="rust" bar={b.bond / 12}><b>{b.bond}</b>/12</Tile>
            <Tile label="店资" icon={<Wallet size={12} />} tone={b.funds ? 'amber' : 'danger'} bar={b.funds / 12}><b>{b.funds}</b>/12</Tile>
            {b.wish && <Tile label="心愿" lock onClick={() => setGoal(!goal)} expanded={goal}>{b.wish.name}<ChevronDown size={13} /></Tile>}
          </Tiles>
          {goal && b.wish && <div className="tale-goal"><span>{storyText(v.id, b.wish.goal)}</span></div>}
          <div className="tale-couple">
            {b.dreams.map((x, i) => <div key={i}>
              <Pawn v={v} i={i} />
              <span title="梦想"><Star size={13} aria-label="梦想" />{x}</span>
              <span title="默契"><BookHeart size={13} aria-label="默契" />{b.memories[i]}</span>
              {before && <q>{before.lines[i]}</q>}
            </div>)}
          </div>
        </>}
        <p className="tale-prose">{keepWords(v.excerpt)}</p>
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
