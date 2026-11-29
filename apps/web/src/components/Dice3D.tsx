import { useLayoutEffect, useRef, useState } from 'react';
import { DICE_IMPACTS, DICE_ROLL_MS } from '../lib/ludoAnimation';

interface Dice3DProps {
  /** Face that ends up on top. */
  value: number | null;
  /** Increments once per roll; each change plays a new drop-and-roll. */
  rollKey: number;
  size?: number;
  /** Current player's color (ready ring). */
  accent?: string;
  /** Tapping rolls the dice. */
  canRoll?: boolean;
  /** Roll requested, waiting for the server's result: the dice is held up and shaken. */
  pending?: boolean;
  onRoll?: () => void;
}

/** Pip positions on a 3x3 grid (0..8, row-major). */
const PIPS: Record<number, number[]> = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

/** Where each face sits on the cube. Opposite faces sum to 7. */
const FACES: Array<{ value: number; transform: (h: number) => string }> = [
  { value: 1, transform: (h) => `translateZ(${h}px)` },
  { value: 6, transform: (h) => `rotateY(180deg) translateZ(${h}px)` },
  { value: 3, transform: (h) => `rotateY(90deg) translateZ(${h}px)` },
  { value: 4, transform: (h) => `rotateY(-90deg) translateZ(${h}px)` },
  { value: 2, transform: (h) => `rotateX(90deg) translateZ(${h}px)` },
  { value: 5, transform: (h) => `rotateX(-90deg) translateZ(${h}px)` },
];

/**
 * Cube rotation that turns each value's face toward the camera. The board is seen from
 * straight above, so "facing the camera" is "facing up".
 */
const FACE_UP: Record<number, { x: number; y: number }> = {
  1: { x: 0, y: 0 },
  6: { x: 0, y: 180 },
  3: { x: 0, y: -90 },
  4: { x: 0, y: 90 },
  2: { x: -90, y: 0 },
  5: { x: 90, y: 0 },
};

/** Slight camera tilt: the top face stays clearly readable, two sides peek out for depth. */
const CAMERA = 'rotateX(-12deg) rotateY(10deg)';

interface Pose {
  x: number;
  y: number;
  z: number;
}

const cubeTransform = (p: Pose) =>
  `${CAMERA} rotateZ(${p.z}deg) rotateX(${p.x}deg) rotateY(${p.y}deg)`;

/** Fractions of the roll at which the dice hits the board (shared with the sound cues). */
const [IMPACT_1, IMPACT_2, IMPACT_3] = DICE_IMPACTS;
/** Fraction of the roll at which it stops rolling (then a small wobble). */
const ROLL_STOP = 0.88;

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Keyframes for one throw: dropped from above (big + faint shadow), two bounces,
 * then it rolls a little way across the board, slows down and settles face-up.
 */
function buildThrow(size: number, rest: Pose) {
  const N = 40;
  const theta = Math.random() * Math.PI * 2;
  const ux = Math.cos(theta);
  const uy = Math.sin(theta);
  const travel = size * 1.25; // how far it rolls after landing
  const H = size * 2.4; // drop height
  const spins = 2 + Math.floor(Math.random() * 2);
  const spinX = -uy * 360 * spins + (Math.random() - 0.5) * 120;
  const spinY = ux * 360 * spins + (Math.random() - 0.5) * 120;
  const spinZ = (Math.random() < 0.5 ? -1 : 1) * (180 + Math.random() * 180);

  const body: Keyframe[] = [];
  const shadow: Keyframe[] = [];
  const cube: Keyframe[] = [];

  for (let i = 0; i <= N; i++) {
    const t = i / N;

    // Height above the board: falling, then two shrinking bounces
    let h = 0;
    if (t < IMPACT_1) h = H * (1 - (t / IMPACT_1) ** 2);
    else if (t < IMPACT_2) {
      const u = (t - IMPACT_1) / (IMPACT_2 - IMPACT_1);
      h = H * 0.2 * 4 * u * (1 - u);
    } else if (t < IMPACT_3) {
      const u = (t - IMPACT_2) / (IMPACT_3 - IMPACT_2);
      h = H * 0.06 * 4 * u * (1 - u);
    }

    // Ground position: slides in along the throw direction and slows to a stop
    const g = 1 - (1 - Math.min(t / ROLL_STOP, 1)) ** 2.4;
    const gx = -ux * travel * (1 - g);
    const gy = -uy * travel * (1 - g);

    // Higher = closer to the camera = bigger, and drawn a little "up" on screen
    const scale = 1 + (h / size) * 0.3;
    body.push({
      offset: t,
      transform: `translate(${gx}px, ${gy - h * 0.35}px) scale(${scale})`,
    });
    shadow.push({
      offset: t,
      transform: `translate(${gx}px, ${gy}px) scale(${Math.max(0.35, 1 - (h / H) * 0.65)})`,
      opacity: 0.3 * (1 - (h / H) * 0.75),
    });

    // Spin slows down as it rolls; a small wobble once it stops
    const e = 1 - (1 - Math.min(t / ROLL_STOP, 1)) ** 2.2;
    let wobble = 0;
    if (t > ROLL_STOP) {
      const u = (t - ROLL_STOP) / (1 - ROLL_STOP);
      wobble = 7 * Math.sin(u * Math.PI * 2) * (1 - u);
    }
    cube.push({
      offset: t,
      transform: cubeTransform({
        x: rest.x + spinX * (1 - e) + wobble,
        y: rest.y + spinY * (1 - e) - wobble * 0.6,
        z: rest.z + spinZ * (1 - e),
      }),
    });
  }
  return { body, shadow, cube };
}

