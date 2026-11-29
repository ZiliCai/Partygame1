import { getAvatarById } from '@partygame/shared';

interface AvatarBadgeProps {
  avatarId: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
  lg: 'w-14 h-14',
};

export function AvatarBadge({ avatarId, size = 'md', className = '' }: AvatarBadgeProps) {
  const avatar = getAvatarById(avatarId);
  return (
    <img
      src={avatar.img}
      alt={avatar.label}
      draggable={false}
      className={`inline-block rounded-full shrink-0 object-cover border border-black/5 shadow-xs select-none ${SIZE_MAP[size]} ${className}`}
      style={{ backgroundColor: avatar.bg }}
    />
  );
}
