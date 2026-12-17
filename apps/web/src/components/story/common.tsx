import { Check, Hourglass, LockKeyhole, Users } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { getAvatarById } from '@partygame/shared';
import type {
  ArchiveBoard, BeaconBoard, DuetBoard, ExpressBoard, GalleryBoard, PilgrimBoard, RewindBoard, SkyliftBoard,
  StarlitBoard, StoryChoice, StoryId, StoryView, UndertowBoard,
} from '@partygame/shared';
import { keepWords } from '../../lib/keepWords';
import { AvatarBadge } from '../AvatarBadge';
import { EmoteButton } from '../EmoteBar';
import { storyText } from './StoryText';

export type Boards = {
  skylift: SkyliftBoard; gallery: GalleryBoard; pilgrim: PilgrimBoard; undertow: UndertowBoard; express: ExpressBoard;
  starlit: StarlitBoard; duet: DuetBoard; beacon: BeaconBoard; archive: ArchiveBoard; rewind: RewindBoard;
};
export type Chapter = { [K in StoryId]: StoryView<Boards[K]> & { id: K } }[StoryId];
export type Page = 'journal' | 'people' | 'scene';
export interface Controls {
  key: string;
  path: string[];
  pick: (key: string) => void;
  group: (path: string[]) => void;
  open: (page: Page) => void;
  commit: () => void;
  busy: boolean;
  coaching: boolean;
  /** Sends a quick phrase to the room; absent where the room cannot take one. */
  emote?: (emoteId: string) => void;
}
export type TableProps<B> = { v: StoryView<B>; c: Controls };

/**
 * The one module every game builds its table from: a tinted head that names the fact, the fact in the body.
 * `lock` marks something only you can see; `bar` draws how far a total has come; a tile with `onClick` opens more.
 */
export function Tile({ label, icon, lock, tone, bar, onClick, expanded, children }: {
  label: ReactNode; icon?: ReactNode; lock?: boolean; tone?: 'danger' | 'rust' | 'blue' | 'pine' | 'amber' | 'plum';
  bar?: number; onClick?: () => void; expanded?: boolean; children: ReactNode;
}) {
  const inside = <>
    <span className="tale-tile-head">{lock ? <LockKeyhole size={11} strokeWidth={2.4} aria-label="仅自己可见" /> : icon}{label}</span>
    <span className="tale-tile-body">{children}</span>
    {bar !== undefined && <span className="tale-tile-bar" aria-hidden><i style={{ width: Math.min(100, Math.max(0, bar * 100)) + '%' }} /></span>}
  </>;
  const style = 'tale-tile' + (tone ? ' ' + tone : '');
  return onClick
    ? <button type="button" className={style} onClick={onClick} aria-expanded={expanded}>{inside}</button>
    : <div className={style}>{inside}</div>;
}
/** A row of equal tiles. */
export function Tiles({ children }: { children: ReactNode }) {
  return <div className="tale-tiles">{children}</div>;
}
/** A small count drawn as dots, so 2 of 3 is seen rather than read. */
export function Pips({ n, max }: { n: number; max: number }) {
  return (
    <span className="tale-pips" role="img" aria-label={n + ' / ' + max}>
      {Array.from({ length: max }, (_, j) => <i key={j} className={j < n ? 'on' : ''} />)}
    </span>
  );
}
/** What is happening this chapter: its name, and the one line that changes how you play. */
export function EventCard({ name, children, aside }: { name: ReactNode; children?: ReactNode; aside?: ReactNode }) {
  return (
    <div className="tale-event">
      <div><b>{name}</b>{children}</div>
      {aside}
    </div>
  );
}
/** A player's piece on the board: their avatar, the same face as in the seat bar. Yours has a gold ring. */
export function Pawn({ v, i }: { v: StoryView; i: number }) {
  const p = v.players[i], avatar = getAvatarById(p.avatarId);
  return (
    <img className={'tale-pawn' + (v.me === i ? ' is-mine' : '')} src={avatar.img} alt={p.nickname + (v.me === i ? '（你）' : '')}
      title={p.nickname} draggable={false} style={{ backgroundColor: avatar.bg }} />
  );
}
/**
 * Everyone at the table, always in view: avatar (a prank target too), full name, and whether they have
 * chosen yet. A public role (领队, 巨鳐, 先行) is a tag under its owner instead of a sentence on the table.
 * The quick-phrase button sits at the end so the table can talk during a chapter.
 */
