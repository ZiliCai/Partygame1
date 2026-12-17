import { useState } from 'react';
import { Check, ChevronRight, Search, Users, Vote } from 'lucide-react';
import { GAME_CATALOG, GUIDES, seatedPeople, gameAllowsBots, recommendations } from '@partygame/shared';
import { useAuth } from '../../context/AuthContext';
import { GameInfo } from '../club/GameIntro';
import { coverOf } from '../GameCoverArt';
import { useParty } from './partyContext';

export function Choices() {
  const { room, me, open, act } = useParty();
  const { disabledGames } = useAuth();
  const n = seatedPeople(room.seats).length;
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const votes = room.party?.votes ?? [];
  // In the voting lobby the bar at the bottom already says what to do.
  const lobby = room.status === 'waiting' && !!room.party?.picking;
  const mine = votes.find((v) => v.userId === me?.userId)?.game;
  const fit = recommendations({ count: n, disabled: disabledGames });
  const pool = [
    ...fit,
    ...GAME_CATALOG.filter((g) => !disabledGames.includes(g.id) && g.status === 'available' && g.minPlayers > n),
  ];
  const score = (id: string) => votes.filter((v) => v.game === id).length;
  const list = pool
    .filter(
      (g) =>
        (!q || g.name.includes(q.trim()) || g.subtitle.includes(q.trim())) &&
        (all || q || n < 2 || fit.includes(g) || score(g.id) > 0),
    )
    .sort((a, b) => score(b.id) - score(a.id));
  return (
    <div className="party-choice">
      <div className="party-choice-title">
        <h3>
          <Vote size={20} />
          投票选游戏
        </h3>
        <span>
          已投 {votes.length}/{n}
        </span>
      </div>
      {!lobby && <p className="party-hint">每人一票，点已选项可撤票。房主决定最终游戏。</p>}
      {room.status === 'finished' && me?.isHost && (
        <button className="party-link mb-3" onClick={() => void act({ type: 'pick' })}>
          回投票大厅 · 调整座位或暂时旁观
        </button>
      )}
      <div className="party-chooser">
        <label className="club-search">
          <Search size={16} />
          <input
            type="search"
            aria-label="在聚会中搜游戏"
            placeholder="搜游戏"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        {n > 1 && (
          <button aria-pressed={!all} onClick={() => setAll(!all)}>
            <Users size={14} />
            {all ? '可等人补位' : '正好 ' + n + ' 人'}
          </button>
        )}
      </div>
      <div className="party-games">
        {list.map((g) => {
          const selected = mine === g.id;
          const alt = coverOf(g.id);
          return (
            <article className={'party-option' + (selected ? ' selected' : '')} key={g.id}>
              <button
                className="option-main"
                aria-label={(selected ? '撤票 ' : '投票 ') + g.name}
                aria-pressed={selected}
                disabled={!me || busy}
                onClick={async () => {
                  setBusy(true);
                  await act({ type: 'vote', game: selected ? null : g.id });
                  setBusy(false);
                }}
              >
                <img src={alt.src} alt="" loading="lazy" />
                <span>
                  <b>{g.name}</b>
                  <GameInfo game={g} />
                  <small>
                    {n < g.minPlayers
                      ? '还差 ' + (g.minPlayers - n) + ' 人' + (gameAllowsBots(g.id) ? ' · 可补电脑' : ' · 仅真人')
                      : GUIDES[g.id].difficulty <= 2
                        ? '新手友好'
                        : g.subtitle}
                  </small>
                </span>
                <strong>
                  {selected ? <Check size={15} /> : null}
                  {score(g.id) > 0 && score(g.id) + ' 票'}
                </strong>
              </button>
              {me?.isHost && (
                <button
                  className="pick-game"
                  disabled={busy}
                  aria-label={'选定 ' + g.name}
                  onClick={async () => {
                    setBusy(true);
                    if (await act({ type: 'switch', game: g.id })) {
                      open(null);
                      window.scrollTo(0, 0);
                    }
                    setBusy(false);
                  }}
                >
                  选定
                  <ChevronRight size={14} />
                </button>
              )}
            </article>
          );
        })}
        {!list.length && <p className="club-blank">没有合适的游戏。可减少入座人数或换个关键词。</p>}
      </div>
      {!lobby && (
        <p className="party-hint">
          换游戏会清空电脑和房规，保留真人座位、房间码和战报。想少几人玩，可以请桌友先旁观。
        </p>
      )}
    </div>
  );
}
