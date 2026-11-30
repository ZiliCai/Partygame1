import { Flag, Sparkles, Trees, Zap } from 'lucide-react';
import type { MonoTileDef } from '@partygame/shared';
import { BanknoteIcon, HouseIcon, JailBarsIcon, StationIcon } from './MonoPieces';

export function TileBadge({ def }: { def: MonoTileDef }) {
  if (def.kind === 'sight') return <svg width="15" height="15" viewBox="0 0 24 24" aria-label="游览格">
    <path d="m2 15 10-5 10 5v4l-10 5-10-5z" fill="#38645F" />
    <path d="m2 15 10-5 10 5-10 5z" fill="#A0CFBA" />
    <path d="m6 14 5-11 7 12-6 3z" fill="#528D76" />
    <path d="m11 3 1 15 6-3z" fill="#305F55" />
    <path d="m9 7 2-4 3 5-3-1z" fill="#FFF5D5" />
  </svg>;
  if (def.kind === 'go') return <Flag size={11} className="text-[#0F766E] mx-auto sm:w-[13px] sm:h-[13px]" />;
  if (def.kind === 'utility') return <Zap size={12} />;
  if (def.kind === 'station') return <StationIcon size={11} />;
  if (def.kind === 'chance') return <Sparkles size={11} className="text-[#B45309] mx-auto sm:w-[13px] sm:h-[13px]" />;
  if (def.kind === 'fate') return <Sparkles size={11} className="text-[#3730A3] mx-auto sm:w-[13px] sm:h-[13px]" />;
  if (def.kind === 'tax') return <BanknoteIcon size={11} />;
  if (def.kind === 'jail' || def.kind === 'gotojail') return <JailBarsIcon size={11} />;
  if (def.kind === 'free') return <Trees size={11} className="text-[#15803D] mx-auto sm:w-[13px] sm:h-[13px]" />;
  return <HouseIcon />;
}
