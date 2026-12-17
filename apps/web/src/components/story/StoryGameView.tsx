import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { CircleCheck, History, Home, RotateCcw, Share2 } from 'lucide-react';
import { RAIL_CARS, STORY_LIBRARY, type RoomState } from '@partygame/shared';
import { sound } from '../../lib/sound';
import { matchStatLine } from '../../lib/matchStats';
import { generateSettlementPoster } from '../../lib/poster';
import { keepWords } from '../../lib/keepWords';
import { AvatarBadge } from '../AvatarBadge';
import { Sheet } from '../club/Sheet';
import { RoundExtras } from '../room/RoundExtras';
import { Hero, useSceneArt } from './Table';
import { Seats, type Chapter, type Controls, type Page } from './common';
import { storyText, useStoryLog } from './StoryText';
import { Skylift, Gallery, Pilgrim } from './Journeys';
import { Undertow, Express, TrainTable } from './Routes';
import { Starlit, Duet } from './Lives';
import { Beacon, Rewind } from './Crises';
import { Archive } from './Archive';
import { Album } from './Album';
import './story.css';
import './modules.css';

interface Props {
  room: RoomState; coaching: boolean; onAction: (a: unknown) => Promise<void>;
  onRematch: () => void; onLeave: () => void; onEmote?: (emoteId: string) => void;
}
function ChapterTable({ v, c }: { v: Chapter; c: Controls }) {
  switch (v.id) {
    case 'skylift': return <Skylift v={v} c={c} />;
    case 'gallery': return <Gallery v={v} c={c} />;
    case 'pilgrim': return <Pilgrim v={v} c={c} />;
    case 'undertow': return <Undertow v={v} c={c} />;
    case 'express': return <Express v={v} c={c} />;
    case 'starlit': return <Starlit v={v} c={c} />;
    case 'duet': return <Duet v={v} c={c} />;
    case 'beacon': return <Beacon v={v} c={c} />;
    case 'archive': return <Archive v={v} c={c} />;
    case 'rewind': return <Rewind v={v} c={c} />;
  }
}
function detailsFor(v: Chapter, i: number) {
  if (v.id === 'skylift') return v.body.lanes.find((l) => l.riders.includes(i))?.name ?? '码头';
  if (v.id === 'gallery') return i === v.body.keeper ? '修复师' : v.body.pictures.filter((a) => a.owner === i).map((a) => a.title).join('、');
  if (v.id === 'pilgrim') return i === v.body.lead ? '轮值领队' : '同行旅伴';
  if (v.id === 'undertow') {
    if (i === v.body.ray) return '巨鳐';
    return '冷却 · ' + (v.body.trails[i].map((j) => v.body.reefs[j].label).join('、') || '无');
  }
  if (v.id === 'express') {
    const p = v.body.riders[i];
    return p.score + ' 分 · ' + (p.bag ? '送往' + RAIL_CARS[p.bag.to] : '空手') + ' · 已投 ' + p.sent;
  }
  if (v.id === 'starlit') {
    const p = v.body.people[i];
    return (v.body.origins[p.origin] ?? '未启程') + ' · 声望 ' + p.fame + ' · ' + p.skills.join(' / ');
  }
  if (v.id === 'duet') return '梦想 ' + v.body.dreams[i] + ' · 默契 ' + v.body.memories[i];
  if (v.id === 'beacon') return v.body.exposed === i ? '离岸者' : v.body.cleared.includes(i) ? '已查验 · 守塔人' : v.body.captain === i ? '值班长' : '驻站队员';
  if (v.id === 'archive') return '已阅卷号 · ' + v.body.sources[i].join('、');
  return i === v.body.keeper ? '守钟人' : '追时人 · ' + (v.body.wax[i] ? '可封锁' : '已封锁') + ' · ' + (v.body.research[i] ? '可调查' : '已调查');
}
const pageTitles = { journal: '本局记录', people: '同桌与进度', scene: '本局故事' };
function Notebook({ v, page, close }: { v: Chapter; page: Page; close: () => void }) {
  const meta = STORY_LIBRARY[v.id];
  const art = useSceneArt(v, !!v.ending);
  const mark = useStoryLog(v);
  return (
    <Sheet title={pageTitles[page]} onClose={close}>
      <div className="tale-notebook" data-story={v.id}>
        {page === 'scene' && <>
          <img className="tale-artwork" src={art.src} alt={art.scene ? art.alt : meta.alt} onError={art.fail} />
          <h3>{v.ending?.title ?? v.heading}</h3>
          <p>{keepWords(v.ending?.text ?? v.excerpt)}</p>
          {v.id === 'duet' && v.body.letter && <p>{v.body.letter}</p>}
          <small className="tale-mode">{meta.listing.name} · {meta.mode[Number(v.challenge)]}</small>
        </>}
        {page === 'people' && v.players.map((p, i) => (
          <div key={i} className="tale-person">
            <AvatarBadge avatarId={p.avatarId} seat={p.seatIndex} size="sm" />
            <div>
              <b>{p.nickname}{i === v.me ? '（你）' : p.isBot ? '（电脑）' : ''}</b>
              <p>{storyText(v.id, detailsFor(v, i))}</p>
            </div>
            {!v.ending && <small>{v.waiting.includes(i) ? '在思考' : '已就绪'}</small>}
          </div>
        ))}
        {page === 'journal' && <>
          {v.id === 'duet' && v.body.recall < 0 && v.body.history.map((d) =>
            <section key={d.name}><b>{d.name}</b><p>{d.lines.map((a, i) => v.players[i].nickname + '「' + a + '」').join('　')}</p></section>)}
          {v.id === 'starlit' && v.body.people.map((p, j) => p.origin >= 0 &&
            <section key={j}><b>{v.players[j].nickname}的行纪</b><p>{p.story.join('。')}。</p></section>)}
          {v.id === 'pilgrim' && <p>已获物品 · {storyText(v.id, v.body.items.join('、') || '暂无')}</p>}
          {!v.events.length && <p>{keepWords('序幕刚刚拉开，做出选择后会留下记录。')}</p>}
          {v.events.slice().reverse().map((e) => <div className="tale-log" key={e.seq}><b>{e.seq}</b><span>{mark(e.text)}</span></div>)}
        </>}
      </div>
    </Sheet>
  );
}

