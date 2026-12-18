import type { CSSProperties } from 'react';
import type { GameCatalogEntry } from '@partygame/shared';
import { coverOf } from '../GameCoverArt';

export const playersText = ({ minPlayers: min, maxPlayers: max }: GameCatalogEntry) =>
  (min === max ? String(min) : min + '–' + max) + ' 人';

/** A game drawn as a standing box: cover on the front, its colour on the spine. */
export function GameBox({ game, open }: { game: GameCatalogEntry; open: () => void }) {
  const cover = coverOf(game.id);
  const players = playersText(game);
  return (
    <button
      type="button"
      className="gbox"
      onClick={open}
      style={{ '--spine': game.accentColor } as CSSProperties}
      aria-label={`${game.name}，${players}，${game.estimatedMinutes}${game.isNew ? '，新上线' : ''}`}
    >
      <span className="gbox-body" aria-hidden>
        <span className="gbox-front">
          <img src={cover.src} alt="" loading="lazy" decoding="async" draggable={false} style={{ objectPosition: cover.position }} />
          {game.isNew && <span className="gbox-new">新上线</span>}
          <span className="gbox-title">{game.name}</span>
          <span className="gbox-players">{players}</span>
        </span>
        <span className="gbox-side">
          <span>{game.name}</span>
        </span>
        <span className="gbox-top" />
      </span>
    </button>
  );
}
