/** Vector wood: a warm gradient with a stretched-noise grain, shared by the classic boards. */
export function WoodDefs({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={`${id}-wood`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#E9C58A" />
        <stop offset="0.45" stopColor="#DDB273" />
        <stop offset="1" stopColor="#C99A5B" />
      </linearGradient>
      <filter id={`${id}-grain`} x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.008 0.16" numOctaves="3" seed="7" result="noise" />
        <feColorMatrix
          in="noise"
          type="matrix"
          values="0 0 0 0 0.45  0 0 0 0 0.27  0 0 0 0 0.1  0 0 0 -1.4 0.9"
        />
      </filter>
      <radialGradient id={`${id}-glow`} cx="0.5" cy="0.45" r="0.75">
        <stop offset="0" stopColor="#FFF3D6" stopOpacity="0.35" />
        <stop offset="1" stopColor="#7A4A1C" stopOpacity="0.18" />
      </radialGradient>
      <radialGradient id={`${id}-black`} cx="0.36" cy="0.32" r="0.75">
        <stop offset="0" stopColor="#6B6B6B" />
        <stop offset="0.35" stopColor="#2A2A2A" />
        <stop offset="1" stopColor="#050505" />
      </radialGradient>
      <radialGradient id={`${id}-white`} cx="0.36" cy="0.32" r="0.8">
        <stop offset="0" stopColor="#FFFFFF" />
        <stop offset="0.6" stopColor="#F1EEE7" />
        <stop offset="1" stopColor="#C9C3B6" />
      </radialGradient>
      <radialGradient id={`${id}-piece`} cx="0.4" cy="0.35" r="0.8">
        <stop offset="0" stopColor="#FCEBC4" />
        <stop offset="0.7" stopColor="#EBCB8E" />
        <stop offset="1" stopColor="#C9985A" />
      </radialGradient>
    </defs>
  );
}

/** The board's wooden surface with grain and a soft light in the middle. */
export function WoodSurface({ id, width, height }: { id: string; width: number; height: number }) {
  return (
    <g>
      <rect x={0} y={0} width={width} height={height} rx={18} fill={`url(#${id}-wood)`} />
      <rect x={0} y={0} width={width} height={height} rx={18} filter={`url(#${id}-grain)`} opacity={0.55} />
      <rect x={0} y={0} width={width} height={height} rx={18} fill={`url(#${id}-glow)`} />
    </g>
  );
}

/** Nearest grid point to a pointer event on an SVG, in viewBox units; null when outside the grid. */
export function svgPoint(e: { clientX: number; clientY: number; currentTarget: SVGSVGElement }, vbW: number, vbH: number) {
  const rect = e.currentTarget.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * vbW,
    y: ((e.clientY - rect.top) / rect.height) * vbH,
  };
}
