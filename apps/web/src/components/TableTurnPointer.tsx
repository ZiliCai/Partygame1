import { useRef, type CSSProperties } from 'react';
import './TableTurnPointer.css';

export interface TablePoint {
  x: number;
  y: number;
}

interface Props {
  active: boolean;
  /** Target seat coordinates (%) on the 5:3 desktop horizontal table */
  desktopTarget: TablePoint | null;
  /** Target seat coordinates (%) on the 3:4 mobile vertical table */
  mobileTarget: TablePoint | null;
  /** Center of the pointer orbit on 5:3 desktop table */
  desktopCenter?: TablePoint;
  /** Center of the pointer orbit on 3:4 mobile table */
  mobileCenter?: TablePoint;
  /** Orbit ellipse radii (%) on 5:3 desktop table */
  desktopRadii?: TablePoint;
  /** Orbit ellipse radii (%) on 3:4 mobile table */
  mobileRadii?: TablePoint;
  /** Accessible label describing who is acting */
  label?: string;
}

function computeOrbit(
  target: TablePoint,
  center: TablePoint,
  radii: TablePoint,
  aspectW: number,
  aspectH: number,
) {
  const dxPct = target.x - center.x;
  const dyPct = target.y - center.y;
  const dxPx = dxPct * aspectW;
  const dyPx = dyPct * aspectH;
  const len = Math.hypot(dxPx, dyPx) || 1;
  // Unit vector in visual pixel space -> project onto visual ellipse -> convert back to %
  const ux = dxPx / len;
  const uy = dyPx / len;
  const px = center.x + ux * radii.x;
  const py = center.y + uy * radii.y;
  // Asset points straight UP (12 o'clock) at 0deg
  const angleDeg = (Math.atan2(dxPx, -dyPx) * 180) / Math.PI;
  return { px, py, angleDeg };
}

function shortestAngle(prev: number | null, raw: number): number {
  if (prev === null) return raw;
  const delta = ((((raw - prev) % 360) + 540) % 360) - 180;
  return prev + delta;
}

/**
 * Shared antique-brass turn indicator orbiting the inner gold felt rail and
 * pointing smoothly toward whichever player is currently acting.
 */
export function TableTurnPointer({
  active,
  desktopTarget,
  mobileTarget,
  desktopCenter = { x: 50, y: 44 },
  mobileCenter = { x: 50, y: 45 },
  desktopRadii = { x: 25, y: 23 },
  mobileRadii = { x: 25.5, y: 22.5 },
  label,
}: Props) {
  const prevDeskAngleRef = useRef<number | null>(null);
  const prevMobAngleRef = useRef<number | null>(null);

  if (!active || !desktopTarget || !mobileTarget) {
    return null;
  }

  const desk = computeOrbit(desktopTarget, desktopCenter, desktopRadii, 5, 3);
  const mob = computeOrbit(mobileTarget, mobileCenter, mobileRadii, 1, 1.15);

  const deskAngle = shortestAngle(prevDeskAngleRef.current, desk.angleDeg);
  const mobAngle = shortestAngle(prevMobAngleRef.current, mob.angleDeg);
  prevDeskAngleRef.current = deskAngle;
  prevMobAngleRef.current = mobAngle;

  return (
    <div
      className="pg-turn-pointer"
      role="status"
      aria-label={label ?? '当前行动指示'}
      style={
        {
          '--tp-dx': `${desk.px.toFixed(2)}%`,
          '--tp-dy': `${desk.py.toFixed(2)}%`,
          '--tp-da': `${deskAngle.toFixed(1)}deg`,
          '--tp-mx': `${mob.px.toFixed(2)}%`,
          '--tp-my': `${mob.py.toFixed(2)}%`,
          '--tp-ma': `${mobAngle.toFixed(1)}deg`,
        } as CSSProperties
      }
    >
      <span className="pg-turn-pointer-bob" aria-hidden="true">
        <img
          src="/assets/common/turn-pointer.webp"
          srcSet="/assets/common/turn-pointer.webp 1x, /assets/common/turn-pointer@2x.webp 2x"
          alt=""
          draggable={false}
          className="pg-turn-pointer-img"
        />
      </span>
    </div>
  );
}
