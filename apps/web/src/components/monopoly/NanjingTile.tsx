import type { MonoNode, MonoTileState } from '@partygame/shared';


interface Props {
  mapId: string;
  currency: string;
  node: MonoNode;
  tile: MonoTileState;
  seats: number[];
  activeSeat?: number;
  movingSeat?: number;
  showName: boolean;
}

/** Painted model for a tile on a map with an art set. */
export function tileArt(mapId: string, node: MonoNode) {
  const model = node.price || node.kind === 'sight' ? `tile-${node.index}` : `kind-${node.kind}`;
  return `/assets/monopoly/${mapId}/${model}.webp`;
}

export function mapPainted(map: { art?: { painted?: boolean } }) {
  return Boolean(map.art?.painted);
}

export function NanjingTile({ mapId, currency, node, tile, seats, activeSeat, movingSeat, showName }: Props) {
  return (
    <span className="mono-nj-face">
      <span className="mono-nj-scene">
        <img className="mono-nj-model" src={tileArt(mapId, node)} alt="" draggable={false} />
        {seats.length > 0 && (
          <span className="mono-nj-occupants" data-count={seats.length}>
            {seats.map(seat => (
              <span key={seat} className="mono-nj-pawn" data-active={seat === activeSeat || undefined}>
                <img src={'/assets/monopoly/nanjing/pawn-' + seat + '.webp'} alt="" draggable={false}
                  data-hopping={seat === movingSeat || undefined} />
              </span>
            ))}
          </span>
        )}
      </span>
      {showName && <span className="mono-nj-name">{node.name}</span>}
      {/* Built houses stand on the lot beside the tile, so the caption only carries the price. */}
      {node.price && <span className="mono-nj-caption">{tile.mortgaged ? '已押' : `${currency}${node.price}`}</span>}
    </span>
  );
}
