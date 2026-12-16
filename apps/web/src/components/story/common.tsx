import { Check, LockKeyhole, Users } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import type {
  ArchiveBoard, BeaconBoard, DuetBoard, ExpressBoard, GalleryBoard, PilgrimBoard, RewindBoard, SkyliftBoard,
  StarlitBoard, StoryChoice, StoryId, StoryView, UndertowBoard,
} from '@partygame/shared';
import { storyText } from './StoryText';

export type Boards = {
  skylift: SkyliftBoard; gallery: GalleryBoard; pilgrim: PilgrimBoard; undertow: UndertowBoard; express: ExpressBoard;
  starlit: StarlitBoard; duet: DuetBoard; beacon: BeaconBoard; archive: ArchiveBoard; rewind: RewindBoard;
};
export type Chapter = { [K in StoryId]: StoryView<Boards[K]> & { id: K } }[StoryId];
export type Page = 'journal' | 'people' | 'guide' | 'scene';
export interface Controls {
  key: string;
  path: string[];
  pick: (key: string) => void;
  group: (path: string[]) => void;
  open: (page: Page) => void;
  commit: () => void;
  busy: boolean;
  coaching: boolean;
}
export type TableProps<B> = { v: StoryView<B>; c: Controls };
export function flag(v: StoryView, i: number) {
  return (i + 1) + '号' + (v.me === i ? '·你' : '');
}
export function Pawn({ v, i }: { v: StoryView; i: number }) {
  return (
    <span className={'tale-pawn' + (v.me === i ? ' is-mine' : '')} title={v.players[i].nickname}
      aria-label={flag(v, i) + ' ' + v.players[i].nickname}>{i + 1}</span>
  );
}
export function Secret({ title, children, danger = false }: { title: ReactNode; children?: ReactNode; danger?: boolean }) {
  return (
    <div className={'tale-secret' + (danger ? ' warning' : '')}>
      <strong><LockKeyhole size={13} />{title}</strong>{children && <span>{children}</span>}
    </div>
  );
}
export function Gauge({ label, now, max, warning, children }: { label: string; now: number; max: number; warning?: boolean; children?: ReactNode }) {
  return (
    <div className={'tale-gauge' + (warning ? ' warning' : '')}>
      <div><span>{label}</span><b>{now}<small> / {max}</small></b></div>
      <div className="tale-track"><i style={{ width: Math.min(100, Math.max(0, now * 100 / max)) + '%' }} /></div>
      {children}
    </div>
  );
}
export function Choices({ id, choices, c, columns = 2, full, compact }: {
  id: StoryId; choices: StoryChoice[]; c: Controls; columns?: number; full?: boolean; compact?: boolean;
}) {
  return (
    <div className={'tale-choices' + (compact ? ' compact' : '') + (full ? ' full' : '')}
      style={{ '--cols': Math.min(columns, choices.length) } as CSSProperties}>
      {choices.map((a) => (
        <button type="button" key={a.key} className="tale-option" data-choice={a.key} onClick={() => c.pick(a.key)}
          aria-pressed={a.key === c.key}>
          <b>{compact && id !== 'archive' ? storyText(id, a.label) : a.label}</b>
          {!compact && <span>{storyText(id, a.hint)}</span>}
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
export function Waiting({ v, c }: { v: StoryView; c: Controls }) {
  const watching = v.me === null;
  return (
    <div className="tale-waiting" role="status">
      {watching ? <Users size={22} /> : <Check size={22} />}
      <span>
        <b>{watching ? '旁观视角' : v.picked ? <>已锁定 · {actionName(v, v.picked)}</> : '等待桌友行动'}</b>
        <small>{watching ? '只展示公开信息' : '等待确认'} · 还有 {v.waiting.length} 人</small>
      </span>
      <button className="tale-link" onClick={() => c.open('people')}>看座位</button>
    </div>
  );
}
export function namedGroup(v: StoryView, c: Controls, first?: string) {
  const labels = [...new Set(v.choices.map((o) => o.path?.[0] ?? ''))];
  const name = labels.includes(c.path[0]) ? c.path[0] : first && labels.includes(first) ? first : labels[0];
  return { labels, name, choices: v.choices.filter((o) => o.path?.[0] === name) };
}
export function DecisionTitle({ children, tip }: { children: ReactNode; tip?: ReactNode }) {
  return <div className="tale-decision"><b>{children}</b>{tip && <span>{tip}</span>}</div>;
}
export function Copy({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={'tale-prose ' + className}>{children}</p>;
}
