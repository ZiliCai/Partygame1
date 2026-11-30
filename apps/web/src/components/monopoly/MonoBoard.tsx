import { type CSSProperties, Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useMonoCamera } from './useMonoCamera';
import { TileBadge } from './TileBadge';
import {
  monoGetMap,
  monoCalcRent,
  type MonoAction,
  type MonoRollRoute,
  monoClosedEdges,
  monoFestivalMultiplier,
  monoGateOpen,
  type MonoView,
} from '@partygame/shared';
import {
  DiceCube,
  HotelIcon,
  HouseIcon,
  MONO_SEAT_META,
  MonoText,
  PawnToken,
} from './MonoPieces';

import { NanjingTile, mapPainted } from './NanjingTile';
import { FeatureBadges } from './MonoFeatures';
import { MonoLot, RegionEmblem } from './MonoLot';
import { MapBackdrop } from './MapRoads';

/** One square per step; long enough for the hop animation to finish before the next square. */
const STEP_MS = 170;
/** Default on-screen size of one map cell; the tile plaque is 60% of it, the rest is its lot. */
const LOT_CELL_PX = 96;

interface Props {
  routes: MonoRollRoute[];
  view: MonoView;
  mySeatIndex: number | null;
  selectedTile: number | null;
  onSelectTile: (idx: number) => void;
  onAction: (action: MonoAction) => Promise<void>;
  busy: boolean;
  diceKey: number;
}

