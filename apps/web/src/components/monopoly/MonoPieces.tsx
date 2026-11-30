import { useId } from 'react';
import { RuleText, type RuleTerm } from '../RuleText';

export const MONO_SEAT_META = [
  { color: '#DC2626', light: '#FCA5A5', dark: '#991B1B', label: '朱红', ring: 'rgba(220,38,38,0.28)' },
  { color: '#2563EB', light: '#93C5FD', dark: '#1E40AF', label: '湛蓝', ring: 'rgba(37,99,235,0.28)' },
  { color: '#059669', light: '#6EE7B7', dark: '#065F46', label: '翠绿', ring: 'rgba(5,150,105,0.28)' },
  { color: '#D97706', light: '#FDE68A', dark: '#92400E', label: '琥珀', ring: 'rgba(217,119,6,0.28)' },
] as const;

export function PawnToken({ seatIndex, size = 20 }: { seatIndex: number; size?: number }) {
  const uid = useId();
  const palette = MONO_SEAT_META[seatIndex % MONO_SEAT_META.length];
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0 drop-shadow-sm">
      <defs>
        <radialGradient id={`${uid}-head`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor={palette.light} />
          <stop offset="48%" stopColor={palette.color} />
          <stop offset="100%" stopColor={palette.dark} />
        </radialGradient>
        <linearGradient id={`${uid}-body`} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor={palette.light} />
          <stop offset="45%" stopColor={palette.color} />
          <stop offset="100%" stopColor={palette.dark} />
        </linearGradient>
      </defs>
      <ellipse cx="16" cy="27.5" rx="9" ry="2.6" fill="rgba(28, 25, 23, 0.28)" />
      <path d="M8.5 26C8.5 23 11.2 21.8 12.2 18.2L13 13.5H19L19.8 18.2C20.8 21.8 23.5 23 23.5 26C23.5 27.3 20.1 28 16 28C11.9 28 8.5 27.3 8.5 26Z" fill={`url(#${uid}-body)`} stroke="#FFFBEB" strokeWidth="1.2" />
      <ellipse cx="16" cy="13.2" rx="4.6" ry="1.6" fill={palette.light} opacity="0.85" />
      <circle cx="16" cy="8.4" r="4.8" fill={`url(#${uid}-head)`} stroke="#FFFBEB" strokeWidth="1.2" />
      <circle cx="14.4" cy="6.8" r="1.4" fill="#FFFFFF" opacity="0.55" />
    </svg>
  );
}

export function HouseIcon({ size = 14 }: { size?: number }) {
  const uid = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <defs>
        <linearGradient id={`${uid}-roof`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
      </defs>
      <path d="M4 11L12 4.5L20 11V19.5C20 20.1 19.6 20.5 19 20.5H5C4.4 20.5 4 20.1 4 19.5V11Z" fill="#065F46" />
      <path d="M2.5 11.5L12 3.5L21.5 11.5L19.5 13L12 6.8L4.5 13L2.5 11.5Z" fill={`url(#${uid}-roof)`} stroke="#ECFDF5" strokeWidth="0.9" />
      <rect x="6" y="11" width="12" height="8.5" rx="1" fill="#10B981" stroke="#ECFDF5" strokeWidth="0.9" />
      <rect x="10" y="14" width="4" height="5.5" rx="0.6" fill="#FEF3C7" />
    </svg>
  );
}

export function HotelIcon({ size = 16 }: { size?: number }) {
  const uid = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <defs>
        <linearGradient id={`${uid}-hotel`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F87171" />
          <stop offset="55%" stopColor="#DC2626" />
          <stop offset="100%" stopColor="#991B1B" />
        </linearGradient>
      </defs>
      <path d="M3 9.5L12 3L21 9.5V20C21 20.6 20.6 21 20 21H4C3.4 21 3 20.6 3 20V9.5Z" fill={`url(#${uid}-hotel)`} stroke="#FFF1F2" strokeWidth="1.1" />
      <rect x="6" y="10.5" width="3" height="2.6" rx="0.4" fill="#FEF3C7" />
      <rect x="10.5" y="10.5" width="3" height="2.6" rx="0.4" fill="#FEF3C7" />
      <rect x="15" y="10.5" width="3" height="2.6" rx="0.4" fill="#FEF3C7" />
      <rect x="9.5" y="15" width="5" height="6" rx="0.6" fill="#FDE68A" />
    </svg>
  );
}

