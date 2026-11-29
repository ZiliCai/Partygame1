interface IconProps {
  size?: number;
  className?: string;
}

/** 3D-shaded crimson wax intelligence seal. */
export function RedSealIcon({ size = 16, className = '' }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <ellipse cx="12" cy="20.8" rx="7" ry="1.6" fill="rgba(69, 10, 10, 0.25)" />
      <circle cx="12" cy="11.5" r="8" fill="#B91C1C" />
      <circle cx="12" cy="11.5" r="6" fill="#DC2626" stroke="#FDE68A" strokeWidth="1.2" />
      <polygon points="12,6.8 13.4,10 16.8,10.2 14.1,12.4 15,15.8 12,13.9 9,15.8 9.9,12.4 7.2,10.2 10.6,10" fill="#FEF3C7" />
    </svg>
  );
}

/** 3D-shaded cobalt blue cipher key seal. */
export function BlueSealIcon({ size = 16, className = '' }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <ellipse cx="12" cy="20.8" rx="7" ry="1.6" fill="rgba(15, 23, 42, 0.25)" />
      <circle cx="12" cy="11.5" r="8" fill="#1D4ED8" />
      <circle cx="12" cy="11.5" r="6" fill="#2563EB" stroke="#BFDBFE" strokeWidth="1.2" />
      <circle cx="10.2" cy="10.5" r="2.2" stroke="#EFF6FF" strokeWidth="1.6" />
      <path d="M12.2 10.5 H16.5 V12.5 M14.8 10.5 V12.2" stroke="#EFF6FF" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/** 3D-shaded spymaster cipher key crest. */
export function KeyEyeIcon({ size = 16, className = '' }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="4" fill="#312E81" stroke="#A5B4FC" strokeWidth="1.4" />
      <path d="M6.5 12 C8.2 9 10.1 7.8 12 7.8 C13.9 7.8 15.8 9 17.5 12 C15.8 15 13.9 16.2 12 16.2 C10.1 16.2 8.2 15 6.5 12 Z" fill="#E0E7FF" />
      <circle cx="12" cy="12" r="2.3" fill="#4338CA" />
      <circle cx="11.4" cy="11.3" r="0.8" fill="#FFFFFF" />
    </svg>
  );
}

/** Obsidian badge with crossed silver blades (no skull/animal imagery). */
export function AssassinBadgeIcon({ size = 14, className = '' }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <polygon points="12,2.5 21.5,12 12,21.5 2.5,12" fill="#18181B" stroke="#71717A" strokeWidth="1.4" />
      <path d="M7.5 16.5 L16.5 7.5 M16.5 16.5 L7.5 7.5" stroke="#E4E4E7" strokeWidth="2" strokeLinecap="round" />
      <circle cx="12" cy="12" r="1.6" fill="#EF4444" />
    </svg>
  );
}

/** 3D-shaded brass detective magnifier. */
export function MagnifierIcon({ size = 16, className = '' }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="5.8" fill="#E0F2FE" stroke="#B45309" strokeWidth="2.2" />
      <path d="M8.5 8.5 A3.5 3.5 0 0 1 12.2 7.4" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M14.8 14.8 L19.8 19.8" stroke="#78350F" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
