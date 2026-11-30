import type { MonoMapDef } from '@partygame/shared';

// The island loop runs from Piraeus through Rhodes, returning to the mainland at the bay market.
function isFerry(from: number, to: number) {
  return to === 30 || (from >= 30 && from <= 39) || (from >= 13 && from <= 16) || from === 23;
}

export interface MapGate { from: number; to: number; name: string; open: boolean }

export function MapRoads({ map, paths, closed }: { map: MonoMapDef; paths?: Set<string>; closed?: [number, number][] }) {
  const incoming = map.nodes.map(() => 0);
  for (const n of map.nodes) for (const to of n.next) incoming[to]++;
  return <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    {map.nodes.flatMap(n => n.next.map(to => {
      const end = map.nodes[to];
      const key = n.index + '-' + to;
      const x = n.x + .5, y = n.y + .5;
      const dx = end.x - n.x, dy = end.y - n.y;
      const line = { x1: x, y1: y, x2: x + dx, y2: y + dy };
      if (map.shape === 'loop') return <line key={key} {...line} stroke="#796850" strokeWidth=".1" />;
      const fork = n.next.length > 1;
      const merge = incoming[to] > 1;
      const lit = paths?.has(key);
      // A closed edge (shut gate, gale) stays visible but greyed, so players see why the route is gone.
      if (closed?.some(([a, b]) => a === n.index && b === to)) return <g key={key} data-route-edge={key} data-closed="">
        <line {...line} stroke="#8d877b" strokeOpacity=".55" strokeWidth=".2" />
        <line {...line} stroke="#d9d2c3" strokeWidth=".09" strokeDasharray=".07 .08" />
      </g>;
      const water = map.id === 'greece' && isFerry(n.index, to);
      const greek = map.id === 'greece';
      const shoulder = lit ? '#95501b' : greek ? '#9b9787' : '#8c765d';
      const stone = lit ? '#ffd56a' : greek ? '#f9f3dc' : '#d8c6a7';
      return <g key={key} data-route-edge={key} opacity={paths && !lit ? .24 : 1}>
        <line {...line} stroke={water && !lit ? '#a6d1d4' : shoulder} strokeWidth=".24" />
        {water
          ? <line {...line} stroke={lit ? stone : '#377887'} strokeWidth=".105" strokeDasharray=".13 .12" />
          : <>
            <line {...line} stroke={stone} strokeWidth=".18" />
            <line {...line} stroke={shoulder} strokeOpacity=".6" strokeWidth=".17" strokeDasharray=".012 .16" strokeLinecap="butt" />
          </>}
        <g transform={`translate(${x + dx / 2} ${y + dy / 2}) rotate(${Math.atan2(dy, dx) * 180 / Math.PI})`}>
          <path d={fork ? 'M-.072,-.10 L.045,0 L-.072,.10' : 'M-.055,-.066 L.02,0 L-.055,.066'}
            stroke={fork || lit ? '#783c12' : water ? '#174f61' : '#71604e'} strokeWidth={fork ? .052 : .032} />
          {merge && <path d="M.01,-.066 L.085,0 L.01,.066" stroke={lit ? '#783c12' : '#71604e'} strokeWidth=".032" />}
        </g>
      </g>;
    }))}
  </g>;
}

/** A small gatehouse on the gate edge; the arch is dark when open and barred when closed. */
function GateMark({ map, gate }: { map: MonoMapDef; gate: MapGate }) {
  const a = map.nodes[gate.from], b = map.nodes[gate.to];
  const x = (a.x + b.x) / 2 + .5, y = (a.y + b.y) / 2 + .5;
  return <g transform={`translate(${x} ${y})`} data-gate={gate.open ? 'open' : 'closed'}>
    <title>{gate.name}{gate.open ? '开' : '关'}</title>
    <ellipse cx="0" cy=".2" rx=".3" ry=".07" fill="#3d2f1f" opacity=".25" />
    <path d="M-.26,.18 V-.12 H.26 V.18 Z" fill="#b9a487" stroke="#5b4630" strokeWidth=".018" />
    <path d="M-.3,-.12 L0,-.27 L.3,-.12 Z" fill="#59707a" stroke="#3f4f55" strokeWidth=".016" />
    <path d="M-.1,.18 V.02 A.1,.1 0 0 1 .1,.02 V.18 Z" fill={gate.open ? '#3a2a1b' : '#7d6b55'} />
    {!gate.open && <g stroke="#2f2418" strokeWidth=".018">
      {[-.06, 0, .06].map(dx => <line key={dx} x1={dx} y1={-.06} x2={dx} y2={.18} />)}
      <line x1="-.1" y1=".06" x2=".1" y2=".06" />
    </g>}
  </g>;
}

export function MapBackdrop({ map, paths, closed, gate }: {
  map: MonoMapDef; paths?: Set<string>; closed?: [number, number][]; gate?: MapGate;
}) {
  const nanjing = Boolean(map.art?.painted);
  return <svg className="mono-map-backdrop" viewBox={`0 0 ${map.cols} ${map.rows}`} preserveAspectRatio="none" aria-hidden="true">
    {map.regions.map(r => <g key={r.name} fill={r.color}>
      {r.nodes.map(i => <rect key={i} x={map.nodes[i].x - .06} y={map.nodes[i].y - .06} width="1.12" height="1.12" rx=".25" opacity={nanjing ? .055 : .14} />)}
      {/* Region emblem beside the name; an <image> that fails to load simply draws nothing. */}
      {(() => {
        const group = Object.keys(map.groups).find(g => map.groups[g].name === r.name);
        const w = r.name.length * .21;
        return group && map.art?.emblems && <image href={`/assets/monopoly/${map.id}/region-${group}.webp`}
          x={r.labelX + .5 - w / 2 - .4} y={r.labelY + .27} width=".36" height=".36" />;
      })()}
      <text x={r.labelX + .5} y={r.labelY + .57} textAnchor="middle" fill="#503c2a" fontSize=".21" fontWeight="700"
        style={{ paintOrder: 'stroke', stroke: '#f2e8cf', strokeWidth: .045, fontFamily: "'Songti SC', STSong, serif" }}>{r.name}</text>
    </g>)}
    <MapRoads map={map} paths={paths} closed={closed} />
    {gate && <GateMark map={map} gate={gate} />}
    {nanjing && <g fill="#c6b397" stroke="#90785d" strokeWidth=".018">
      {map.nodes.map(n => <rect key={n.index} x={n.x + .22} y={n.y + .77} width=".56" height=".07" rx=".03" />)}
    </g>}
  </svg>;
}
