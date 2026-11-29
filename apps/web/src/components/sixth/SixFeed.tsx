import { useLayoutEffect, useRef } from 'react';
import type { SixEvent, SixView } from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { Flame, NumCard } from './SixPieces';

const keyOf = (e: SixEvent) => (e.kind === 'take' ? `t${e.round}-${e.turn}-${e.card}` : `r${e.round}`);

/**
 * 最近收牌: who collected which row, newest first. Events from the turn still being animated
 * on the table (`hideTurn` = "round-turn") stay hidden until the cards have landed.
 */
export function SixFeed({ view, me, hideTurn }: { view: SixView; me: number | null; hideTurn: string | null }) {
  const all = view.events ?? [];
  const hiddenRound = hideTurn && view.last?.roundEnd && `${view.last.round}-${view.last.turn}` === hideTurn ? view.last.round : null;
  const shown = all.filter((e) =>
    e.kind === 'take' ? `${e.round}-${e.turn}` !== hideTurn : e.round !== hiddenRound,
  );
  const seen = useRef<Set<string> | null>(null);
  const fresh = new Set<string>();
  if (seen.current) for (const e of shown) if (!seen.current.has(keyOf(e))) fresh.add(keyOf(e));
  useLayoutEffect(() => {
    seen.current = new Set(shown.map(keyOf));
  });

  const player = (seat: number) => view.players.find((p) => p.seatIndex === seat);
  const items = [...shown].reverse().slice(0, 12);

  return (
    <section className="six-feed" aria-label="最近收牌">
      <header>
        <Flame size={15} />
        <h3>最近收牌</h3>
        <small>谁吃下了哪几张</small>
      </header>
      {items.length === 0 ? (
        <p className="six-feed-empty">还没人收过牌。牌放到第六张，或者出了比各列都小的牌，就会出现在这里。</p>
      ) : (
        <ol>
          {items.map((e) => {
            const k = keyOf(e);
            if (e.kind === 'round') {
              const gains = [...e.gains].sort((a, b) => b.gained - a.gained);
              return (
                <li key={k} className="six-feed-round" data-fresh={fresh.has(k) || undefined}>
                  <span className="six-feed-rule">第 {e.round} 轮结束</span>
                  <div className="six-feed-gains">
                    {gains.map((g) => (
                      <span key={g.seat} data-me={g.seat === me || undefined} data-zero={g.gained === 0 || undefined}>
                        <span className="[overflow-wrap:anywhere]">{g.seat === me ? '你' : player(g.seat)?.nickname}</span>
                        <b>+{g.gained}</b>
                      </span>
                    ))}
                  </div>
                </li>
              );
            }
            const p = player(e.seat);
            const heavy = e.gained >= 10;
            return (
              <li key={k} className="six-feed-take" data-fresh={fresh.has(k) || undefined} data-me={e.seat === me || undefined}>
                <div className="six-feed-who">
                  {p && <AvatarBadge avatarId={p.avatarId} size="sm" className="six-feed-avatar shrink-0" />}
                  <b className="[overflow-wrap:anywhere]">{e.seat === me ? '你' : p?.nickname}</b>
                  <span className="six-feed-why" data-reason={e.reason}>
                    {e.reason === 'sixth' ? '放了第六张' : '出牌最小'}
                  </span>
                  <span className="six-feed-when">
                    第{e.round}轮 第{e.turn}手
                  </span>
                </div>
                <div className="six-feed-cards">
                  <span className="six-feed-played" title={`打出的 ${e.card}`}>
                    <NumCard n={e.card} className="six-mini" />
                  </span>
                  <span className="six-feed-arrow" aria-hidden>
                    收第 {e.row + 1} 列
                  </span>
                  <span className="six-feed-took">
                    {e.took.map((c) => (
                      <NumCard key={c} n={c} className="six-mini" />
                    ))}
                  </span>
                  <em className="six-feed-pen" data-heavy={heavy || undefined}>
                    +{e.gained}
                    <Flame size={11} />
                  </em>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
