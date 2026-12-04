import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ARK_BONUS_TILE_INFO,
  ARK_CONTINENT_NAMES,
  ARK_MAP_BONUS_NAMES,
  ARK_MAP_DEFS,
  ARK_UNIVERSITY_INFO,
  arkCard,
  arkCardArtUrl,
  arkMapHasCoveredSpecial,
  arkZooIcons,
  axialToPixel,
  cellKey,
  parseCellKey,
  type ArkBuildingKind,
  type ArkPublicPlayer,
  type ArkView,
} from '@partygame/shared';
import { CircleHelp, RotateCcw, RotateCw } from 'lucide-react';

const UNI_SHORT = { hand: '手牌大学', science2: '双科研', science_rep: '科研声望' } as const;

import { useArkZoom } from './arkZoom';
import { ArkArtImg, ArkCube, ArkIco, ARK_ICO, ARK_PARTNER_ZOO_SHAPE, ARK_UNIVERSITY_CREST } from './ArkPieces';
import {
  ARK_HEX_TERRAIN_ART,
  ArkCardBack,
  ArkIconTag,
  arkBuildingLabel,
  arkBuildingTileArt,
} from './ArkPieces';
import { AiMark } from '../AiMark';
import { ARK_BUILDING_TINT, ArkBuildingDetail, ArkCellDetail, arkPlacedBuildingName } from './ArkBuildingDetail';
import { ARK_BUILD2_ART, ARK_SPECIAL_ART, arkBonusArt, arkCellSpecials, arkCellTitle, type ArkSpecialId } from './arkCellInfo';

const R = 48;
const HEX_S3_H = Math.sqrt(3) * R;
const MAX_ZOOM = 2.8;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** Edge i (vertex i to vertex (i+1)%6) matches neighbor axial offset for flat-top hexes. */
const HEX_EDGE_NEIGHBORS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],  // edge 0: SE (+30 deg)
  [0, 1],  // edge 1: S  (+90 deg)
  [-1, 1], // edge 2: SW (+150 deg)
  [-1, 0], // edge 3: NW (-150 deg)
  [0, -1], // edge 4: N  (-90 deg)
  [1, -1], // edge 5: NE (-30 deg)
];

function flatHexVertices(cx: number, cy: number, r = R): Array<[number, number]> {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 180) * (60 * i);
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
}

interface Cam {
  s: number;
  cx: number;
  cy: number;
}

function flatHexPoints(cx: number, cy: number, r = R): string {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 180) * (60 * i);
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
}

