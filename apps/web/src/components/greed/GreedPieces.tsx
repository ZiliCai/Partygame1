import type { GreedHazardKind } from '@partygame/shared';

interface IconProps {
  size?: number;
  className?: string;
}

/** 3D-shaded turquoise gem with highlight facet and drop shadow. */
export function GemIcon({ size = 16, className = '' }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <ellipse cx="12" cy="21" rx="7" ry="1.8" fill="rgba(15, 23, 42, 0.22)" />
      <polygon points="7,4 17,4 21,9.5 12,20 3,9.5" fill="#0F766E" />
      <polygon points="7,4 17,4 15.5,9.5 8.5,9.5" fill="#5EEAD4" />
      <polygon points="3,9.5 8.5,9.5 12,20" fill="#14B8A6" />
      <polygon points="21,9.5 15.5,9.5 12,20" fill="#115E59" />
      <polygon points="8.5,9.5 15.5,9.5 12,20" fill="#2DD4BF" />
      <polygon points="9.2,5.2 13,5.2 11,8.2 8.8,8.2" fill="#CCFBF1" opacity="0.85" />
    </svg>
  );
}

/** 3D-shaded treasure chest for banked gems. */
export function ChestIcon({ size = 16, className = '' }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <ellipse cx="12" cy="21" rx="8.5" ry="1.7" fill="rgba(45, 22, 6, 0.25)" />
      <rect x="3.5" y="10" width="17" height="9.5" rx="2" fill="#78350F" />
      <rect x="4.5" y="10.5" width="15" height="8" rx="1.5" fill="#92400E" />
      <path d="M3.5 10 C3.5 6.2 6.8 4.8 12 4.8 C17.2 4.8 20.5 6.2 20.5 10 Z" fill="#B45309" />
      <path d="M5 9.2 C5.4 6.8 8 5.6 12 5.6 C16 5.6 18.4 6.8 19 9.2 Z" fill="#D97706" />
      <rect x="6" y="6" width="2" height="13" fill="#F59E0B" />
      <rect x="16" y="6" width="2" height="13" fill="#D97706" />
      <rect x="3.5" y="9.5" width="17" height="2" fill="#FBBF24" />
      <rect x="10.2" y="9" width="3.6" height="4.4" rx="0.9" fill="#FEF3C7" stroke="#92400E" strokeWidth="1" />
    </svg>
  );
}

function PaintedIcon({ src, size, className }: { src: string; size: number; className: string }) {
  return (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      draggable={false}
      aria-hidden="true"
      className={`greed-painted-icon ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

/** Painted bronze torch (art: reviews/greed-art-v2). */
export function TorchIcon({ size = 18, className = '' }: IconProps) {
  return <PaintedIcon src="/assets/greed/icon-explore.webp" size={size} className={className} />;
}

/** Painted basecamp tent with campfire. */
export function CampIcon({ size = 18, className = '' }: IconProps) {
  return <PaintedIcon src="/assets/greed/icon-retreat.webp" size={size} className={className} />;
}

/** 3D-shaded golden relic astrolabe. */
export function RelicIcon({ size = 16, className = '' }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <ellipse cx="12" cy="21" rx="6.5" ry="1.6" fill="rgba(120, 53, 15, 0.24)" />
      <circle cx="12" cy="12" r="7.5" fill="#D97706" stroke="#78350F" strokeWidth="1.2" />
      <circle cx="12" cy="12" r="5.3" fill="#FBBF24" />
      <circle cx="12" cy="12" r="2.6" fill="#10B981" stroke="#065F46" strokeWidth="1" />
      <circle cx="11.2" cy="11.2" r="0.9" fill="#A7F3D0" />
      <circle cx="12" cy="3.5" r="1.4" fill="#FDE68A" stroke="#78350F" strokeWidth="1" />
    </svg>
  );
}

/** Painted icon for each of the 5 traps, matching the hazard card art. */
export function HazardIcon({ kind, size = 15, className = '' }: IconProps & { kind: GreedHazardKind }) {
  return <PaintedIcon src={`/assets/greed/icon-hazard-${kind}.webp`} size={size} className={className} />;
}