export function Seats({ v, onEmote, tags = {} }: { v: StoryView; onEmote?: (emoteId: string) => void; tags?: Record<number, string> }) {
  const list = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const check = () => setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
    check();
    const watch = new ResizeObserver(check);
    watch.observe(el);
    el.addEventListener('scroll', check, { passive: true });
    return () => { watch.disconnect(); el.removeEventListener('scroll', check); };
  }, [v.players.length]);
  // A solo journey has nobody to show or talk to.
  if (v.players.length < 2) return null;
  const playing = !v.ending;
  return (
    <div className="tale-seats">
      <div ref={list} className={'tale-seat-list' + (more ? ' has-more' : '')} role="list" aria-label="同桌玩家">
        {v.players.map((p, i) => {
          const thinking = playing && v.waiting.includes(i);
          const state = playing ? (thinking ? '，还在选' : '，已选好') : '';
          return (
            <span key={i} role="listitem" aria-label={p.nickname + (i === v.me ? '（你）' : '') + (tags[i] ? '，' + tags[i] : '') + state}
              className={'tale-seat' + (i === v.me ? ' is-mine' : '') + (thinking ? ' is-thinking' : '')}>
              <span className="tale-seat-face">
                <AvatarBadge avatarId={p.avatarId} seat={p.seatIndex} size="sm" />
                {playing && (thinking
                  ? <span className="tale-seat-state" aria-hidden><Hourglass size={12} strokeWidth={2.4} /></span>
                  : <span className="tale-seat-state done" aria-hidden><Check size={11} strokeWidth={3} /></span>)}
              </span>
              <span className="tale-seat-name">{p.nickname}</span>
              {tags[i] && <span className="tale-seat-tag">{tags[i]}</span>}
            </span>
          );
        })}
      </div>
      {onEmote && v.me !== null && <EmoteButton onSend={onEmote} toolClassName="tale-emote" />}
    </div>
  );
}
export function Choices({ id, choices, c, columns = 2, full, compact, brief }: {
  id: StoryId; choices: StoryChoice[]; c: Controls; columns?: number; full?: boolean; compact?: boolean;
  /** Shortens a hint on its card; the whole sentence still shows once the card is picked. */
  brief?: (hint: string) => string;
}) {
  return (
    <div className={'tale-choices' + (compact ? ' compact' : '') + (full ? ' full' : '')}
      style={{ '--cols': Math.min(columns, choices.length) } as CSSProperties}>
      {choices.map((a) => (
        <button type="button" key={a.key} className="tale-option" data-choice={a.key} onClick={() => c.pick(a.key)}
          aria-pressed={a.key === c.key}>
          <b>{compact && id !== 'archive' ? storyText(id, a.label) : keepWords(a.label)}</b>
          {!compact && (full && a.hint.includes(' · ')
            ? <span className="tale-parts">{a.hint.split(' · ').map((x) => <i key={x}>{storyText(id, x)}</i>)}</span>
            : <span>{storyText(id, brief ? brief(a.hint) : a.hint)}</span>)}
          {a.key === c.key && <Check className="tale-tick" size={15} strokeWidth={3} aria-hidden />}
        </button>
      ))}
    </div>
  );
}
/** A gallery path or an archive exchange label may contain a player's nickname. */
export function actionName(v: StoryView, choice: StoryChoice) {
  const path = choice.path?.length ? choice.path.join(' · ') + ' · ' : '';
  const literalLabel = (v.id === 'archive' && choice.path?.[0] === '交换')
    || (v.id === 'duet' && v.phase === 'recall');
  return <>
    {v.id === 'gallery' || !path ? path : storyText(v.id, path)}
    {literalLabel ? choice.label : storyText(v.id, choice.label)}
  </>;
}
export function Segments({ labels, selected, change }: { labels: string[]; selected: string; change: (name: string) => void }) {
  return (
    <div className="tale-segments">
      {labels.map((x) => (
        <button key={x} type="button" aria-pressed={selected === x} onClick={() => change(x)}>{x}</button>
      ))}
    </div>
  );
}
export function Waiting({ v }: { v: StoryView }) {
  const watching = v.me === null;
  return (
    <div className="tale-waiting" role="status">
      {watching ? <Users size={22} /> : <Check size={22} />}
      <span>
        <b>{watching ? '旁观视角' : v.picked ? <>已锁定 · {actionName(v, v.picked)}</> : '等待桌友行动'}</b>
        <small>还在等 {v.waiting.length} 人</small>
      </span>
    </div>
  );
}
export function namedGroup(v: StoryView, c: Controls, first?: string) {
  const labels = [...new Set(v.choices.map((o) => o.path?.[0] ?? ''))];
  const name = labels.includes(c.path[0]) ? c.path[0] : first && labels.includes(first) ? first : labels[0];
  return { labels, name, choices: v.choices.filter((o) => o.path?.[0] === name) };
}
export function Copy({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={'tale-prose ' + className}>{typeof children === 'string' ? keepWords(children) : children}</p>;
}