function Finale({ v, c, room, onLeave, onRematch }: Props & { v: Chapter; c: Controls }) {
  const [poster, setPoster] = useState('');
  const mark = useStoryLog(v);
  const end = v.ending!, result = room.result;
  const seat = v.me !== null ? v.players[v.me].seatIndex : null;
  const mine = result?.participants.find((p) => p.seatIndex === seat);
  return (
    <article className="tale-book tale-end">
      <Hero v={v} c={c} end />
      <Seats v={v} onEmote={c.emote} />
      <div className="tale-stage">
        <div className="tale-resolution">
          <b>{mine ? mine.rank === 1 ? '你赢了' : '本局未胜' : '故事落幕'}</b>
          <span>共 {v.round} 轮 · 房间 {room.code}</span>
        </div>
        <p className="tale-prose">{keepWords(end.text)}</p>
        {v.me !== null && <Album key={v.id} id={v.id} title={end.title} />}
        <details className="tale-details" open={end.reveal.length <= 5}>
          <summary>结局揭秘</summary>
          {end.reveal.map((s, i) => <p key={i}>{mark(s)}</p>)}
        </details>
        {v.id === 'express' && <TrainTable v={v} />}
        <div className="tale-ranking">
          {result?.participants.map((p) => (
            <div key={p.userId} className="tale-person">
              <AvatarBadge avatarId={p.avatarId} seat={p.seatIndex} size="sm" />
              <div><b>{p.nickname}{p.isBot ? '（电脑）' : ''}</b><p>{storyText(v.id, matchStatLine(v.id, p.stats))}</p></div>
              <strong>{p.rank === 1 ? <><CircleCheck size={15} /> 获胜</> : (v.id === 'starlit' || v.id === 'express') && v.players.length > 1 ? '第 ' + p.rank + ' 名' : '未胜'}</strong>
            </div>
          ))}
        </div>
        <RoundExtras />
        <div className="tale-end-actions">
          <button className="tale-link" onClick={() => c.open('journal')}><History size={15} />记录</button>
          {result && <button className="tale-link" onClick={() => setPoster(generateSettlementPoster(room.code, result, end.title))}><Share2 size={15} />战绩图</button>}
          <button className="tale-link" onClick={onLeave}><Home size={15} />离开</button>
          {v.me !== null && <button className="tale-primary" onClick={onRematch}><RotateCcw size={16} />再来一局</button>}
        </div>
      </div>
      {poster && <Sheet title="长按保存战绩图" onClose={() => setPoster('')}><img alt="本局战绩" className="mx-auto w-full max-w-sm" src={poster} /></Sheet>}
    </article>
  );
}
export function StoryGameView(props: Props) {
  const v = props.room.game as Chapter;
  const [draft, setDraft] = useState({ step: -1, key: '', path: [] as string[] });
  const [panel, setPanel] = useState<Page | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const seen = useRef(v.events.at(-1)?.seq ?? 0);
  const seq = v.events.at(-1)?.seq ?? 0;
  const fresh = draft.step === v.step;
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    if (seq <= seen.current) return;
    seen.current = seq;
    if (v.ending) {
      setPanel(null);
      if (props.room.result?.participants.find((p) => p.seatIndex === (v.me === null ? -1 : v.players[v.me].seatIndex))?.rank === 1) sound.playWin();
    } else if (v.id === 'starlit' && v.phase === 'trial' && seq > 1) sound.playDice();
    else sound.playMove();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      root.current?.querySelector('.tale-stage')?.animate([{ opacity: 0.74, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 280 });
    }
  }, [seq, v, props.room.result]);
  useEffect(() => {
    if (!fresh || !draft.key) return;
    const confirm = root.current?.querySelector('.tale-commit[data-selected=true]');
    if (confirm && confirm.getBoundingClientRect().bottom > window.innerHeight) {
      confirm.scrollIntoView({ block: 'nearest' });
    }
  }, [draft, fresh]);
  useEffect(() => {
    if (!fresh && draft.step > 0 && draft.step < v.step && window.scrollY > 0 && !panel) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [v.step, fresh, draft.step, panel]);
  const c: Controls = {
    key: fresh ? draft.key : '', path: fresh ? draft.path : [],
    pick: (key) => {
      const selected = v.choices.find((o) => o.key === key);
      setDraft({ step: v.step, key, path: selected?.path ?? (fresh ? draft.path : []) });
      sound.playStep();
    },
    group: (path) => { setDraft({ step: v.step, path, key: '' }); sound.playStep(); },
    open: setPanel, busy, coaching: props.coaching, emote: props.onEmote,
    commit: () => {
      if (pending.current || !fresh || !v.choices.some((a) => a.key === draft.key)) return;
      pending.current = true;
      setBusy(true);
      void props.onAction({ type: 'decide', step: v.step, key: draft.key })
        .catch(() => { /* The room already surfaces the server message. */ })
        .finally(() => { pending.current = false; setBusy(false); });
    },
  };
  return (
    <section ref={root} className={'tale tale-' + v.id} data-phase={v.phase} data-step={v.step}
      style={{ '--ink': STORY_LIBRARY[v.id].listing.accentColor } as CSSProperties}>
      {v.ending ? <Finale {...props} v={v} c={c} /> : <ChapterTable v={v} c={c} />}
      {panel && <Notebook v={v} page={panel} close={() => setPanel(null)} />}
    </section>
  );
}