export function Dice3D({ value, rollKey, size = 52, accent = '#D97706', canRoll, pending, onRoll }: Dice3DProps) {
  const half = size / 2;
  const box = size * 1.6;
  const bodyRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const cubeRef = useRef<HTMLDivElement>(null);
  const animsRef = useRef<Animation[]>([]);
  const lastRollKey = useRef(rollKey);
  const [rest, setRest] = useState<Pose>(() => ({ ...FACE_UP[value ?? 1], z: -8 }));
  const [throwing, setThrowing] = useState(false);

  // Without a new roll, simply show the current value face-up (first load, reconnect).
  useLayoutEffect(() => {
    if (rollKey !== lastRollKey.current || !value) return;
    setRest((r) => ({ ...FACE_UP[value], z: r.z }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  // New roll: drop the dice and roll it to the result.
  useLayoutEffect(() => {
    if (rollKey === lastRollKey.current) return;
    lastRollKey.current = rollKey;
    const finalPose: Pose = { ...FACE_UP[value ?? 1], z: Math.round((Math.random() - 0.5) * 50) };
    setRest(finalPose);

    for (const a of animsRef.current) a.cancel();
    animsRef.current = [];
    if (prefersReducedMotion() || !bodyRef.current || !shadowRef.current || !cubeRef.current) return;

    const { body, shadow, cube } = buildThrow(size, finalPose);
    const opts: KeyframeAnimationOptions = { duration: DICE_ROLL_MS, easing: 'linear' };
    const anims = [
      bodyRef.current.animate(body, opts),
      shadowRef.current.animate(shadow, opts),
      cubeRef.current.animate(cube, opts),
    ];
    animsRef.current = anims;
    setThrowing(true);
    anims[2].onfinish = () => setThrowing(false);
    anims[2].oncancel = () => setThrowing(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rollKey]);

  const clickable = Boolean(canRoll && onRoll) && !pending && !throwing;
  const held = Boolean(pending) && !throwing;

  return (
    <button
      type="button"
      onClick={clickable ? onRoll : undefined}
      disabled={!clickable}
      aria-label={clickable ? '掷骰子' : value ? `骰子 ${value} 点` : '骰子'}
      className={`press-no-filter relative shrink-0 rounded-full flex items-center justify-center ${
        clickable ? 'cursor-pointer active:scale-95' : 'cursor-default'
      } transition-transform`}
      style={{ width: box, height: box }}
    >
      {clickable && (
        <span
          className="absolute rounded-full animate-dice-ready"
          style={{ inset: size * 0.1, border: `3px solid ${accent}`, background: `${accent}22` }}
        />
      )}

      {/* Ground shadow */}
      <div
        ref={shadowRef}
        className="absolute rounded-[50%] bg-[#1F160C] pointer-events-none"
        style={{
          width: size * 0.98,
          height: size * 0.98,
          filter: `blur(${Math.max(2, size * 0.08)}px)`,
          opacity: held ? 0.12 : 0.3,
          transform: held ? 'translate(0, 0) scale(0.6)' : 'translate(0, 0) scale(1)',
          transition: 'transform 0.25s ease-out, opacity 0.25s',
        }}
      />

      {/* Dice body (position / height) */}
      <div
        ref={bodyRef}
        className="relative pointer-events-none"
        style={{
          width: size,
          height: size,
          perspective: size * 6,
          transform: held ? `translate(0, ${-size * 0.45}px) scale(1.3)` : 'translate(0, 0) scale(1)',
          transition: 'transform 0.25s ease-out',
        }}
      >
        <div className={held ? 'dice-shake' : undefined} style={{ width: size, height: size, transformStyle: 'preserve-3d' }}>
          <div
            ref={cubeRef}
            className="dice-cube"
            style={{ width: size, height: size, transform: cubeTransform(rest) }}
          >
            {FACES.map((f) => (
              <div
                key={f.value}
                className="dice-face"
                style={{ width: size, height: size, transform: f.transform(half) }}
              >
                {Array.from({ length: 9 }, (_, i) => (
                  <span key={i} className="flex items-center justify-center">
                    {PIPS[f.value].includes(i) && (
                      <span
                        className="dice-pip"
                        style={{
                          width: f.value === 1 ? size * 0.26 : size * 0.17,
                          height: f.value === 1 ? size * 0.26 : size * 0.17,
                          background: f.value === 1 || f.value === 4 ? '#D7263D' : '#2C241D',
                        }}
                      />
                    )}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </button>
  );
}
