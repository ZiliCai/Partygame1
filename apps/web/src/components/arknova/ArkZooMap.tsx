import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ARK_BONUS_TILE_INFO,
  ARK_CONTINENT_NAMES,
  ARK_MAP_BONUS_NAMES,
  ARK_MAP_DEFS,
  ARK_UNIVERSITY_INFO,
  arkCard,
  arkMapHasCoveredSpecial,
  arkZooIcons,
  axialToPixel,
  cellKey,
  parseCellKey,
  type ArkBuildingKind,
  type ArkPublicPlayer,
  type ArkView,
} from '@partygame/shared';
import { CircleHelp, RotateCcw } from 'lucide-react';

const UNI_SHORT = { hand: '手牌大学', science2: '双科研', science_rep: '科研声望' } as const;

/** Map bonuses drawn as icon + short number instead of a line of tiny text. */
const BONUS_ICON: Record<string, { ico?: ArkIcoName; text: string }> = {
  money2: { ico: 'money', text: '2' },
  money5: { ico: 'money', text: '5' },
  money10: { ico: 'money', text: '10' },
  xtoken: { ico: 'xtoken', text: '+1' },
  rep1: { ico: 'reputation', text: '+1' },
  rep2: { ico: 'reputation', text: '+2' },
  card: { ico: 'card', text: '+1' },
  worker1: { ico: 'worker', text: '+1' },
  multiplier: { text: '×2 倍增' },
  clever: { text: '机灵' },
  sponsor_for_money: { text: '付费赞助' },
};
import { ARK_HEX_BONUS_LABEL } from './arkText';
import { useArkZoom } from './arkZoom';
import { ArkArtImg, ArkCube, ArkIco, ARK_ICO, ARK_PARTNER_ZOO_SHAPE, ARK_UNIVERSITY_CREST, type ArkIcoName } from './ArkPieces';
import {
  ARK_HEX_TERRAIN_ART,
  ARK_RESEARCH_ART,
  ArkCardBack,
  ArkIconTag,
  arkBuildingLabel,
  arkBuildingTileArt,
} from './ArkPieces';
import { AiMark } from '../AiMark';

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

