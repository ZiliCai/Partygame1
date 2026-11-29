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

/** 3D-shaded bronze expedition torch. */
export function TorchIcon({ size = 18, className = '' }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M12 2 C14.5 5 16.5 7 15.8 9.8 C15.2 11.8 13.7 12.6 12 12.6 C10.3 12.6 8.8 11.8 8.2 9.8 C7.5 7 9.5 5 12 2 Z" fill="#F97316" />
      <path d="M12 4.5 C13.6 6.7 14.3 8.2 13.8 9.9 C13.4 11 12.7 11.5 12 11.5 C11.3 11.5 10.6 11 10.2 9.9 C9.7 8.2 10.4 6.7 12 4.5 Z" fill="#FDE047" />
      <polygon points="8.5,12.2 15.5,12.2 14,15 10,15" fill="#92400E" />
      <polygon points="10.3,15 13.7,15 12.9,21.5 11.1,21.5" fill="#78350F" />
      <rect x="8.8" y="12" width="6.4" height="1.4" rx="0.6" fill="#FBBF24" />
    </svg>
  );
}

/** 3D-shaded safe basecamp tent. */
export function CampIcon({ size = 18, className = '' }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <ellipse cx="12" cy="20.5" rx="9.5" ry="1.8" fill="rgba(15, 23, 42, 0.22)" />
      <polygon points="12,4 21,19.5 3,19.5" fill="#0F766E" />
      <polygon points="12,4 12,19.5 21,19.5" fill="#115E59" />
      <polygon points="12,10.5 15.6,19.5 8.4,19.5" fill="#1E293B" />
      <polygon points="12,4 7.5,12.2 11,11.6" fill="#5EEAD4" opacity="0.45" />
    </svg>
  );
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

/** Compact vector icon representing each of the 5 stone/elemental traps. */
export function HazardIcon({ kind, size = 15, className = '' }: IconProps & { kind: GreedHazardKind }) {
  if (kind === 'boulder') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" fill="#9A4B1B" />
        <path d="M6.5 8.5 A7 7 0 0 1 16 6.5 L12 12 Z" fill="#D97706" opacity="0.7" />
        <path d="M7 14 L11 11 L15 15 L17.5 13" stroke="#FEF3C7" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'arrows') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M4 17 L18 5 M7 20 L20 9" stroke="#B91C1C" strokeWidth="2.2" strokeLinecap="round" />
        <polygon points="19.5,4.2 14,5.2 17.8,9.2" fill="#F59E0B" />
        <polygon points="21,8.5 16,9.5 19.2,13" fill="#DC2626" />
      </svg>
    );
  }
  if (kind === 'lava') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M12 3 C15 7.5 18 10 17.5 14.5 C17 18.2 14.6 20.5 12 20.5 C9.4 20.5 7 18.2 6.5 14.5 C6 10 9 7.5 12 3 Z" fill="#EA580C" />
        <path d="M12 8 C13.8 11 14.6 13 14.2 15.5 C13.9 17.4 13 18.5 12 18.5 C11 18.5 10.1 17.4 9.8 15.5 C9.4 13 10.2 11 12 8 Z" fill="#FDE047" />
      </svg>
    );
  }
  if (kind === 'mist') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <circle cx="9" cy="13" r="4.5" fill="#7C3AED" />
        <circle cx="14.5" cy="11.5" r="5" fill="#8B5CF6" />
        <rect x="6" y="13" width="12" height="5" rx="2.5" fill="#A78BFA" />
        <circle cx="10.5" cy="9.5" r="1.4" fill="#DDD6FE" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <polygon points="3,6 10,6 9,19 3,19" fill="#1E3A8A" />
      <polygon points="14,6 21,6 21,19 15,19" fill="#1E40AF" />
      <polygon points="10,6 14,6 15,19 9,19" fill="#0F172A" />
      <path d="M10.5 11 L13.5 11 M10 15 L14 15" stroke="#38BDF8" strokeWidth="1.3" strokeDasharray="1.5 1.5" />
    </svg>
  );
}