function useCamera(baseBox: { x: number; y: number; w: number; h: number }) {
  const initCam = { s: 1, cx: baseBox.x + baseBox.w / 2, cy: baseBox.y + baseBox.h / 2 };
  const [cam, setCam] = useState<Cam>(initCam);
  const camRef = useRef(cam);
  camRef.current = cam;
  const svgRef = useRef<SVGSVGElement>(null);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const g = useRef<{ dist: number; cam: Cam; mid: { x: number; y: number } } | null>(null);
  const travel = useRef(0);

  const fit = (s: number, cx: number, cy: number): Cam => {
    const z = clamp(s, 1, MAX_ZOOM);
    const w = baseBox.w / z;
    const h = baseBox.h / z;
    const x = clamp(cx - w / 2, baseBox.x, baseBox.x + baseBox.w - w);
    const y = clamp(cy - h / 2, baseBox.y, baseBox.y + baseBox.h - h);
    return { s: z, cx: x + w / 2, cy: y + h / 2 };
  };

  const toSvg = (c: Cam, px: number, py: number) => {
    const r = svgRef.current!.getBoundingClientRect();
    const k = baseBox.w / c.s / r.width;
    return {
      x: c.cx + (px - (r.left + r.width / 2)) * k,
      y: c.cy + (py - (r.top + r.height / 2)) * k,
    };
  };

  const two = () => {
    const [a, b] = [...pts.current.values()];
    return {
      dist: Math.hypot(a.x - b.x, a.y - b.y),
      mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    };
  };

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      setCam((c) => {
        const before = toSvg(c, e.clientX, e.clientY);
        const z = clamp(c.s * Math.exp(-e.deltaY * 0.012), 1, MAX_ZOOM);
        const r = el.getBoundingClientRect();
        const k = baseBox.w / z / r.width;
        return fit(z, before.x - (e.clientX - (r.left + r.width / 2)) * k, before.y - (e.clientY - (r.top + r.height / 2)) * k);
      });
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseBox.x, baseBox.y, baseBox.w, baseBox.h]);

  const handlers = {
    onPointerDown: (e: React.PointerEvent) => {
      pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.current.size === 1) travel.current = 0;
      if (pts.current.size === 2) g.current = { cam: camRef.current, ...two() };
    },
    onPointerMove: (e: React.PointerEvent) => {
      const p = pts.current.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (pts.current.size >= 2 && g.current && svgRef.current) {
        const now = two();
        const start = g.current;
        const anchor = toSvg(start.cam, start.mid.x, start.mid.y);
        const s = clamp((start.cam.s * now.dist) / Math.max(1, start.dist), 1, MAX_ZOOM);
        const r = svgRef.current.getBoundingClientRect();
        const k = baseBox.w / s / r.width;
        setCam(fit(s, anchor.x - (now.mid.x - (r.left + r.width / 2)) * k, anchor.y - (now.mid.y - (r.top + r.height / 2)) * k));
        travel.current += 99;
        return;
      }
      travel.current += Math.abs(dx) + Math.abs(dy);
      const c = camRef.current;
      if (c.s > 1 && travel.current > 6 && svgRef.current) {
        const k = baseBox.w / c.s / svgRef.current.getBoundingClientRect().width;
        setCam(fit(c.s, c.cx - dx * k, c.cy - dy * k));
      }
    },
    onPointerUp: (e: React.PointerEvent) => {
      pts.current.delete(e.pointerId);
      if (pts.current.size < 2) g.current = null;
    },
    onPointerCancel: (e: React.PointerEvent) => {
      pts.current.delete(e.pointerId);
      if (pts.current.size < 2) g.current = null;
    },
    onClickCapture: (e: React.MouseEvent) => {
      if (travel.current > 6) {
        e.stopPropagation();
        e.preventDefault();
      }
      travel.current = 0;
    },
  };

  const step = (f: number) => setCam((c) => fit(c.s * f, c.cx, c.cy));
  return {
    cam,
    svgRef,
    handlers,
    zoomIn: () => step(1.45),
    zoomOut: () => step(1 / 1.45),
    reset: () => setCam(initCam),
  };
}



/** Load results per URL, shared by every map token so each picture is probed once. */
const artProbe = new Map<string, boolean | Promise<boolean>>();

function probeArt(src: string): boolean | Promise<boolean> {
  const known = artProbe.get(src);
  if (known !== undefined) return known;
  const p = new Promise<boolean>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth > 0);
    img.onerror = () => resolve(false);
    img.src = src;
  }).then((ok) => {
    artProbe.set(src, ok);
    return ok;
  });
  artProbe.set(src, p);
  return p;
}

/**
 * SVG <image> showing the first candidate URL that really loads. Probed with Image() first, because
 * a missing file can come back as an HTML page that SVG would draw as a broken-picture glyph.
 * Renders nothing until one loads (or if none does), so whatever is drawn underneath shows instead.
 */