/** Approximate SVG text width (CJK ≈ 1em, latin/digits ≈ 0.6em). */
function labelW(text: string, font: number): number {
  let w = 0;
  for (const ch of text) w += /[\u2E80-\uFFFF]/.test(ch) ? font : font * 0.62;
  return w;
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

  const handleCellTap = (ck: string) => {
    if (!buildPreview || shownSeat !== view.mySeatIndex) return;
    const indices = anchorCandidates.get(ck);
    if (!indices || indices.length === 0) return;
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
          role="img"
          aria-label={`${player.nickname} 的动物园地图`}
          style={{ touchAction: cam.s > 1 ? 'none' : 'pan-y' }}
          {...handlers}
        >
          <defs>
            {coords.pts.map((c) => (
              <g key={`defs-${c.key}`}>
                <clipPath id={`ark-hc-${player.seatIndex}-${c.q}-${c.r}`}>
                  <polygon points={flatHexPoints(c.x, c.y, R - 1.2)} />
                </clipPath>
                {c.bonus && (
                  <clipPath id={`ark-bm-${player.seatIndex}-${c.q}-${c.r}`}>
                    <circle cx={c.x} cy={c.y - 3} r={14} />
                  </clipPath>
                )}
              </g>
            ))}
            {player.mapId === 'plan6' &&
              (mapDef.specialSpaces.institute_connecting_building_space ?? []).map(([sq, sr]) => {
                const sp = axialToPixel(sq, sr);
                return (
                  <clipPath key={`sp-${sq}-${sr}`} id={`ark-sp-${player.seatIndex}-${sq}-${sr}`}>
                    <circle cx={sp.x * R} cy={sp.y * R + 6} r={16} />
                  </clipPath>
                );
              })}
          </defs>

          {/* Base hexes with Astra watercolor textures */}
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

            const isSpecialResearch =
              player.mapId === 'plan6' &&
              (mapDef.specialSpaces.institute_connecting_building_space ?? []).some(
                ([sq, sr]) => sq === c.q && sr === c.r,
              );
            const isSpecialHarbor =
              player.mapId === 'plan4' &&
              (mapDef.specialSpaces.harbor_connecting_building_space ?? []).some(
                ([sq, sr]) => sq === c.q && sr === c.r,
              );
            const isSpecialObs =
              player.mapId === 'plan1' &&
              (mapDef.specialSpaces.observation_tower ?? []).some(([sq, sr]) => sq === c.q && sr === c.r);
            const isSpecialOutdoor =
              player.mapId === 'plan2' &&
              (mapDef.specialSpaces.outdoor_area ?? []).some(([sq, sr]) => sq === c.q && sr === c.r);
            const isSpecialRestaurant =
              player.mapId === 'plan5' &&
              (mapDef.specialSpaces.park_restaurant ?? []).some(([sq, sr]) => sq === c.q && sr === c.r);
            const isSpecialHollywood =
              player.mapId === 'plan8' &&
              (mapDef.specialSpaces.hollywood_h ?? []).some(([sq, sr]) => sq === c.q && sr === c.r);

            const bonusImg =
              c.bonus === 'university'
                ? ARK_UNIVERSITY_CREST.science2[0]
                : c.bonus === 'partner_zoo'
                  ? ARK_PARTNER_ZOO_SHAPE.africa[0]
                  : c.bonus === 'kiosk'
                    ? arkBuildingTileArt('kiosk', true)
                    : null;

            return (
              <g
                key={c.key}
                className={canTap ? 'ark-hex-target' : undefined}
                onClick={() => handleCellTap(c.key)}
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
                    <text x={c.x} y={c.y - 20.5} textAnchor="middle" className="ark-hex-pivot">↻</text>
                  </g>
                )}
                {!b && (c.terrain === 'water' || c.terrain === 'rock') && (
                  <g pointerEvents="none" className="ark-hex-chip">
                    <rect
                      x={c.x - 42}
                      y={c.y - 19}
                      width={84}
                      height={38}
                      rx={19}
                      fill={c.terrain === 'water' ? 'rgba(8, 72, 104, 0.82)' : 'rgba(38, 33, 30, 0.8)'}
                      stroke="rgba(255,255,255,0.75)"
                      strokeWidth="1.5"
                    />
                    <image href={ARK_ICO[c.terrain]} x={c.x - 38} y={c.y - 14} width={28} height={28} />
                    <text x={c.x + 12} y={c.y + 7.5} textAnchor="middle" className="ark-hex-lbl" fill="#FFFFFF">
                      {c.terrain === 'water' ? '水域' : '岩石'}
                    </text>
                  </g>
                )}
                {!b && c.terrain === 'plain' && c.build2Only && (
                  <g pointerEvents="none">
                    <rect x={c.x - 42} y={c.y - 41} width={84} height={28} rx={14} fill="rgba(154, 91, 19, 0.94)" stroke="#FFFBEB" strokeWidth="1.4" />
                    <text x={c.x} y={c.y - 21.5} textAnchor="middle" className="ark-hex-sub" fill="#FFFBEB">
                      需建造 II
                    </text>
                  </g>
                )}
                {!b && c.bonus && bonusImg && (
                  <g pointerEvents="none">
                    <circle cx={c.x} cy={c.y - 6} r={21} fill="#FFFDF5" stroke="#B79D72" strokeWidth="1.8" />
                    <image
                      href={bonusImg}
                      x={c.x - 18}
                      y={c.y - 24}
                      width={36}
                      height={36}
                      clipPath={`url(#ark-bm-${player.seatIndex}-${c.q}-${c.r})`}
                      preserveAspectRatio="xMidYMid slice"
                    />
                    {(() => {
                      const t = ARK_HEX_BONUS_LABEL[c.bonus] ?? c.bonus;
                      const w = labelW(t, 15) + 16;
                      return (
                        <>
                          <rect x={c.x - w / 2} y={c.y + 13} width={w} height={23} rx={11.5} fill="rgba(28, 22, 16, 0.9)" />
                          <text x={c.x} y={c.y + 29.5} textAnchor="middle" className="ark-hex-bonus-pill">
                            {t}
                          </text>
                        </>
                      );
                    })()}
                  </g>
                )}
                {!b && c.bonus && !bonusImg && (
                  <g pointerEvents="none">
                    {(() => {
                      const meta = BONUS_ICON[c.bonus];
                      const t = meta?.text ?? ARK_HEX_BONUS_LABEL[c.bonus] ?? c.bonus;
                      const icoW = meta?.ico ? 33 : 0;
                      const w = Math.min(88, Math.max(48, labelW(t, 21) + icoW + 20));
                      const left = c.x - w / 2;
                      return (
                        <>
                          <rect x={left} y={c.y - 20} width={w} height={40} rx={20} fill="rgba(255, 253, 245, 0.97)" stroke="#9A7D4E" strokeWidth="1.8" />
                          {meta?.ico && <image href={ARK_ICO[meta.ico]} x={left + 7} y={c.y - 15} width={30} height={30} />}
                          <text x={left + icoW + (w - icoW) / 2} y={c.y + 7.5} textAnchor="middle" className="ark-hex-bonus">
                            {t}
                          </text>
                        </>
                      );
                    })()}
                  </g>
                )}
                {isSpecialResearch && (
                  <g pointerEvents="none">
                    <circle
                      cx={c.x}
                      cy={c.y + 6}
                      r={17.5}
                      fill="#0E7490"
                      stroke={arkMapHasCoveredSpecial('plan6', player.buildings, 'institute_connecting_building_space') ? '#22C55E' : '#FDE68A'}
                      strokeWidth="2.4"
                    />
                    <image
                      href={ARK_RESEARCH_ART.institute}
                      x={c.x - 16}
                      y={c.y - 10}
                      width={32}
                      height={32}
                      clipPath={`url(#ark-sp-${player.seatIndex}-${c.q}-${c.r})`}
                      preserveAspectRatio="xMidYMid slice"
                    />
                    <rect x={c.x - 21} y={c.y + 18} width={42} height={13} rx={5} fill="rgba(14, 116, 144, 0.92)" />
                    <text x={c.x} y={c.y + 27.5} textAnchor="middle" className="ark-hex-bonus-pill">
                      科研所
                    </text>
                  </g>
                )}
                {(isSpecialHarbor || isSpecialObs || isSpecialOutdoor || isSpecialRestaurant || isSpecialHollywood) && (
                  <g pointerEvents="none">
                    <rect x={c.x - 21} y={c.y + 16} width={42} height={14} rx={5} fill="rgba(27, 59, 43, 0.9)" />
                    <text x={c.x} y={c.y + 26} textAnchor="middle" className="ark-hex-bonus-pill">
                      {isSpecialHarbor
                        ? '商业港'
                        : isSpecialObs
                          ? '瞭望塔'
                          : isSpecialOutdoor
                            ? '户外区'
                            : isSpecialRestaurant
                              ? '餐厅'
                              : '好莱坞 H'}
                    </text>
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

          {/* Building center labels */}
          {player.buildings.map((b) => {
            const pts = b.cells.map((ck) => {
              const [q, r] = parseCellKey(ck);
              const p = axialToPixel(q, r);
              return { x: p.x * R, y: p.y * R };
            });
            const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
            const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
            const housed = animalsByBuilding.get(b.id) ?? [];
            const label = b.sponsorCardId
              ? arkCard(b.sponsorCardId).name
              : b.kind === 'enclosure'
                ? `${b.size + b.extraSize} 格围栏`
                : b.kind === 'kiosk'
                  ? '售货亭'
                  : b.kind === 'pavilion'
                    ? '休憩亭'
                    : b.kind === 'petting_zoo'
                      ? `宠物园 ${b.used}/3`
                      : b.kind === 'reptile_house'
                        ? `爬行馆 ${b.used}/5`
                        : `大型鸟舍 ${b.used}/5`;
            const animalTxt =
              housed.length > 1
                ? `${arkCard(housed[0]).name} 等 ${housed.length} 只`
                : housed.length === 1
                  ? arkCard(housed[0]).name
                  : b.kind === 'enclosure'
                    ? '空'
                    : null;
            const boxW = Math.max(56, labelW(label, 11) + 12, animalTxt ? labelW(animalTxt, 9.5) + 12 : 0);
            return (
              <g key={`b-${b.id}`} pointerEvents="none">
                <rect
                  x={cx - boxW / 2}
                  y={cy - (animalTxt ? 15 : 10)}
                  width={boxW}
                  height={animalTxt ? 30 : 20}
                  rx={6}
                  fill="rgba(28, 22, 16, 0.74)"
                />
                <text x={cx} y={cy + (animalTxt ? -2 : 4)} textAnchor="middle" className="ark-bld-lbl">
                  {label}
                </text>
                {animalTxt && (
                  <text x={cx} y={cy + 11} textAnchor="middle" className="ark-bld-ani">
                    {animalTxt}
                  </text>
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
              <span className="ark-meta-chip" data-kind="research" data-active={instituteActive || undefined} title={instituteActive ? '科研图标（研究所已启用）' : '科研图标'}>
                <ArkIco name="science" size={24} />×{scienceTotal}
                {player.mapId === 'plan6' && !instituteActive && <small>研究所未连</small>}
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

    </section>
  );
}

void ARK_BONUS_TILE_INFO;
void ARK_MAP_BONUS_NAMES;
void arkBuildingLabel;