export function MonoBoard({
  routes,
  view,
  mySeatIndex,
  selectedTile,
  onSelectTile,
  onAction,
  busy,
  diceKey,
}: Props) {
  const map = monoGetMap(view.mapId);
  const activePlayer = view.players.find(p => p.seatIndex === (view.auction?.bidder ?? view.debt?.debtor ?? view.currentSeat));
  const { cam, viewport, handlers, focus, look, zoomIn, zoomOut, reset } = useMonoCamera();
  const [follow, setFollow] = useState(true);
  const [width, setWidth] = useState(0);
  const [moving, setMoving] = useState<{ seat: number; pos: number } | null>(null);
  const roll = [...view.events].reverse().find(e => e.kind === 'roll');
  const seen = useRef(view.seq);
  const rollSeq = roll?.seq;

  useLayoutEffect(() => {
    const el = viewport.current!;
    setWidth(el.clientWidth);
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, [viewport]);

  // Network maps open zoomed in, so each tile's lot has room for buildings and pawns; 「全图」 shows everything.
  const lotZoom = map.shape === 'network' && width ? Math.min(3.2, Math.max(1, Math.min(LOT_CELL_PX, width / 4.2) * map.cols / width)) : 1;
  const homeTile = map.nodes[view.players.find(p => p.seatIndex === (mySeatIndex ?? view.currentSeat))?.pos ?? map.start];
  const goHome = () => look(lotZoom, (homeTile.x + 0.5) / map.cols, (homeTile.y + 0.5) / map.rows);
  const opened = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!width || opened.current === map.id) return;
    opened.current = map.id;
    if (lotZoom > 1) goHome();
  }, [width, map.id]);

  useLayoutEffect(() => {
    if (!roll || roll.seq <= seen.current) return;
    seen.current = roll.seq;
    if (!roll.path?.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setMoving(null);
      return;
    }
    setMoving({ seat: roll.seat, pos: roll.from });
    const timers = roll.path.map((pos, i) => window.setTimeout(() => {
      setMoving({ seat: roll.seat, pos });
    }, (i + 1) * STEP_MS));
    timers.push(window.setTimeout(() => setMoving(null), (roll.path.length + 1) * STEP_MS));
    return () => timers.forEach(window.clearTimeout);
    // Socket snapshots recreate events even when the roll has not changed.
  }, [rollSeq]);

  useEffect(() => {
    if (!follow || !roll || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const node = map.nodes[moving?.pos ?? view.players.find(p => p.seatIndex === roll.seat)!.pos];
    focus((node.x + 0.5) / map.cols, (node.y + 0.5) / map.rows);
  }, [moving, follow, rollSeq, focus, map]);
  const routeEdges = new Set<string>();
  const reachable = new Set<number>();
  const candidates = new Set(routes.map(r => r.to));
  for (const { to: end, path } of routes) {
    let from = activePlayer!.pos;
    reachable.add(from);
    reachable.add(end);
    for (const to of path) {
      reachable.add(to);
      routeEdges.add(from + '-' + to);
      from = to;
    }
  }
  // Maps with a full art set draw painted plaques on a painted base map; the rest keep text tiles.
  const nanjing = mapPainted(map);
  const showName = cam.s > 1 && width * cam.s / map.cols >= 75;
  const compact = width * cam.s / map.cols < 45;

  return (
    <div className="mono-map" data-network={map.shape === 'network' || undefined} data-painted={nanjing || undefined}>
      <div className="mono-camera-controls" aria-label="地图镜头">
        <button type="button" onClick={zoomOut} disabled={cam.s <= 1} aria-label="缩小地图">−</button>
        <button type="button" onClick={zoomIn} disabled={cam.s >= 3.2} aria-label="放大地图">＋</button>
        {map.shape === 'network'
          ? <>
            <button type="button" onClick={reset} disabled={cam.s <= 1}>全图</button>
            <button type="button" onClick={goHome}>回到棋子</button>
          </>
          : <button type="button" onClick={reset}>复原</button>}
        <label><input type="checkbox" checked={follow} onChange={e => setFollow(e.target.checked)} /> 跟随棋子</label>
      </div>
      <div className="mono-viewport" ref={viewport} {...handlers} style={{ aspectRatio: nanjing ? `${map.cols} / ${map.rows}` : '1' }}>
      <div className="mono-board-grid" data-network={map.shape === 'network' || undefined} data-compact={compact || undefined}
        data-fog={(map.features?.fog && view.feat?.fog) || undefined} style={{
        '--mono-base': nanjing ? `url('/assets/monopoly/${map.id}/map-base.webp')` : undefined,
        aspectRatio: nanjing ? `${map.cols} / ${map.rows}` : undefined,
        width: `${cam.s * 100}%`, height: `${cam.s * 100}%`,
        transform: `translate(${-50 - cam.cx * 100}%, ${-50 - cam.cy * 100}%)`,
        gridTemplateColumns: `repeat(${map.cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${map.rows}, minmax(0, 1fr))` } as CSSProperties}>
      {map.shape === 'network' && <MapBackdrop map={map} paths={routes.length && view.phase === 'route' ? routeEdges : undefined}
        closed={monoClosedEdges(map, view.feat, view.round)}
        gate={map.features?.gate && { ...map.features.gate, open: monoGateOpen(view.round) }} />}
      {map.nodes.map((def) => {
        const st = view.tiles[def.index];
        const groupMeta = def.group ? map.groups[def.group] : null;
        const pawns = view.players.filter((p) => !p.bankrupt && (p.seatIndex === moving?.seat ? moving.pos : p.pos) === def.index);
        const isCurrentPos = pawns.some(p => p.seatIndex === activePlayer?.seatIndex);
        const ownerMeta = st?.owner !== null && st?.owner !== undefined
          ? MONO_SEAT_META[st.owner % MONO_SEAT_META.length]
          : null;
        const rent = monoCalcRent(map, view.tiles, def.index, view.lastDice ? view.lastDice[0] + view.lastDice[1] : 0);

        const network = map.shape === 'network';
        return (
          <Fragment key={def.index}>
          <button
            aria-label={candidates.has(def.index) ? '候选落点 · ' + def.name : def.name}
            data-candidate={candidates.has(def.index) || undefined}
            data-festival={monoFestivalMultiplier(map, view.feat, def.index) > 1 || undefined}
            data-dimmed={routes.length > 0 && !reachable.has(def.index) || undefined}
            title={nanjing ? def.name : undefined}
            data-side={def.side}
            type="button"
            onClick={() => {
              if (candidates.has(def.index)) {
                if (mySeatIndex === view.currentSeat && !busy) {
                  void onAction(view.phase === 'metro' ? { type: 'ride_metro', to: def.index } : { type: 'choose_route', to: def.index });
                }
              } else onSelectTile(def.index);
            }}
            style={{
              gridColumn: def.x + 1,
              gridRow: def.y + 1,
              ...(nanjing && {
                zIndex: def.y + 1,
                '--mono-deed': groupMeta?.color ?? 'transparent',
                '--mono-owner': ownerMeta?.color ?? 'transparent',
              }),
              borderBottomColor: !nanjing && ownerMeta ? ownerMeta.color : undefined,
              borderBottomWidth: !nanjing && ownerMeta ? '3px' : undefined,
            } as CSSProperties}
            className={`mono-tile cursor-pointer ${
              selectedTile === def.index ? 'mono-tile-selected' : ''
            } ${st?.mortgaged ? 'mono-tile-mortgaged' : ''} ${
              isCurrentPos ? 'ring-2 ring-[#F59E0B]/70' : ''
            }`}
          >
            <FeatureBadges map={map} view={view} tile={def.index} />
            {network && def.group && map.art?.emblems && <RegionEmblem map={map} group={def.group} className="mono-region-mark" />}
            {nanjing ? (
              <NanjingTile mapId={map.id} currency={map.currency} node={def} tile={st} seats={network ? [] : pawns.map(p => p.seatIndex)}
                activeSeat={view.phase === 'finished' ? undefined : activePlayer?.seatIndex}
                movingSeat={moving?.seat} showName={showName} />
            ) : (
              <>
                {groupMeta ? (
                  <div
                    className="mono-color-strip"
                    style={{ backgroundColor: groupMeta.color }}
                  >
                    {st?.houses >= 5 ? (
                      <HotelIcon size={10} />
                    ) : (
                      Array.from({ length: st?.houses ?? 0 }).map((_, idx) => (
                        <HouseIcon key={idx} size={8} />
                      ))
                    )}
                  </div>
                ) : (
                  <div className="mono-kind-badge pt-0.5 shrink-0 leading-none">
                    <TileBadge def={def} />
                  </div>
                )}

                <div className="mono-tile-label">
                  <span className="mono-tile-name">{def.name}</span>
                  {def.price ? (
                    <span
                      className="mono-tile-sub"
                      style={{ color: st?.mortgaged ? '#64748B' : ownerMeta ? ownerMeta.color : '#6E5F4E' }}
                    >
                      {st?.mortgaged ? '已押' : st?.owner !== null ? `${map.currency}${rent}` : `${map.currency}${def.price}`}
                    </span>
                  ) : def.kind === 'free' && view.config.freeParkingPot ? (
                    <span className="mono-tile-sub">{map.currency}{view.pot}</span>
                  ) : def.taxAmount ? (
                    <span className="mono-tile-sub text-[#B91C1C]">-{map.currency}{def.taxAmount}</span>
                  ) : null}
                </div>

                {!network && pawns.length > 0 && (
                  <div className="mono-legacy-pawns pb-0.5 flex items-center justify-center gap-0.5 px-0.5 shrink-0">
                    {pawns.map((p) => (
                      <span key={p.seatIndex} className="inline-flex items-center">
                        <PawnToken seatIndex={p.seatIndex} size={12} />
                      </span>
                    ))}
                  </div>
                )}
              </>
            )}
          </button>
          {network && <MonoLot map={map} idx={def.index} tile={st} seats={pawns.map(p => p.seatIndex)}
            activeSeat={view.phase === 'finished' ? undefined : activePlayer?.seatIndex} movingSeat={moving?.seat}
            ownerColor={ownerMeta?.color}
            style={{ gridColumn: def.x + 1, gridRow: def.y + 1, zIndex: 40 + def.y }} />}
          </Fragment>
        );
      })}

      {map.shape === 'loop' && <div className="mono-center-plaza">
        <img
          src={map.art?.center ?? '/assets/monopoly/board-center.webp'}
          alt="微缩城邦中央广场"
          className="absolute inset-0 w-full h-full object-cover opacity-88 pointer-events-none select-none"
        />
        <div className="relative h-full w-full p-2 sm:p-3.5 flex flex-col justify-between gap-1.5 bg-gradient-to-b from-[#FFFDF7]/78 via-[#FFFDF7]/48 to-[#FFFDF7]/84">
          {/* Top Row: Chance & Fate Decks + Turn Pill */}
          <div className="flex items-start justify-between gap-1.5">
            <div className="relative w-12 sm:w-20 shrink-0 rounded-lg overflow-hidden shadow-sm border border-amber-900/20">
              <img src="/assets/monopoly/card-chance.webp" alt="机会卡堆" className="w-full h-auto block" />
              <span className="absolute bottom-0.5 right-0.5 rounded bg-black/65 px-1 text-[9px] font-bold text-amber-100">
                机会 {view.chanceDeckCount}
              </span>
            </div>

            <div className="flex-1 min-w-0 flex flex-col items-center text-center gap-1 pt-0.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/92 border border-[#DFD2BC] px-2 sm:px-3 py-0.5 text-[10px] sm:text-xs font-bold text-[#2C241D] shadow-xs">
                第 {view.round} / {view.maxRounds} 回合
              </span>
              {view.lastDice && (
                <div className="flex items-center gap-1.5 pt-0.5">
                  <DiceCube key={`d1-${diceKey}`} value={view.lastDice[0]} size={28} rolling />
                  <DiceCube key={`d2-${diceKey}`} value={view.lastDice[1]} size={28} rolling />
                </div>
              )}
              {activePlayer && (
                <div className="inline-flex items-center gap-1 rounded-full bg-[#2C241D]/88 text-[#FFFBEB] px-2.5 py-0.5 text-[10px] sm:text-xs font-semibold max-w-full">
                  <PawnToken seatIndex={activePlayer.seatIndex} size={13} />
                  <span className="[overflow-wrap:anywhere]">{activePlayer.nickname}</span>
                  {view.lastDice && view.lastDice[0] === view.lastDice[1] && view.phase !== 'roll' && (
                    <span className="text-amber-300 font-bold">· 对子</span>
                  )}
                </div>
              )}
            </div>

            <div className="relative w-12 sm:w-20 shrink-0 rounded-lg overflow-hidden shadow-sm border border-indigo-950/25">
              <img src="/assets/monopoly/card-fate.webp" alt="命运卡堆" className="w-full h-auto block" />
              <span className="absolute bottom-0.5 right-0.5 rounded bg-black/65 px-1 text-[9px] font-bold text-indigo-100">
                命运 {view.fateDeckCount}
              </span>
            </div>
          </div>

          {/* Middle: Drawn Card Highlight if present */}
          {view.lastCard && (
            <div
              key={`${view.turnCount}-${view.lastCard.id}`}
              className="mono-card-reveal mx-auto w-full max-w-[330px] rounded-xl border border-[#DFD2BC] bg-white/94 px-2.5 py-1.5 shadow-sm flex items-center gap-2"
            >
              <img
                src={view.lastCard.deck === 'chance' ? '/assets/monopoly/card-chance.webp' : '/assets/monopoly/card-fate.webp'}
                alt=""
                className="w-10 sm:w-12 rounded-md shrink-0"
              />
              <div className="min-w-0 text-left">
                <div className="flex items-center gap-1">
                  <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${
                    view.lastCard.deck === 'chance' ? 'bg-amber-100 text-amber-900' : 'bg-indigo-100 text-indigo-900'
                  }`}>
                    {view.lastCard.deck === 'chance' ? '机会' : '命运'}
                  </span>
                  <span className="text-[11px] sm:text-xs font-bold text-[#2C241D]">{view.lastCard.title}</span>
                </div>
                <p className="text-[10px] sm:text-[11px] text-[#5C4F42] leading-snug mt-0.5 pg-rt-flat">
                  <MonoText text={view.lastCard.text} />
                </p>
              </div>
            </div>
          )}

        </div>
      </div>}
      </div>
      </div>
    </div>
  );
}
