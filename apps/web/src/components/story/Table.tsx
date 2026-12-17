import { ArrowRight, BookMarked, Check, History, Users } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { keepWords } from '../../lib/keepWords';
import type { StoryView } from '@partygame/shared';
import { coverOf } from '../GameCoverArt';
import type { LogMarker } from '../LogText';
import { actionName, Seats, Waiting, type Controls } from './common';
import { storyText, useStoryLog } from './StoryText';

/** The chapter's own picture when the game has one for this scene, else the cover. */
export function useSceneArt(v: StoryView, end?: boolean) {
  const cover = coverOf(v.id);
  const scene = v.art && !end ? '/assets/' + v.id + '/scenes/' + v.art + '.webp' : null;
  // A picture that fails to load falls back to the cover, so a missing file never leaves a hole.
  const [broken, setBroken] = useState<string[]>([]);
  const own = scene && !broken.includes(scene);
  return {
    src: own ? scene : cover.src, alt: own ? v.heading : cover.alt, scene: !!own,
    fail: () => { if (scene) setBroken((b) => [...b, scene]); },
  };
}
export function Hero({ v, c, end }: { v: StoryView; c: Controls; end?: boolean }) {
  const art = useSceneArt(v, end);
  return (
    <header className={'tale-hero' + (end ? ' finale' : '')}>
      <img key={art.src} src={art.src} alt={art.alt} draggable={false} onError={art.fail} className={art.scene ? 'is-scene' : undefined} />
      <div className="tale-vignette" />
      <button className="tale-read-hero" aria-hidden tabIndex={-1} onClick={() => c.open('scene')} />
      <div className="tale-tools">
        <button aria-label="本局故事" onClick={() => c.open('scene')}><BookMarked size={16} /></button>
        <button aria-label="同桌与进度" onClick={() => c.open('people')}><Users size={16} /></button>
        <button aria-label="本局记录" onClick={() => c.open('journal')}><History size={17} /></button>
      </div>
      <div className="tale-caption">
        {(end || v.me === null) && <small>{end ? '终章' : '旁观'}</small>}
        {/* Where you are and what it is called are two pieces, so a narrow banner breaks between them. */}
        <h2>{(end ? v.ending?.title ?? '' : v.heading).split(' · ').map((part) => <span key={part}>{keepWords(part)}</span>)}</h2>
      </div>
    </header>
  );
}
/**
 * Nothing picked: one wide button that says what to do next. Once something is picked, it names the pick and
 * explains it, so a rule is only on screen while it matters. `detail` replaces that explanation.
 */
function Confirm({ v, c, verb, tip, mark, detail }: {
  v: StoryView; c: Controls; verb: string; tip: string; mark: LogMarker; detail?: ReactNode;
}) {
  const picked = v.choices.find((o) => o.key === c.key);
  return (
    <div className="tale-commit" data-selected={!!picked || !!detail}>
      <div aria-live="polite">
        {detail ? <span>{detail}</span> : picked && <>
          <b>{actionName(v, picked)}</b>
          <span>{v.id === 'beacon' && v.phase === 'audit' ? mark(picked.hint)
            : v.id === 'duet' && v.phase === 'recall' ? picked.hint : storyText(v.id, picked.hint)}</span>
        </>}
      </div>
      <button type="button" className="tale-primary" disabled={!picked || c.busy}
        data-coach-reason={!picked ? '先点选一项行动，再确认提交。' : undefined} onClick={c.commit}>
        {c.busy ? '提交中' : picked ? verb : tip}{picked && !c.busy && <Check size={17} strokeWidth={3} />}
      </button>
    </div>
  );
}
/** A list of facts wraps between facts, so a line never starts with the dot that joined them. */
function Latest({ text, mark }: { text: string; mark: LogMarker }) {
  if (text.includes('。') || !text.includes(' · ')) return <span>{mark(text)}</span>;
  return <span className="tale-parts">{text.split(' · ').map((part, i) => <i key={i}>{mark(part)}</i>)}</span>;
}
/** Public roles, shown as a tag under the seat that holds them. */
function seatTags(v: StoryView): Record<number, string> {
  const b = v.body as Partial<{ lead: number; captain: number; exposed: number | null; ray: number; priority: number; keeper: number }>;
  const at = (i: number | null | undefined, name: string) => i === undefined || i === null ? {} : { [i]: name };
  switch (v.id) {
    case 'pilgrim': return at(b.lead, '领队');
    case 'undertow': return at(b.ray, '巨鳐');
    case 'express': return at(b.priority, '先行');
    case 'gallery': return at(b.keeper, '修复师');
    case 'rewind': return at(b.keeper, '守钟人');
    case 'beacon': return { ...at(b.captain, '值班长'), ...at(b.exposed, '离岸者') };
    default: return {};
  }
}
/** `tip` is the next step in a few words; it sits on the button until something is picked. */
export function Table({ v, c, board, actions, verb = '确定', tip, detail }: {
  v: StoryView; c: Controls; board: ReactNode; actions: ReactNode; verb?: string; tip: string; detail?: ReactNode;
}) {
  const last = v.events.at(-1);
  const mark = useStoryLog(v);
  return (
    <div className="tale-layout">
      <article className="tale-book">
        <Hero v={v} c={c} />
        <Seats v={v} onEmote={c.emote} tags={seatTags(v)} />
        <div className="tale-stage">{board}</div>
      </article>
      <div className="tale-side">
        <aside className="tale-playing">
          {v.choices.length > 0 ? <>
            <div className="tale-operations">{actions}</div>
            <Confirm v={v} c={c} tip={tip} verb={verb} mark={mark} detail={detail} />
          </> : <Waiting v={v} />}
        </aside>
        {last && <button type="button" className="tale-latest" onClick={() => c.open('journal')}>
          <History size={15} /><Latest text={last.text} mark={mark} /><ArrowRight size={15} />
        </button>}
      </div>
    </div>
  );
}