function SvgArt({ srcs, ...rest }: { srcs: string[] } & Omit<React.SVGProps<SVGImageElement>, 'href'>) {
  const key = srcs.join('|');
  const pick = () => {
    for (const s of srcs) {
      const r = artProbe.get(s);
      if (r === true) return s;
      if (r !== false) return undefined;
    }
    return null;
  };
  const [src, setSrc] = useState<string | null | undefined>(pick);
  useEffect(() => {
    let live = true;
    (async () => {
      for (const s of srcs) {
        if (await probeArt(s)) {
          if (live) setSrc(s);
          return;
        }
      }
      if (live) setSrc(null);
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!src) return null;
  return <image {...rest} href={src} />;
}

const CATEGORY_TAGS = ['bird', 'herbivore', 'predator', 'primate', 'reptile', 'bear', 'pet'] as const;

/**
 * Round token on a building: the card's picture inside a wooden ring. If the picture is missing the
 * category badge shows; if that is missing too, a tinted disc still marks the spot.
 */
function ArkMapToken({ id, cardId, x, y, r, tint }: { id: string; cardId: string; x: number; y: number; r: number; tint: string }) {
  const c = arkCard(cardId);
  const cat = c.type === 'animal' ? CATEGORY_TAGS.find((t) => c.tags.includes(t)) : undefined;
  const ringW = r * 0.27;
  const ringS = (r * 160) / 60;
  const pic = r * 2.3;
  return (
    <g>
      <defs>
        <clipPath id={id}>
          <circle cx={x} cy={y} r={r} />
        </clipPath>
      </defs>
      <circle cx={x} cy={y + 1.5} r={r + ringW + 1.5} fill="rgba(20, 14, 8, 0.32)" />
      <circle cx={x} cy={y} r={r} fill={tint} />
      {cat && <SvgArt srcs={[ARK_ICO[cat]]} x={x - r} y={y - r} width={2 * r} height={2 * r} />}
      <SvgArt
        srcs={[`/assets/arknova/cards/${cardId}.webp`, arkCardArtUrl(cardId)]}
        x={x - pic / 2}
        y={y - pic / 2 - r * 0.08}
        width={pic}
        height={pic}
        clipPath={`url(#${id})`}
        preserveAspectRatio="xMidYMid slice"
      />
      <circle cx={x} cy={y} r={r + ringW / 2} fill="none" stroke="#E6C88E" strokeWidth={ringW} />
      <circle cx={x} cy={y} r={r + ringW} fill="none" stroke={tint} strokeWidth={1.6} />
      <SvgArt srcs={['/assets/arknova/map-token-ring.webp']} x={x - ringS / 2} y={y - ringS / 2} width={ringS} height={ringS} />
    </g>
  );
}

/** Round badge of a special space (or build II): tinted disc, art on top once it loads. */
function SpecialBadge({ id, x, y, r, srcs, tint, ring }: { id: string; x: number; y: number; r: number; srcs: string[]; tint: string; ring?: string }) {
  return (
    <g pointerEvents="none">
      <defs>
        <clipPath id={id}>
          <circle cx={x} cy={y} r={r} />
        </clipPath>
      </defs>
      <circle cx={x} cy={y + 1.2} r={r + 1.5} fill="rgba(20, 14, 8, 0.3)" />
      <circle cx={x} cy={y} r={r} fill={tint} />
      {/* clipped round, so an older square picture standing in still reads as a badge */}
      <SvgArt srcs={srcs} x={x - r} y={y - r} width={2 * r} height={2 * r} clipPath={`url(#${id})`} preserveAspectRatio="xMidYMid slice" />
      <circle cx={x} cy={y} r={r} fill="none" stroke={ring ?? '#FFF'} strokeWidth={ring ? 2.6 : 1.6} />
    </g>
  );
}

/** A hex bonus as a picture on a cream disc: no words or numbers, the detail spells it out. */
function BonusDisc({ id, x, y, bonus }: { id: string; x: number; y: number; bonus: string }) {
  const art = arkBonusArt(bonus);
  const r = 19;
  return (
    <g pointerEvents="none">
      <circle cx={x} cy={y + 1.2} r={r + 1.5} fill="rgba(20, 14, 8, 0.25)" />
      <circle cx={x} cy={y} r={r} fill="#FFFDF5" stroke="#B79D72" strokeWidth="1.8" />
      {art.round ? (
        <>
          <defs>
            <clipPath id={id}>
              <circle cx={x} cy={y} r={r - 2.5} />
            </clipPath>
          </defs>
          <SvgArt srcs={art.srcs} x={x - r} y={y - r} width={2 * r} height={2 * r} clipPath={`url(#${id})`} preserveAspectRatio="xMidYMid slice" />
        </>
      ) : art.count === 2 ? (
        <>
          <SvgArt srcs={art.srcs} x={x - 17} y={y - 14} width={24} height={24} />
          <SvgArt srcs={art.srcs} x={x - 7} y={y - 9} width={24} height={24} />
        </>
      ) : (
        <SvgArt srcs={art.srcs} x={x - 15} y={y - 15} width={30} height={30} />
      )}
    </g>
  );
}

/** Pictures on a hex with no building on it: special space, bonus, terrain, build II. */
function HexMarks({ id, x, y, cell, specials }: { id: string; x: number; y: number; cell: { terrain: string; bonus?: string | null; build2Only?: boolean }; specials: ArkSpecialId[] }) {
  const main = specials.find((s) => ARK_SPECIAL_ART[s]);
  const sp = main ? ARK_SPECIAL_ART[main]! : null;
  const terrainIco = cell.terrain === 'water' ? ARK_ICO.water : cell.terrain === 'rock' ? ARK_ICO.rock : null;
  return (
    <>
      {cell.bonus ? (
        <BonusDisc id={id} x={x} y={y} bonus={cell.bonus} />
      ) : sp ? (
        <SpecialBadge id={`${id}-sp`} x={x} y={y} r={19} srcs={sp.srcs} tint={sp.tint} />
      ) : terrainIco ? (
        <SpecialBadge id={`${id}-t`} x={x} y={y} r={13} srcs={[terrainIco]} tint={cell.terrain === 'water' ? '#0284C7' : '#6B6661'} />
      ) : null}
      {cell.bonus && sp && <SpecialBadge id={`${id}-sp2`} x={x + 25} y={y - 19} r={11} srcs={sp.srcs} tint={sp.tint} />}
      {cell.build2Only && <SpecialBadge id={`${id}-b2`} x={x} y={y - 31} r={11} srcs={ARK_BUILD2_ART} tint="#B7791F" />}
    </>
  );
}

const BUILDING_FILL: Record<ArkBuildingKind, { empty: string; occupied: string; stroke: string }> = {
  enclosure: { empty: '#E4D4A7', occupied: '#78B85C', stroke: '#5D4021' },
  kiosk: { empty: '#F29D38', occupied: '#F29D38', stroke: '#7C3E0D' },
  pavilion: { empty: '#65A38A', occupied: '#65A38A', stroke: '#1E5242' },
  petting_zoo: { empty: '#E7A3C0', occupied: '#C86D95', stroke: '#7A2A52' },
  reptile_house: { empty: '#A6C775', occupied: '#4C8B48', stroke: '#235221' },
  aviary: { empty: '#94CBE8', occupied: '#3687B8', stroke: '#19496B' },
  unique: { empty: '#B998E2', occupied: '#7C53B5', stroke: '#42236F' },
};

export interface BuildPreviewState {
  placements: string[][];
  selectedPlacementIdx: number;
  onSelectPlacement: (idx: number) => void;
  /** When given, a tap on a candidate hex is handed over (move there / rotate when tapped again). */
  onTapCell?: (cellKey: string) => void;
  /** The hex the building turns around, marked on the map. */
  pivot?: string | null;
}

export function ArkZooMap({
  view,
  shownSeat,
  onSelectSeat,
  buildPreview,
  onHelp,
}: {
  onHelp?: () => void;
  view: ArkView;
  shownSeat: number;
  onSelectSeat: (seat: number) => void;
  buildPreview: BuildPreviewState | null;
}) {
  const players = useMemo(() => {
    const me = view.players.find((p) => p.seatIndex === view.mySeatIndex);
    const others = view.players.filter((p) => p.seatIndex !== view.mySeatIndex);
    return me ? [me, ...others] : view.players;
  }, [view.players, view.mySeatIndex]);

  const player: ArkPublicPlayer =
    view.players.find((p) => p.seatIndex === shownSeat) ?? view.players[0];
  const mapDef = ARK_MAP_DEFS[player.mapId];
  const zoom = useArkZoom();

  const coords = useMemo(() => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    const pts = mapDef.cells.map((c) => {
      const p = axialToPixel(c.q, c.r);
      const x = p.x * R;
      const y = p.y * R;
      minX = Math.min(minX, x - R);
      maxX = Math.max(maxX, x + R);
      minY = Math.min(minY, y - R * 0.92);
      maxY = Math.max(maxY, y + R * 0.92);
      return { ...c, key: cellKey(c.q, c.r), x, y };
    });
    return {
      pts,
      box: { x: minX - 18, y: minY - 18, w: maxX - minX + 36, h: maxY - minY + 36 },
    };
  }, [mapDef]);

  const { cam, svgRef, handlers, reset } = useCamera(coords.box);
  const vw = coords.box.w / cam.s;
  const vh = coords.box.h / cam.s;

  const ownerMap = useMemo(() => {
    const m = new Map<string, ArkPublicPlayer['buildings'][number]>();
    for (const b of player.buildings) {
      for (const ck of b.cells) m.set(ck, b);
    }
    return m;
  }, [player.buildings]);

  const animalsByBuilding = useMemo(() => {
    const m = new Map<number, string[]>();
    for (const [cid, h] of Object.entries(player.housing)) {
      const list = m.get(h.buildingId) ?? [];
      list.push(cid);
      m.set(h.buildingId, list);
    }
    return m;
  }, [player.housing]);

  // Interactive cells that start or match candidate placements
  const activePreview =
    buildPreview && shownSeat === view.mySeatIndex
      ? buildPreview.placements[buildPreview.selectedPlacementIdx] ?? null
      : null;
  const activePreviewSet = useMemo(() => new Set(activePreview ?? []), [activePreview]);

  const anchorCandidates = useMemo(() => {
    if (!buildPreview || shownSeat !== view.mySeatIndex) return new Map<string, number[]>();
    const map = new Map<string, number[]>();
    buildPreview.placements.forEach((cells, idx) => {
      for (const ck of cells) {
        const list = map.get(ck) ?? [];
        list.push(idx);
        map.set(ck, list);
      }
    });
    return map;
  }, [buildPreview, shownSeat, view.mySeatIndex]);

  const [openBuildingId, setOpenBuildingId] = useState<number | null>(null);
  const [openCellKey, setOpenCellKey] = useState<string | null>(null);
  const openBuilding = openBuildingId === null ? null : player.buildings.find((b) => b.id === openBuildingId) ?? null;
  const openCell = openCellKey === null ? null : mapDef.cells.find((c) => cellKey(c.q, c.r) === openCellKey) ?? null;
  // A different zoo on screen means a different map.
  useEffect(() => {
    setOpenBuildingId(null);
    setOpenCellKey(null);
  }, [shownSeat]);

  const handleCellTap = (ck: string) => {
    const indices = buildPreview && shownSeat === view.mySeatIndex ? anchorCandidates.get(ck) : undefined;
    if (!buildPreview || !indices || indices.length === 0) {
      const b = ownerMap.get(ck);
      if (b) setOpenBuildingId(b.id);
      else setOpenCellKey(ck);
      return;
    }
    if (buildPreview.onTapCell) {
      buildPreview.onTapCell(ck);
      return;
    }
    const cur = buildPreview.selectedPlacementIdx;
    const pos = indices.indexOf(cur);
    if (pos !== -1) {
      // Cycle through orientations covering this hex
      buildPreview.onSelectPlacement(indices[(pos + 1) % indices.length]);
    } else {
      buildPreview.onSelectPlacement(indices[0]);
    }
  };

  return (
    <section className="ark-zoo-wrap">
      {/* Seat Switcher Tabs — Viewer always first, nicknames wrap cleanly */}
      <div
        className="ark-seat-tabs"
        role="tablist"
        aria-label="切换园区视图"
        style={{ ['--ark-seats' as string]: players.length } as React.CSSProperties}
      >
        {players.map((pl) => {
          const isMe = pl.seatIndex === view.mySeatIndex;
          const isCur = pl.seatIndex === view.currentSeat && view.phase !== 'finished';
          const on = pl.seatIndex === shownSeat;
          return (
            <button
              key={pl.seatIndex}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onSelectSeat(pl.seatIndex)}
              className="ark-seat-tab"
              data-on={on || undefined}
              data-me={isMe || undefined}
              data-turn={isCur || undefined}
            >
              <div className="ark-seat-tab-top">
                <ArkCube seat={pl.seatIndex} size={18} />
                <span className="ark-seat-nick">{isMe ? `${pl.nickname}（你）` : pl.nickname}</span>
                {pl.isBot && <AiMark size={14} />}
                {isCur && <span className="ark-turn-dot" title="当前行动" />}
              </div>
              <div className="ark-seat-metrics">
                <span><ArkIco name="appeal" size={18} />{pl.appeal}</span>
                <span><ArkIco name="conservation" size={18} />{pl.conservation}</span>
                <span><ArkIco name="reputation" size={18} />{pl.reputation}</span>
                <span><ArkIco name="money" size={18} />{pl.money}</span>
                <span><ArkIco name="xtoken" size={18} />{pl.xtokens}</span>
                {!isMe && (
                  <span className="ark-seat-backs" title={`手牌 ${pl.handCount} 张 · 终局计分牌 ${pl.finalCardCount} 张`}>
                    <ArkCardBack width={10} />{pl.handCount}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Hex Map Canvas */}
      <div className="ark-map-box">
        <svg
          ref={svgRef}
          className="ark-map-svg"
          viewBox={`${cam.cx - vw / 2} ${cam.cy - vh / 2} ${vw} ${vh}`}
          role="group"
          aria-label={`${player.nickname} 的动物园地图，点格子看详情`}
          style={{ touchAction: cam.s > 1 ? 'none' : 'pan-y' }}
          {...handlers}
        >
          <defs>
            {coords.pts.map((c) => (
              <clipPath key={`defs-${c.key}`} id={`ark-hc-${player.seatIndex}-${c.q}-${c.r}`}>
                <polygon points={flatHexPoints(c.x, c.y, R - 1.2)} />
              </clipPath>
            ))}
          </defs>

          {/* Base hexes: pictures only, no words; every hex opens its detail when tapped */}
          {coords.pts.map((c) => {
            const b = ownerMap.get(c.key);
            const inPreview = activePreviewSet.has(c.key);
            const canTap = anchorCandidates.has(c.key);
            let stroke = '#8D9B78';
            if (c.terrain === 'water') {
              stroke = '#2C8AB5';
            } else if (c.terrain === 'rock') {
              stroke = '#736C63';
            } else if (c.build2Only) {
              stroke = '#C88D2B';
            }
            if (b) {
              stroke = BUILDING_FILL[b.kind].stroke;
            }

            const tileHref = b
              ? arkBuildingTileArt(b.kind, b.kind === 'enclosure' ? b.occupied : true)
              : c.terrain === 'water'
                ? ARK_HEX_TERRAIN_ART.water
                : c.terrain === 'rock'
                  ? ARK_HEX_TERRAIN_ART.rock
                  : c.build2Only
                    ? ARK_HEX_TERRAIN_ART.build2
                    : ARK_HEX_TERRAIN_ART.plain;

            const specials = arkCellSpecials(player.mapId, c.key);
            const coveredSp = b ? specials.find((sid) => ARK_SPECIAL_ART[sid]) : undefined;
            const what = b
              ? `${arkPlacedBuildingName(b)}${(() => {
                  const h = animalsByBuilding.get(b.id) ?? [];
                  return h.length ? `：${h.map((cid) => arkCard(cid).name).join('、')}` : '';
                })()}`
              : `${arkCellTitle(c, specials)}${c.bonus ? `，盖住得${ARK_MAP_BONUS_NAMES[c.bonus] ?? c.bonus}` : ''}`;

            return (
              <g
                key={c.key}
                className="ark-hex-target"
                onClick={() => handleCellTap(c.key)}
                role="button"
                tabIndex={0}
                aria-label={canTap ? `${what}，可以放在这里` : `${what}，点开看详情`}
                onKeyDown={(e: React.KeyboardEvent) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleCellTap(c.key);
                  }
                }}
              >
                <image
                  href={tileHref}
                  x={c.x - R}
                  y={c.y - HEX_S3_H / 2}
                  width={2 * R}
                  height={HEX_S3_H}
                  clipPath={`url(#ark-hc-${player.seatIndex}-${c.q}-${c.r})`}
                  preserveAspectRatio="xMidYMid slice"
                />
                {b && (
                  <polygon
                    points={flatHexPoints(c.x, c.y, R - 1.2)}
                    fill={BUILDING_FILL[b.kind].occupied}
                    fillOpacity={b.kind === 'enclosure' && !b.occupied ? 0.14 : 0.22}
                  />
                )}
                <polygon
                  points={flatHexPoints(c.x, c.y, R - 1.5)}
                  fill="none"
                  stroke={inPreview ? '#D97706' : stroke}
                  strokeOpacity={b ? 0.38 : 0.78}
                  strokeWidth={inPreview ? 4.5 : c.build2Only && !b ? 2.6 : 1.5}
                  strokeDasharray={c.build2Only && !b ? '6 4' : undefined}
                />
                {!b && <HexMarks id={`ark-bm-${player.seatIndex}-${c.q}-${c.r}`} x={c.x} y={c.y} cell={c} specials={specials} />}
                {coveredSp && (
                  <SpecialBadge
                    id={`ark-cs-${player.seatIndex}-${c.q}-${c.r}`}
                    x={c.x}
                    y={c.y - 30}
                    r={10}
                    srcs={ARK_SPECIAL_ART[coveredSp]!.srcs}
                    tint={ARK_SPECIAL_ART[coveredSp]!.tint}
                    ring="#22C55E"
                  />
                )}
                {inPreview && (
                  <polygon
                    points={flatHexPoints(c.x, c.y, R - 5)}
                    fill="rgba(245, 158, 11, 0.34)"
                    stroke="#FFF"
                    strokeWidth="2"
                  />
                )}
                {inPreview && buildPreview?.pivot === c.key && (
                  <g pointerEvents="none">
                    <circle cx={c.x} cy={c.y - 26} r={13} fill="#B45309" stroke="#FFF" strokeWidth="2" />
                    <RotateCw x={c.x - 8} y={c.y - 34} width={16} height={16} color="#FFF" strokeWidth={3} />
                  </g>
                )}
                {canTap && !inPreview && (
                  <circle cx={c.x} cy={c.y} r={8.5} fill="rgba(217, 119, 6, 0.7)" stroke="#FFF" strokeWidth="1.5" />
                )}
              </g>
            );
          })}

          {/* Crisp outer polyomino perimeter edges for placed buildings */}
          {player.buildings.map((b) => {
            const cellSet = new Set(b.cells);
            const bf = BUILDING_FILL[b.kind];
            return (
              <g key={`b-edge-${b.id}`} pointerEvents="none">
                {b.cells.map((ck) => {
                  const [q, r] = parseCellKey(ck);
                  const center = axialToPixel(q, r);
                  const verts = flatHexVertices(center.x * R, center.y * R, R - 1.5);
                  return HEX_EDGE_NEIGHBORS.map(([dq, dr], ei) => {
                    const nKey = cellKey(q + dq, r + dr);
                    if (cellSet.has(nKey)) return null;
                    const [x1, y1] = verts[ei];
                    const [x2, y2] = verts[(ei + 1) % 6];
                    return (
                      <line
                        key={`${ck}-${ei}`}
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={bf.stroke}
                        strokeWidth={4}
                        strokeLinecap="round"
                      />
                    );
                  });
                })}
              </g>
            );
          })}

          {/* Building tokens: a round picture of who lives there instead of a text label; tap for details */}
          {player.buildings.map((b) => {
            const pts = b.cells.map((ck) => {
              const [q, r] = parseCellKey(ck);
              const p = axialToPixel(q, r);
              return { x: p.x * R, y: p.y * R };
            });
            let cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
            let cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
            // Bent shapes can have their middle outside the building: sit on the nearest own hex then.
            const near = pts.reduce((a, p) => (Math.hypot(p.x - cx, p.y - cy) < Math.hypot(a.x - cx, a.y - cy) ? p : a), pts[0]);
            if (Math.hypot(near.x - cx, near.y - cy) > R * 0.9) {
              cx = near.x;
              cy = near.y;
            }
            const housed = animalsByBuilding.get(b.id) ?? [];
            const faces = b.sponsorCardId ? [b.sponsorCardId, ...housed] : housed;
            const special = b.kind === 'petting_zoo' || b.kind === 'reptile_house' || b.kind === 'aviary';
            if (faces.length === 0 && !special) return null;
            const shown = faces.slice(0, 5);
            const n = shown.length;
            const ri = n <= 1 ? (b.cells.length > 1 ? 25 : 22) : n <= 3 ? 17 : 14;
            const step = ri * 2.35;
            const rows = n <= 3 ? [shown] : [shown.slice(0, Math.ceil(n / 2)), shown.slice(Math.ceil(n / 2))];
            const rowGap = ri * 2.2;
            const top = cy - (special ? 7 : 0) - ((rows.length - 1) * rowGap) / 2;
            const tint = ARK_BUILDING_TINT[b.kind];
            const pipY = n ? top + (rows.length - 1) * rowGap + ri * 1.27 + 11 : cy;
            return (
              <g key={`b-${b.id}`} pointerEvents="none" className="ark-bld-token">
                {rows.map((row, ri2) =>
                  row.map((cid, i) => (
                    <ArkMapToken
                      key={cid}
                      id={`ark-tk-${player.seatIndex}-${b.id}-${ri2}-${i}`}
                      cardId={cid}
                      x={cx + (i - (row.length - 1) / 2) * step}
                      y={top + ri2 * rowGap}
                      r={ri}
                      tint={tint}
                    />
                  )),
                )}
                {special && (
                  <g>
                    <rect
                      x={cx - (b.size * 11 + 8) / 2}
                      y={pipY - 8}
                      width={b.size * 11 + 8}
                      height={16}
                      rx={8}
                      fill="rgba(28, 22, 16, 0.82)"
                      stroke="#FFF"
                      strokeWidth="1.2"
                    />
                    {Array.from({ length: b.size }, (_, i) => (
                      <circle
                        key={i}
                        cx={cx - ((b.size - 1) * 11) / 2 + i * 11}
                        cy={pipY}
                        r={3.8}
                        fill={i < b.used ? '#FCD34D' : 'rgba(255,255,255,0.2)'}
                        stroke={i < b.used ? '#FFF7E6' : 'rgba(255,255,255,0.75)'}
                        strokeWidth="1.2"
                      />
                    ))}
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        {cam.s > 1.05 && (
          <div className="ark-zoom-bar">
            <button type="button" onClick={reset} aria-label="重置视图"><RotateCcw className="w-3.5 h-3.5" /></button>
          </div>
        )}
      </div>

      {/* Selected Player's Zoo Info: map rules + research + workers + partner zoos + universities */}
      {(() => {
        const scienceTotal = arkZooIcons(player).science ?? 0;
        const hasInstituteCard = player.zooCards.includes('209') || player.zooCards.includes('239');
        const mapInstituteConnected =
          player.mapId === 'plan6' &&
          arkMapHasCoveredSpecial('plan6', player.buildings, 'institute_connecting_building_space');
        const instituteActive = hasInstituteCard || mapInstituteConnected;
        const emptyZooSlots = Math.max(0, 4 - player.partnerZoos.length);
        const emptyUniSlots = Math.max(0, 3 - player.universities.length);
        return (
          <div className="ark-zoo-info" aria-label="园区机构与友好园">
            <div className="ark-zoo-badges">
              <span className="ark-meta-chip" data-kind="research" data-active={instituteActive || undefined} title={instituteActive ? '科研图标（科研所已启用）' : '科研图标'}>
                <ArkIco name="science" size={24} />×{scienceTotal}
                {player.mapId === 'plan6' && !instituteActive && <small>科研所未连</small>}
              </span>
              {(() => {
                const out = Object.values(player.workersOut).reduce((a, b) => a + (b ?? 0), 0);
                return (
                  <span className="ark-meta-chip" title={`协会事务员：空闲 ${player.workers - out} / 共 ${player.workers}`}>
                    {Array.from({ length: player.workers }, (_, i) => (
                      <ArkIco key={i} name="worker" size={22} dim={i >= player.workers - out} />
                    ))}
                  </span>
                );
              })()}
              <span className="ark-meta-chip" title="项目标记：已支持的保护项目 / 7">
                <ArkIco name="projectToken" size={24} />
                {player.leftTokens.filter((on) => !on).length}/7
              </span>
              {onHelp && (
                <button type="button" className="ark-help" onClick={onHelp}>
                  <CircleHelp className="w-3.5 h-3.5" />
                  图例
                </button>
              )}
            </div>
            <div className="ark-zoo-badges">
              <span className="ark-inst-group" title="友好动物园：打出同一大洲的动物便宜 3 金，最多 4 座">
                <span className="ark-inst-head">友好园</span>
                {player.partnerZoos.map((pz) => (
                  <span key={pz} className="ark-inst-chip" data-kind="pz">
                    <ArkArtImg srcs={ARK_PARTNER_ZOO_SHAPE[pz]} alt="" className="ark-inst-chip-shape" lazy={false} />
                    <span>{ARK_CONTINENT_NAMES[pz]}</span>
                  </span>
                ))}
                {Array.from({ length: emptyZooSlots }, (_, i) => (
                  <span key={`pz-empty-${i}`} className="ark-inst-slot-empty" data-kind="pz" aria-hidden="true" />
                ))}
              </span>
              <span className="ark-inst-group" title="合作大学：最多 3 所">
                <span className="ark-inst-head">大学</span>
                {player.universities.map((u) => (
                  <span key={u} className="ark-inst-chip" data-kind="uni" title={ARK_UNIVERSITY_INFO[u].desc}>
                    <ArkArtImg srcs={ARK_UNIVERSITY_CREST[u]} alt="" className="ark-inst-chip-shape" lazy={false} />
                    <span>{UNI_SHORT[u]}</span>
                  </span>
                ))}
                {Array.from({ length: emptyUniSlots }, (_, i) => (
                  <span key={`uni-empty-${i}`} className="ark-inst-slot-empty" data-kind="uni" aria-hidden="true" />
                ))}
              </span>
            </div>
          </div>
        );
      })()}

      {/* Played Zoo Cards Ribbon (Tap any to inspect) */}
      {player.zooCards.length > 0 && (
        <div className="ark-played-strip">
          <span className="ark-played-title">已打入园区 ({player.zooCards.length})</span>
          <div className="ark-played-chips">
            {player.zooCards.map((cid) => {
              const c = arkCard(cid);
              return (
                <button
                  key={cid}
                  type="button"
                  onClick={() => zoom?.(cid)}
                  className="ark-played-chip"
                  data-type={c.type}
                >
                  <span>{c.name}</span>
                  {(c.type === 'animal' || c.type === 'sponsor') &&
                    c.tags.slice(0, 2).map((t, i) => <ArkIconTag key={i} icon={t} />)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {openBuilding && (
        <ArkBuildingDetail view={view} player={player} building={openBuilding} onClose={() => setOpenBuildingId(null)} />
      )}
      {openCell && !openBuilding && (
        <ArkCellDetail view={view} player={player} cell={openCell} onClose={() => setOpenCellKey(null)} />
      )}
    </section>
  );
}

void ARK_BONUS_TILE_INFO;
void ARK_MAP_BONUS_NAMES;
void arkBuildingLabel;
