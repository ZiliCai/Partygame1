import { useState } from 'react';
import { AV_ROLES, type AvRole } from '@partygame/shared';
import { RuleText, type RuleTerm } from '../RuleText';

function ArtOrSvg({
  src,
  alt,
  size,
  fallback,
  className = '',
}: {
  src: string;
  alt: string;
  size: number;
  fallback: React.ReactNode;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return <>{fallback}</>;
  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      draggable={false}
      onError={() => setFailed(true)}
      className={className}
      style={{ width: size, height: size, objectFit: 'contain', display: 'inline-block' }}
    />
  );
}

/** Embossed sapphire chalice token (Quest Success). */
export function TokenSuccess({ size = 24 }: { size?: number }) {
  return (
    <ArtOrSvg
      src="/assets/avalon/token-success.webp"
      alt="任务成功"
      size={size}
      fallback={
        <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
          <defs>
            <linearGradient id="av-suc-g" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#4f7cc4" />
              <stop offset="100%" stopColor="#1e3a66" />
            </linearGradient>
          </defs>
          <circle cx="20" cy="21" r="17" fill="rgba(0,0,0,0.22)" />
          <circle cx="20" cy="19" r="17" fill="url(#av-suc-g)" stroke="#e6c173" strokeWidth="2.4" />
          <path d="M13 12h14v4c0 4.5-3.2 7.5-7 8-3.8-.5-7-3.5-7-8v-4z" fill="#f7dc94" />
          <rect x="18.3" y="23" width="3.4" height="5" fill="#e5b85c" />
          <rect x="14.5" y="27.5" width="11" height="2.6" rx="1.2" fill="#f7dc94" />
          <path d="M15 13.5h3v4" stroke="#fff9e6" strokeWidth="1.4" strokeLinecap="round" fill="none" />
        </svg>
      }
    />
  );
}

/** Embossed crimson crossed-blades token (Quest Fail). */
export function TokenFail({ size = 24 }: { size?: number }) {
  return (
    <ArtOrSvg
      src="/assets/avalon/token-fail.webp"
      alt="任务失败"
      size={size}
      fallback={
        <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
          <defs>
            <linearGradient id="av-fail-g" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#c94041" />
              <stop offset="100%" stopColor="#6c1415" />
            </linearGradient>
          </defs>
          <circle cx="20" cy="21" r="17" fill="rgba(0,0,0,0.22)" />
          <circle cx="20" cy="19" r="17" fill="url(#av-fail-g)" stroke="#d9a09f" strokeWidth="2.4" />
          <path d="M12 11l16 16M28 11L12 27" stroke="#fde8e8" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M12 11l16 16" stroke="#f5b7b1" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      }
    />
  );
}

/** Golden round-table leader crown token. */
export function TokenCrown({ size = 22 }: { size?: number }) {
  return (
    <ArtOrSvg
      src="/assets/avalon/token-crown.webp"
      alt="队长"
      size={size}
      fallback={
        <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
          <ellipse cx="18" cy="29" rx="11" ry="2.5" fill="rgba(0,0,0,0.22)" />
          <path
            d="M6 25L9 11l6 6 3-9 3 9 6-6 3 14z"
            fill="#eab64d"
            stroke="#8a5a10"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M9 22h18" stroke="#fff3c4" strokeWidth="2" strokeLinecap="round" />
          <circle cx="18" cy="8" r="2.2" fill="#fff3c4" stroke="#8a5a10" strokeWidth="1" />
        </svg>
      }
    />
  );
}

/** Silver-blue Lady of the Lake mirror medallion. */
export function TokenLady({ size = 22 }: { size?: number }) {
  return (
    <ArtOrSvg
      src="/assets/avalon/token-lady.webp"
      alt="湖中仙女"
      size={size}
      fallback={
        <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="18" cy="19" r="14" fill="rgba(0,0,0,0.2)" />
          <circle cx="18" cy="17.5" r="14" fill="#327fa8" stroke="#c8e6f5" strokeWidth="2.2" />
          <path d="M18 7v17M14 14h8" stroke="#f0f9ff" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M10 23c2.5-1.6 5.5-1.6 8 0s5.5 1.6 8 0" stroke="#bae6fd" strokeWidth="1.6" fill="none" />
        </svg>
      }
    />
  );
}

/** Ivory Approve seal. */
export function TokenApprove({ size = 20 }: { size?: number }) {
  return (
    <ArtOrSvg
      src="/assets/avalon/token-approve.webp"
      alt="赞成"
      size={size}
      fallback={
        <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
          <circle cx="16" cy="16" r="13.5" fill="#fef3c7" stroke="#d99a26" strokeWidth="2.2" />
          <path d="M10 16.5l4 4 8.5-9" fill="none" stroke="#92400e" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      }
    />
  );
}

/** Obsidian Reject seal. */
export function TokenReject({ size = 20 }: { size?: number }) {
  return (
    <ArtOrSvg
      src="/assets/avalon/token-reject.webp"
      alt="反对"
      size={size}
      fallback={
        <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
          <circle cx="16" cy="16" r="13.5" fill="#334155" stroke="#94a3b8" strokeWidth="2.2" />
          <path d="M11 11l10 10M21 11L11 21" stroke="#f1f5f9" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      }
    />
  );
}

/** Role card artwork thumbnail or full portrait with graceful parchment fallback. */
export function RolePortrait({
  role,
  size = 44,
  rounded = true,
}: {
  role: AvRole;
  size?: number;
  rounded?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const meta = AV_ROLES[role];
  const isGood = meta.faction === 'good';

  if (failed) {
    return (
      <span
        className={`inline-flex items-center justify-center font-black av-serif shrink-0 ${rounded ? 'rounded-xl' : ''}`}
        style={{
          width: size,
          height: size,
          background: isGood
            ? 'linear-gradient(155deg, #3b63a3, #1d355d)'
            : 'linear-gradient(155deg, #b83738, #6b1516)',
          color: '#fff8e7',
          fontSize: Math.max(12, Math.round(size * 0.42)),
          border: '1.5px solid #d9b061',
        }}
      >
        {meta.name.slice(0, 1)}
      </span>
    );
  }

  return (
    <img
      src={meta.art}
      alt={meta.name}
      draggable={false}
      onError={() => setFailed(true)}
      className={`object-cover object-top shrink-0 ${rounded ? 'rounded-xl' : ''}`}
      style={{
        width: size,
        height: size,
        border: `1.5px solid ${isGood ? '#7ea0d4' : '#d68a8b'}`,
      }}
    />
  );
}


/** Role names and sides in identity / vision text: red side red, blue side blue (RuleText). */
const avImg = (n: string) => <img src={`/assets/avalon/${n}.webp`} alt="" draggable={false} style={{ borderRadius: '50%', objectFit: 'cover' }} />;
export const AV_TERMS: readonly RuleTerm[] = [
  ...(Object.keys(AV_ROLES) as AvRole[]).map((r): RuleTerm => ({
    match: AV_ROLES[r].name,
    icon: avImg(`role-${r}`),
    bg: AV_ROLES[r].faction === 'evil' ? '#fde2e2' : '#dde8fb',
    fg: AV_ROLES[r].faction === 'evil' ? '#991b1b' : '#1e3a8a',
  })),
  { match: '红方', bg: '#b91c1c', fg: '#fff' },
  { match: '蓝方', bg: '#1d4ed8', fg: '#fff' },
  { match: '任务', bg: '#efe6d3', fg: '#5a4526' },
];
export const AvText = ({ text }: { text: string }) => <RuleText text={text} terms={AV_TERMS} />;
