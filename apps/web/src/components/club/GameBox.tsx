import type { CSSProperties } from 'react';
import type { GameCatalogEntry } from '@partygame/shared';
import { coverOf } from '../GameCoverArt';

export const playersText = ({ minPlayers: min, maxPlayers: max }: GameCatalogEntry) =>
  (min === max ? String(min) : min + '–' + max) + ' 人';

/** A game drawn as a standing box: cover on the front, its name on a spine in its own colour. */
export function GameBox({ game, open, note }: { game: GameCatalogEntry; open: () => void; note?: string }) {
  const cover = coverOf(game.id);
  const players = playersText(game);
  const box = (
    <button
      type="button"
      className="gbox"
      onClick={open}
      style={{ '--spine': game.accentColor } as CSSProperties}
      aria-label={`${game.name}，${players}，${game.estimatedMinutes}${game.isNew ? '，新上线' : ''}${note ? '，' + note : ''}`}
    >
      <span className="gbox-body" aria-hidden>
        <span className="gbox-front">
          <img src={cover.src} alt="" loading="lazy" decoding="async" draggable={false} style={{ objectPosition: cover.position }} />
          {game.isNew && <span className="gbox-new">新上线</span>}
          <span className="gbox-title">{game.name}</span>
          <span className="gbox-players">{players}</span>
        </span>
        <span className="gbox-side" data-long={game.name.length > 6 ? '' : undefined}>
          <span>{game.name}</span>
        </span>
        <span className="gbox-top" />
      </span>
    </button>
  );
  if (!note) return box;
  return (
    <div className="gbox-noted">
      {box}
      <small aria-hidden>{note}</small>
    </div>
  );
}