export function StationIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <rect x="5" y="4" width="14" height="14" rx="3" fill="#1E293B" stroke="#E2E8F0" strokeWidth="1.2" />
      <rect x="7.5" y="6.5" width="9" height="5" rx="1" fill="#BAE6FD" />
      <circle cx="9" cy="14.5" r="1.4" fill="#FBBF24" />
      <circle cx="15" cy="14.5" r="1.4" fill="#FBBF24" />
      <path d="M7 18.5L5.5 21M17 18.5L18.5 21M6.5 20H17.5" stroke="#475569" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function BanknoteIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <rect x="2.5" y="5.5" width="19" height="13" rx="2.5" fill="#15803D" stroke="#DCFCE7" strokeWidth="1.2" />
      <rect x="5" y="8" width="14" height="8" rx="1.2" fill="#22C55E" opacity="0.55" />
      <circle cx="12" cy="12" r="2.7" fill="#FEF08A" />
    </svg>
  );
}

export function JailBarsIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <rect x="4" y="4" width="16" height="16" rx="2.5" fill="#475569" stroke="#CBD5E1" strokeWidth="1.2" />
      <path d="M8.5 4.5V19.5M12 4.5V19.5M15.5 4.5V19.5M4.5 9.5H19.5M4.5 14.5H19.5" stroke="#E2E8F0" strokeWidth="1.4" />
    </svg>
  );
}

const PIP_LAYOUTS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[26, 26], [50, 50], [74, 74]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
};

export function DiceCube({ value, size = 34, rolling = false }: { value: number; size?: number; rolling?: boolean }) {
  const pips = PIP_LAYOUTS[Math.max(1, Math.min(6, value))] ?? PIP_LAYOUTS[1];
  return (
    <div
      style={{ width: size, height: size }}
      className={`relative rounded-xl border border-[#DFD2BC] bg-gradient-to-br from-white via-[#FFFDF7] to-[#EFE5D1] shadow-[0_3px_0_#C9B99B,0_6px_12px_rgba(44,36,29,0.16)] flex items-center justify-center ${
        rolling ? 'mono-dice-pop' : ''
      }`}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full" aria-label={`骰子 ${value}`}>
        {pips.map(([cx, cy], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={value === 1 ? 13.5 : 9.5}
            fill={value === 1 ? '#DC2626' : '#2C241D'}
          />
        ))}
      </svg>
    </div>
  );
}


/** Words in chance / fate cards and map rules that get an icon or a colour (RuleText). */
export const MONO_TERMS: readonly RuleTerm[] = [
  { match: /[$¥£€]\s?\d+/, icon: <BanknoteIcon />, bg: '#dcfce7', fg: '#14532d' },
  { match: ['大酒店', '酒店'], icon: <HotelIcon />, bg: '#fee2e2', fg: '#7f1d1d' },
  { match: ['小屋', '房子', '房屋'], icon: <HouseIcon />, bg: '#dcfce7', fg: '#166534' },
  { match: ['暂留区'], icon: <JailBarsIcon />, bg: '#e2e8f0', fg: '#334155' },
  { match: ['交通枢纽', '车站'], icon: <StationIcon />, bg: '#e2e8f0', fg: '#334155' },
  { match: ['起点', '工薪'], bg: '#fef3c7', fg: '#92400e' },
  { match: ['免拘通行证', '对子'], bg: '#ede9fe', fg: '#5b21b6' },
  { match: /「[^」]{1,16}」/, bg: '#f3eadb', fg: '#5c4632', label: (w) => w.slice(1, -1) },
];
export const MonoText = ({ text }: { text: string }) => <RuleText text={text} terms={MONO_TERMS} />;
