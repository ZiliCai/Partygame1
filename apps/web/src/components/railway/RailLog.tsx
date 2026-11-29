import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { History, Layers, SkipForward, Sparkles, Ticket, TrainTrack } from 'lucide-react';
import type { RailwayView } from '@partygame/shared';
import { fleet, fleetColors } from './RailMap';

type Kind = 'claim' | 'draw' | 'keep' | 'choose' | 'pass' | 'other';
interface Entry {
  key: string;
  seat: number | null;
  name: string;
  kind: Kind;
  body: ReactNode;
  fresh: boolean;
}

/** How many lines at the end of `now` are new compared with `prev` (the log is a sliding window). */
function addedCount(prev: string[], now: string[]) {
  for (let k = 0; k <= prev.length; k++) {
    const tail = prev.slice(k);
    if (tail.length <= now.length && tail.every((l, i) => now[i] === l)) return now.length - tail.length;
  }
  return now.length;
}

function parse(view: RailwayView, line: string) {
  const owner = [...view.players]
    .sort((a, b) => b.nickname.length - a.nickname.length)
    .find((p) => line.startsWith(p.nickname));
  const rest = owner ? line.slice(owner.nickname.length).trim() : line;
  const claim = rest.match(/^铺通(.+)—(.+)，得 (\d+) 分$/);
  if (claim) return { owner, kind: 'claim' as const, a: claim[1], b: claim[2], pts: Number(claim[3]) };
  if (rest === '暗摸一张') return { owner, kind: 'draw' as const, draw: 'blind' as const };
  if (rest === '拿走一张明牌') return { owner, kind: 'draw' as const, draw: 'face' as const };
  if (rest === '拿走明牌机车') return { owner, kind: 'draw' as const, draw: 'loco' as const };
  const keep = rest.match(/^保留了 (\d+) 张车票$/);
  if (keep) return { owner, kind: 'keep' as const, n: Number(keep[1]) };
  if (rest === '正在选票') return { owner, kind: 'choose' as const };
  if (/跳过/.test(rest)) return { owner, kind: 'pass' as const };
  return { owner, kind: 'other' as const, text: rest };
}

const ICON: Record<Kind, ReactNode> = {
  claim: <TrainTrack size={14} />,
  draw: <Layers size={14} />,
  keep: <Ticket size={14} />,
  choose: <Ticket size={14} />,
  pass: <SkipForward size={14} />,
  other: <History size={14} />,
};

export function RailLog({ view }: { view: RailwayView }) {
  const prev = useRef<string[]>(view.log);
  const [freshCount, setFreshCount] = useState(0);
  useLayoutEffect(() => {
    const n = addedCount(prev.current, view.log);
    prev.current = view.log;
    setFreshCount(n);
  }, [view.log]);

  // Newest first; consecutive card draws by the same player in one turn become one row.
  const entries: Entry[] = [];
  const lines = view.log.map((line, i) => ({ line, i, ...parse(view, line) }));
  for (let j = lines.length - 1; j >= 0; j--) {
    const e = lines[j];
    const seat = e.owner?.seatIndex ?? null;
    const name = e.owner?.nickname ?? '';
    const fresh = e.i >= view.log.length - freshCount;
    if (e.kind === 'draw') {
      const draws: typeof lines = [e];
      while (j > 0 && lines[j - 1].kind === 'draw' && lines[j - 1].owner === e.owner && draws.length < 2) draws.unshift(lines[--j]);
      const blind = draws.filter((d) => d.kind === 'draw' && d.draw === 'blind').length;
      const face = draws.filter((d) => d.kind === 'draw' && d.draw === 'face').length;
      const loco = draws.some((d) => d.kind === 'draw' && d.draw === 'loco');
      const parts: ReactNode[] = [];
      if (loco)
        parts.push(
          <span key="l" className="rw-log-loco">
            <Sparkles size={12} /> 明牌机车
          </span>,
        );
      if (face) parts.push(<span key="f">明牌 ×{face}</span>);
      if (blind) parts.push(<span key="b">暗摸 ×{blind}</span>);
      entries.push({
        key: 'd' + draws[0].i + '-' + draws[0].line,
        seat,
        name,
        kind: 'draw',
        fresh: fresh || draws.some((d) => d.i >= view.log.length - freshCount),
        body: (
          <>
            <span className="rw-log-verb">摸牌</span>
            {parts}
          </>
        ),
      });
      continue;
    }
    let body: ReactNode;
    if (e.kind === 'claim')
      body = (
        <>
          <span className="rw-log-verb">铺通</span>
          <span className="rw-log-route">
            {e.a}
            <i>—</i>
            {e.b}
          </span>
          <em className="rw-log-pts" style={{ background: seat === null ? undefined : fleetColors[seat] }}>
            +{e.pts}
          </em>
        </>
      );
    else if (e.kind === 'keep')
      body = (
        <>
          <span className="rw-log-verb">保留车票</span>
          <span className="rw-log-num">{e.n}</span>
          <span>张</span>
        </>
      );
    else if (e.kind === 'choose') body = <span className="rw-log-verb">正在挑选车票…</span>;
    else if (e.kind === 'pass') body = <span className="rw-log-verb">无可用行动，跳过</span>;
    else body = <span>{e.text}</span>;
    entries.push({ key: 'e' + e.i + '-' + e.line, seat, name, kind: e.kind, body, fresh });
  }

  return (
    <details className="rw-paper rw-log" open>
      <summary>
        <History size={16} /> 最近动作
      </summary>
      <ol>
        {entries.map((e, idx) => (
          <li
            key={e.key + (e.fresh ? '-new' : '')}
            data-kind={e.kind}
            data-fresh={e.fresh || undefined}
            style={{ opacity: Math.max(0.5, 1 - idx * 0.06) }}
          >
            {e.seat !== null ? <img src={fleet(e.seat)} alt={'车队 ' + (e.seat + 1)} /> : <span className="rw-log-dot" />}
            <span className="rw-log-line">
              {e.name && (
                <b className="rw-log-name [overflow-wrap:anywhere]" style={{ color: e.seat === null ? undefined : fleetColors[e.seat] }}>
                  {e.name}
                </b>
              )}
              <span className="rw-log-icon">{ICON[e.kind]}</span>
              {e.body}
            </span>
          </li>
        ))}
      </ol>
    </details>
  );
}
