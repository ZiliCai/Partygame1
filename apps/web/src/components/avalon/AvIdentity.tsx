import { useEffect, useRef, useState } from 'react';
import { Eye } from 'lucide-react';
import { AV_ROLES, type AvView } from '@partygame/shared';
import { AvText } from './AvPieces';

const CARD_BACK = '/assets/avalon/card-back.webp';

const calm = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Face of a role card: portrait art with the name set into the blank parchment band. */
function RoleFace({ view }: { view: AvView }) {
  const vision = view.myVision;
  if (!vision) return null;
  const meta = AV_ROLES[vision.role];
  return (
    <div className="av-card-face av-card-front" data-faction={vision.faction}>
      <img src={meta.art} alt={meta.name} draggable={false} />
      <span className="av-card-name">{meta.name}</span>
    </div>
  );
}

/**
 * The player's own identity card, kept face down in the dock.
 * Hold to peek (also reveals night-vision marks on the table); a quick tap opens the details.
 */
export function AvRoleCard({
  view,
  faceUp,
  onPeekChange,
  onOpenDetails,
}: {
  view: AvView;
  faceUp: boolean;
  onPeekChange: (peeking: boolean) => void;
  onOpenDetails: () => void;
}) {
  const [peek, setPeek] = useState(false);
  const downAt = useRef(0);
  const holdTimer = useRef<number | null>(null);

  const stopHold = () => {
    if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
  };
  useEffect(() => stopHold, []);

  const release = (open: boolean) => {
    stopHold();
    if (peek) {
      setPeek(false);
      onPeekChange(false);
    } else if (open && Date.now() - downAt.current < 300) {
      onOpenDetails();
    }
  };

  const shown = faceUp || peek;
  return (
    <div className="av-rc-wrap">
      <button
        type="button"
        className="av-rc"
        data-shown={shown || undefined}
        aria-label="你的身份牌：按住翻看，轻点查看详情"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          downAt.current = Date.now();
          stopHold();
          holdTimer.current = window.setTimeout(() => {
            setPeek(true);
            onPeekChange(true);
          }, 180);
        }}
        onPointerUp={() => release(true)}
        onPointerCancel={() => release(false)}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenDetails();
          }
        }}
      >
        <span className="av-rc-inner">
          <span className="av-card-face av-card-back">
            <img src={CARD_BACK} alt="" draggable={false} />
          </span>
          <RoleFace view={view} />
        </span>
      </button>
      {!faceUp && (
        <span className="av-rc-hint">
          <Eye className="w-3 h-3" />
          按住看
        </span>
      )}
    </div>
  );
}

/**
 * Opening ritual: a fan of face-down cards, the player draws one, it flips to reveal the role
 * and night vision, then gets tucked away into the dock.
 */
export function AvRoleDeal({
  view,
  mySeatIndex,
  onDone,
}: {
  view: AvView;
  mySeatIndex: number;
  onDone: (from: DOMRect | null) => void;
}) {
  const vision = view.myVision;
  const n = view.order.length;
  const [stage, setStage] = useState<'pick' | 'rise' | 'flip'>('pick');
  const [picked, setPicked] = useState<number | null>(null);
  const bigRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (stage !== 'rise') return;
    const t = window.setTimeout(() => setStage('flip'), calm() ? 0 : 520);
    return () => window.clearTimeout(t);
  }, [stage]);

  if (!vision) return null;
  const meta = AV_ROLES[vision.role];
  const known = Object.entries(vision.known).map(([seatStr, tag]) => {
    const seat = Number(seatStr);
    const p = view.players.find((pl) => pl.seatIndex === seat);
    return { seat, name: seat === mySeatIndex ? '你' : (p?.nickname ?? ''), tag };
  });

  const pick = (i: number) => {
    if (stage !== 'pick') return;
    setPicked(i);
    setStage('rise');
  };

  return (
    <div className="av-deal" role="dialog" aria-label="抽取身份">
      <div className="av-deal-head">
        <p className="av-deal-title av-serif">
          {stage === 'flip' ? (vision.faction === 'good' ? '你是亚瑟的忠臣' : '你是莫德雷德的爪牙') : '抽取你的身份'}
        </p>
        <p className="av-deal-sub">
          {stage === 'pick' ? `桌上 ${n} 张身份牌，点任意一张` : stage === 'rise' ? '翻开看看…' : '记住它，别让别人看到'}
        </p>
      </div>

      <div className="av-deal-stage">
        <div className="av-deal-fan" data-gone={stage !== 'pick' || undefined}>
          {Array.from({ length: n }, (_, i) => {
            const mid = (n - 1) / 2;
            const angle = (i - mid) * (n > 7 ? 7 : 9);
            return (
              <button
                key={i}
                type="button"
                className="av-deal-card"
                data-picked={picked === i || undefined}
                style={{
                  transform: `rotate(${angle}deg) translateY(${Math.abs(i - mid) * 4}px)`,
                  animationDelay: `${i * 60}ms`,
                }}
                onClick={() => pick(i)}
                aria-label={`抽第 ${i + 1} 张`}
              >
                <img src={CARD_BACK} alt="" draggable={false} />
              </button>
            );
          })}
        </div>

        {stage !== 'pick' && (
          <div ref={bigRef} className="av-deal-big" data-flipped={stage === 'flip' || undefined}>
            <span className="av-rc-inner">
              <span className="av-card-face av-card-back">
                <img src={CARD_BACK} alt="" draggable={false} />
              </span>
              <RoleFace view={view} />
            </span>
          </div>
        )}
      </div>

      <div className="av-deal-info" data-show={stage === 'flip' || undefined}>
        <p className="av-deal-role av-serif" data-faction={vision.faction}>
          {meta.name}
          <span>{vision.faction === 'good' ? '蓝方' : '红方'}</span>
        </p>
        <p className="av-deal-desc"><AvText text={meta.shortDesc} /></p>
        <div className="av-deal-vision" data-faction={vision.faction}>
          <p className="font-extrabold">
            <Eye className="w-3.5 h-3.5 mr-1" />
            夜里你看到
          </p>
          <p><AvText text={vision.summary} /></p>
          {known.length > 0 && (
            <div className="flex flex-wrap justify-center gap-1.5 mt-1.5">
              {known.map((k) => (
                <span key={k.seat} className="av-deal-chip" data-tag={k.tag}>
                  {k.seat + 1}号 {k.name} · {k.tag === 'evil' ? '红方' : '梅林候选'}
                </span>
              ))}
            </div>
          )}
        </div>
        <button
          type="button"
          className="av-btn av-btn-gold w-full"
          disabled={stage !== 'flip'}
          onClick={() => onDone(bigRef.current?.getBoundingClientRect() ?? null)}
        >
          收好身份牌，入座
        </button>
      </div>
    </div>
  );
}
