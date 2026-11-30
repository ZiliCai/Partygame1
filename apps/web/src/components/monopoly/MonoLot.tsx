import { useState, type CSSProperties } from 'react';
import type { MonoMapDef, MonoTileState } from '@partygame/shared';
import { HotelIcon, HouseIcon } from './MonoPieces';

export type LotSide = 'top' | 'right' | 'bottom' | 'left';
const OPPOSITE: Record<LotSide, LotSide> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };

/**
 * Which margins around a tile are free of road, so buildings and pawns stand beside the road instead of on it.
 * Buildings prefer the top (they read best rising above the plaque); pawns take the opposite side when free.
 */
export function monoLotSides(map: MonoMapDef, idx: number): { build: LotSide; pawns: LotSide } {
  const node = map.nodes[idx];
  const neighbours = [...node.next, ...map.nodes.filter(n => n.next.includes(idx)).map(n => n.index)];
  const blocked = new Set<LotSide>();
  for (const i of neighbours) {
    const dx = map.nodes[i].x - node.x, dy = map.nodes[i].y - node.y;
    if (dx > 0) blocked.add('right');
    if (dx < 0) blocked.add('left');
    if (dy > 0) blocked.add('bottom');
    if (dy < 0) blocked.add('top');
  }
  const free = (['top', 'right', 'left', 'bottom'] as LotSide[]).filter(s => !blocked.has(s));
  const build = free[0] ?? 'top';
  const pawns = free.includes(OPPOSITE[build]) ? OPPOSITE[build] : free.find(s => s !== build) ?? OPPOSITE[build];
  return { build, pawns };
}

const ART = '/assets/monopoly/';

/** Painted icon when the artwork exists, the old vector icon otherwise. */
export function Building({ kind }: { kind: 'house' | 'hotel' }) {
  const [broken, setBroken] = useState(false);
  if (broken) return kind === 'hotel' ? <HotelIcon size={20} /> : <HouseIcon size={14} />;
  return <img src={ART + kind + '.webp'} alt="" draggable={false} onError={() => setBroken(true)} />;
}

interface Props {
  map: MonoMapDef;
  idx: number;
  tile: MonoTileState;
  seats: number[];
  activeSeat?: number;
  movingSeat?: number;
  ownerColor?: string;
  style: CSSProperties;
}

/** The ground around a tile: a row of built houses (or one hotel) and a spot where pawns stand. */
export function MonoLot({ map, idx, tile, seats, activeSeat, movingSeat, ownerColor, style }: Props) {
  const { build, pawns } = monoLotSides(map, idx);
  if (!seats.length && !tile.houses) return null;
  return <div className="mono-lot" style={style} aria-hidden="true">
    {tile.houses > 0 && <div className="mono-lot-build" data-side={build} data-hotel={tile.houses >= 5 || undefined}
      style={{ '--lot-owner': ownerColor ?? 'transparent' } as CSSProperties}>
      {tile.houses >= 5
        ? <span className="mono-lot-hotel"><Building kind="hotel" /></span>
        : Array.from({ length: tile.houses }, (_, i) => <span key={i} className="mono-lot-house"><Building kind="house" /></span>)}
    </div>}
    {seats.length > 0 && <div className="mono-lot-pawns" data-side={pawns} data-count={seats.length}>
      {seats.map(seat => <span key={seat} className="mono-lot-pawn" data-active={seat === activeSeat || undefined}>
        <img src={ART + 'nanjing/pawn-' + seat + '.webp'} alt="" draggable={false} data-hopping={seat === movingSeat || undefined} />
      </span>)}
    </div>}
  </div>;
}

/** A colour group's emblem for this map; a plain dot in the group colour until the artwork exists. */
export function RegionEmblem({ map, group, className }: { map: MonoMapDef; group: string; className?: string }) {
  const [broken, setBroken] = useState(false);
  const color = map.groups[group]?.color ?? '#a8977f';
  if (broken) return <span className={'mono-emblem-dot ' + (className ?? '')} style={{ background: color }} />;
  return <img className={className} src={ART + map.id + '/region-' + group + '.webp'} alt="" draggable={false}
    onError={() => setBroken(true)} />;
}
