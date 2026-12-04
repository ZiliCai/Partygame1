import { getAvatarById, getGrowthFrame } from '@partygame/shared';

interface AvatarBadgeProps {
  avatarId: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** Growth frame to draw around the picture; omitted → no frame. */
  frameId?: string | null;
  className?: string;
  /** In a room: the seat this avatar stands for, so it can be tapped to throw things at. */
  seat?: number;
}

const SIZE_MAP = {
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
  lg: 'w-14 h-14',
  xl: 'w-20 h-20',
};

/** Frames are plain rings: one colour, or two for the top frame. Thicker on bigger avatars. */
export function frameShadow(frameId: string | null | undefined, big = false): string | undefined {
  const f = getGrowthFrame(frameId);
  if (!f) return undefined;
  const w = big ? 3 : 2;
  return f.color2
    ? `0 0 0 ${w}px ${f.color}, 0 0 0 ${w * 2}px ${f.color2}`
    : `0 0 0 ${w}px ${f.color}`;
}

export function AvatarBadge({ avatarId, size = 'md', frameId, className = '', seat }: AvatarBadgeProps) {
  const avatar = getAvatarById(avatarId);
  const ring = frameShadow(frameId, size === 'lg' || size === 'xl');
  return (
    <img
      src={avatar.img}
      alt={avatar.label}
      draggable={false}
      data-seat-avatar={seat}
      className={`inline-block rounded-full shrink-0 object-cover border border-black/5 select-none ${ring ? '' : 'shadow-xs'} ${SIZE_MAP[size]} ${className}`}
      style={{ backgroundColor: avatar.bg, boxShadow: ring }}
    />
  );
}
