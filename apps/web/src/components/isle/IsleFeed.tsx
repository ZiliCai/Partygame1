import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { History } from 'lucide-react';
import { ISLE_DEV_NAMES, ISLE_RES_NAMES, ISLE_TERRAIN_NAMES, type IsleEvent, type IsleView } from '@partygame/shared';
import { HandChips, isleColor, isleEdge, PieceGlyph, ResIcon } from './IslePieces';

/** 最近动作: the newest events first, one short line each. */
export function IsleFeed({ v, me }: { v: IsleView; me: number | null }) {
  const seen = useRef<number | null>(null);
  const last = v.events.at(-1)?.seq ?? 0;
  const freshFrom = seen.current ?? last + 1;
  useLayoutEffect(() => {
    seen.current = last + 1;
  });
  const who = (seat: number) => (seat === me ? '你' : v.players.find((p) => p.seatIndex === seat)?.nickname ?? '');
  const Name = ({ seat }: { seat: number }) => (
    <b className="isle-feed-name [overflow-wrap:anywhere]" style={{ color: seat === me ? undefined : isleEdge(seat) }}>
      {who(seat)}
    </b>
  );

  const line = (e: IsleEvent): ReactNode => {
    switch (e.kind) {
      case 'roll': {
        const sum = e.dice[0] + e.dice[1];
        return (
          <>
            <Name seat={e.seat} /> 掷出 <span className="isle-feed-roll" data-seven={sum === 7 || undefined}>{sum}</span>
            {sum === 7 ? '，山贼出动' : e.gains.length ? '' : '，没人收获'}
            {e.gains.map((g) => (
              <span key={g.seat} className="isle-feed-gain">
                <Name seat={g.seat} /> <HandChips hand={g.hand} size={16} />
              </span>
            ))}
            {e.blocked !== null && <span className="isle-feed-note">山贼挡住了一块{ISLE_TERRAIN_NAMES[v.board.terrain[e.blocked]]}</span>}
            {e.short.length > 0 && <span className="isle-feed-note">银行{e.short.map((r) => ISLE_RES_NAMES[r]).join('、')}不够，不发</span>}
          </>
        );
      }
      case 'build':
        return (
          <>
            <Name seat={e.seat} /> <PieceGlyph kind={e.piece} seat={e.seat} size={15} />
            {e.piece === 'road' ? '修了一段路' : e.piece === 'settlement' ? '建了一座村庄' : '升级出一座城镇'}
          </>
        );
      case 'robber':
        return (
          <>
            <Name seat={e.seat} /> 把山贼挪到{ISLE_TERRAIN_NAMES[v.board.terrain[e.hex]]}
            {v.board.numbers[e.hex] ? `（${v.board.numbers[e.hex]}）` : ''}
          </>
        );
      case 'steal':
        return (
          <>
            <Name seat={e.seat} /> 从 <Name seat={e.from} /> 手里抽走 {e.res ? <ResIcon r={e.res} size={16} /> : '1 张牌'}
          </>
        );
      case 'discard':
        return (
          <>
            <Name seat={e.seat} /> 弃掉 {e.n} 张牌 {e.hand && <HandChips hand={e.hand} size={16} />}
          </>
        );
      case 'buy':
        return (
          <>
            <Name seat={e.seat} /> 买了一张锦囊
          </>
        );
      case 'dev':
        return (
          <>
            <Name seat={e.seat} /> 打出「{ISLE_DEV_NAMES[e.card]}」
            {e.card === 'plenty' && e.res && (
              <span className="isle-feed-gain">
                {e.res.map((r, i) => (
                  <ResIcon key={i} r={r} size={16} />
                ))}
              </span>
            )}
            {e.card === 'monopoly' && e.res && (
              <>
                ，收走所有人的 <ResIcon r={e.res[0]} size={16} /> ×{e.taken ?? 0}
              </>
            )}
          </>
        );
      case 'bank':
        return (
          <>
            <Name seat={e.seat} /> 用 <ResIcon r={e.give} size={16} />×{e.n} 换 <ResIcon r={e.get} size={16} />
          </>
        );
      case 'trade':
        return (
          <>
            <Name seat={e.seat} /> 和 <Name seat={e.with} /> 成交：<HandChips hand={e.give} size={16} /> 换 <HandChips hand={e.get} size={16} />
          </>
        );
      case 'setupGain':
        return (
          <>
            <Name seat={e.seat} /> 获得开局资源 <HandChips hand={e.hand} size={16} empty="（沙漠，没有）" />
          </>
        );
      case 'award':
        return (
          <>
            <Name seat={e.seat} /> 拿下「{e.award === 'road' ? '最长道路' : '最强护卫队'}」<span className="isle-feed-note">+2 分</span>
          </>
        );
      default:
        return null;
    }
  };

  const items = [...v.events].reverse().slice(0, 18);
  return (
    <section className="isle-feed" aria-label="最近动作">
      <header>
        <History className="h-4 w-4" />
        <h3>最近动作</h3>
      </header>
      {items.length === 0 ? (
        <p className="isle-hint">开局：按顺序每人建一座村庄和一条路，再倒着来一轮。第二座村庄会立刻拿到周围地块的资源。</p>
      ) : (
        <ol>
          {items.map((e) =>
            e.kind === 'turn' ? (
              <li key={e.seq} className="isle-feed-turn" data-fresh={e.seq >= freshFrom || undefined}>
                <span style={{ background: isleColor(e.seat), borderColor: isleEdge(e.seat) }} />
                第 {e.turn} 回合 · {who(e.seat)}
              </li>
            ) : (
              <li key={e.seq} data-kind={e.kind} data-fresh={e.seq >= freshFrom || undefined}>
                {line(e)}
              </li>
            ),
          )}
        </ol>
      )}
    </section>
  );
}
