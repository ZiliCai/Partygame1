import { ArrowRight, BookOpen, Check, History, BookMarked, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { STORY_LIBRARY, type StoryView } from '@partygame/shared';
import { coverOf } from '../GameCoverArt';
import type { LogMarker } from '../LogText';
import { actionName, Waiting, type Controls } from './common';
import { storyText, useStoryLog } from './StoryText';

export function Hero({ v, c, end }: { v: StoryView; c: Controls; end?: boolean }) {
  const art = coverOf(v.id);
  const entry = STORY_LIBRARY[v.id];
  return (
    <header className={'tale-hero' + (end ? ' finale' : '')}>
      <img src={art.src} alt={art.alt} draggable={false} />
      <div className="tale-vignette" />
      <button className="tale-read-hero" aria-label="本局故事" onClick={() => c.open('scene')} />
      <div className="tale-tools">
        <button aria-label="同桌与进度" onClick={() => c.open('people')}>
          <Users size={17} />
          {v.me !== null && <span className="tale-seat-badge" aria-hidden="true">{v.me + 1}</span>}
        </button>
        <button aria-label="本局记录" onClick={() => c.open('journal')}><History size={18} /></button>
        <button aria-label="详细规则" onClick={() => c.open('guide')}><BookOpen size={17} /></button>
      </div>
      <div className="tale-caption">
        <small><BookMarked size={12} />{end ? '终章' : entry.mode[Number(v.challenge)].split(' · ')[0]}<i />{v.me === null ? '旁观' : '你是 ' + (v.me + 1) + ' 号'}</small>
        <h2>{end ? v.ending?.title : v.heading}</h2>
      </div>
    </header>
  );
}
function Confirm({ v, c, verb, tip, mark }: { v: StoryView; c: Controls; verb: string; tip?: string; mark: LogMarker }) {
  const picked = v.choices.find((o) => o.key === c.key);
  return (
    <div className="tale-commit" data-selected={!!picked}>
      <div aria-live="polite">
        {picked ? <>
          <b>{actionName(v, picked)}</b>
          <span>{v.id === 'beacon' && v.phase === 'audit' ? mark(picked.hint)
            : v.id === 'duet' && v.phase === 'recall' ? picked.hint : storyText(v.id, picked.hint)}</span>
        </> : <span>{storyText(v.id, tip ?? '点选后可在这里预览，确认前可以改选。')}</span>}
      </div>
      <button type="button" className="tale-primary" disabled={!picked || c.busy}
        data-coach-reason={!picked ? '先点选一项行动，再确认提交。' : undefined} onClick={c.commit}>
        {c.busy ? '提交中' : verb}{!c.busy && <Check size={17} strokeWidth={3} />}
      </button>
    </div>
  );
}
export function Table({ v, c, board, actions, verb = '确定', tip, aside }: {
  v: StoryView; c: Controls; board: ReactNode; actions: ReactNode; verb?: string; tip?: string; aside?: ReactNode;
}) {
  const last = v.events.at(-1);
  const mark = useStoryLog(v);
  const story = ['skylift', 'gallery', 'undertow'].includes(v.id) || (v.id === 'archive' && v.round === 1) || (v.id === 'starlit' && v.phase === 'trial' && v.round % 2 === 1);
  return (
    <>
      <div className="tale-layout">
        <article className="tale-book">
          <Hero v={v} c={c} />
          <div className="tale-stage">
            {story && <p className="tale-intro">{v.excerpt}</p>}
            {board}
          </div>
        </article>
        <div className="tale-side">
        <aside className="tale-playing">
          {v.choices.length > 0 ? <>
            <div className="tale-operations">
              {!c.coaching && <div className="tale-prompt">{storyText(v.id, v.prompt)}</div>}
              {actions}
            </div>
            <Confirm v={v} c={c} tip={tip} verb={verb} mark={mark} />
          </> : <Waiting v={v} c={c} />}
          {aside}
        </aside>
        <section className="tale-desktop-info">
          <div className="tale-decision">
            <b>{STORY_LIBRARY[v.id].listing.name} · {STORY_LIBRARY[v.id].guide.best} 人推荐</b>
            <button className="tale-link" onClick={() => c.open('people')}>同桌 {v.players.length} 人</button>
          </div>
          <div className="tale-desk-seats">
            {v.players.map((p, i) => <span key={i}>
              <b>{i + 1} · {p.nickname}{i === v.me ? '（你）' : ''}</b>
              <small>{v.waiting.includes(i) ? '选择中' : '已就绪'}</small>
            </span>)}
          </div>
          <p>{story ? v.excerpt : storyText(v.id, STORY_LIBRARY[v.id].guide.steps[2])}</p>
          <button className="tale-link" onClick={() => c.open('guide')}><BookOpen size={14} />查阅规则</button>
          <button className="tale-link" onClick={() => c.open('journal')}><History size={14} />本局记录</button>
        </section>
        </div>
      </div>
      {last && <button type="button" className="tale-latest" onClick={() => c.open('journal')}>
        <History size={15} /><span>{mark(last.text)}</span><ArrowRight size={15} />
      </button>}
    </>
  );
}
