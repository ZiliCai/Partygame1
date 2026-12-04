import { ArrowRight, Trash2 } from 'lucide-react';
import {
  MOSAIC_FLOOR_PENALTIES,
  mosaicCanPlaceOnRow,
  mosaicColForColor,
  type MosaicColor,
  type MosaicPlayerState,
} from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { FirstPlayerSeal, MosaicTile } from './MosaicPieces';

export interface MosaicSelection {
  source: 'center' | number;
  color: MosaicColor;
  count: number;
  tookFirst: boolean;
}

interface MainBoardProps {
  player: MosaicPlayerState;
  wallPattern: MosaicColor[][];
  isTurn: boolean;
  isMe: boolean;
  selection: MosaicSelection | null;
  busy: boolean;
  onPlaceRow: (targetRow: number) => void;
}

export function MosaicPlayerBoard({
  player,
  wallPattern,
  isTurn,
  isMe,
  selection,
  busy,
  onPlaceRow,
}: MainBoardProps) {
  const canPickRow = (row: number) =>
    Boolean(
      selection &&
        isTurn &&
        isMe &&
        !busy &&
        mosaicCanPlaceOnRow(player, wallPattern, selection.color, row) === null,
    );

  return (
    <div
      className={`rounded-3xl border bg-[#FFFDF8] p-3 sm:p-4 shadow-xs space-y-3 transition ${
        isTurn ? 'border-[#0E7490] ring-2 ring-[#0E7490]/20' : 'border-[#E5DAC5]'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <AvatarBadge seat={player.seatIndex} avatarId={player.avatarId} size="sm" />
          <span className="font-bold text-sm text-[#2C241D] [overflow-wrap:anywhere]">
            {player.nickname}
          </span>
          {isMe && (
            <span className="rounded-full bg-[#2C241D] px-2 py-0.5 text-[10px] font-bold text-white shrink-0">
              我
            </span>
          )}
          {isTurn && (
            <span className="rounded-full bg-[#E0F2FE] px-2 py-0.5 text-[10px] font-bold text-[#0369A1] shrink-0">
              正在选砖
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0 text-xs">
          <span className="rounded-xl bg-[#ECFEFF] border border-[#A5F3FC] px-2.5 py-1 font-extrabold text-[#0E7490]">
            {player.score} 分
          </span>
        </div>
      </div>

      {/* Main 5-Row Pattern Lines + 5x5 Wall */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-3">
        {/* Left: 5 Pattern Lines (right-aligned) */}
        <div className="space-y-1.5">
          {player.lines.map((line, r) => {
            const cap = r + 1;
            const clickable = canPickRow(r);
            const fit = selection
              ? Math.min(selection.count, cap - line.count)
              : 0;
            const overflow = selection ? selection.count - fit : 0;

            return (
              <button
                key={r}
                type="button"
                disabled={!clickable}
                onClick={() => clickable && onPlaceRow(r)}
                className={`relative w-full flex items-center justify-end gap-1 rounded-xl p-1 border transition ${
                  clickable
                    ? 'mosaic-target-glow cursor-pointer hover:brightness-98'
                    : 'border-transparent cursor-default'
                }`}
              >
                {clickable && (
                  <span className="absolute left-1 top-1/2 -translate-y-1/2 rounded-full bg-white/90 text-[10px] font-bold text-[#0E7490] px-1 leading-4 shadow-xs">
                    +{fit}
                    {overflow > 0 && <span className="text-rose-600"> (掉{overflow})</span>}
                  </span>
                )}
                {Array.from({ length: cap }).map((_, slotIdx) => {
                  // Right-align filled tiles
                  const fillStart = cap - line.count;
                  const filled = slotIdx >= fillStart && line.color;
                  return (
                    <div
                      key={slotIdx}
                      className="mosaic-row-slot w-[26px] sm:w-[32px] shrink-0"
                    >
                      {filled && line.color ? (
                        <MosaicTile color={line.color} size={24} />
                      ) : null}
                    </div>
                  );
                })}
              </button>
            );
          })}
        </div>

        {/* Center Arrows */}
        <div className="space-y-1.5 py-1 text-[#A89882]">
          {[0, 1, 2, 3, 4].map((r) => (
            <div key={r} className="h-[34px] sm:h-[40px] flex items-center justify-center">
              <ArrowRight size={14} />
            </div>
          ))}
        </div>

        {/* Right: 5x5 Mosaic Wall */}
        <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
          {wallPattern.map((rowColors, r) =>
            rowColors.map((clr, c) => {
              const placed = player.wall[r][c];
              const previewHighlight =
                selection &&
                isTurn &&
                isMe &&
                mosaicCanPlaceOnRow(player, wallPattern, selection.color, r) === null &&
                mosaicColForColor(wallPattern, r, selection.color) === c;

              return (
                <div
                  key={`${r}-${c}`}
                  className={`mosaic-wall-cell ${
                    previewHighlight ? 'ring-2 ring-[#0E7490]/55 bg-[#ECFEFF]' : ''
                  }`}
                >
                  <MosaicTile
                    color={clr}
                    size={placed ? 28 : 22}
                    ghost={!placed}
                  />
                </div>
              );
            }),
          )}
        </div>
      </div>

      {/* Floor Track (-1, -1, -2, -2, -2, -3, -3) */}
      <div className="pt-1 border-t border-[#EFE5D5] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 sm:gap-1.5">
          {MOSAIC_FLOOR_PENALTIES.map((pen, idx) => {
            const item = player.floor[idx];
            return (
              <div key={idx} className="flex flex-col items-center gap-0.5">
                <div className="w-[26px] h-[26px] sm:w-[30px] sm:h-[30px] rounded-lg border border-[#E2D6C3] bg-[#FAF5EC] flex items-center justify-center">
                  {item === 'first' ? (
                    <FirstPlayerSeal size={22} />
                  ) : item ? (
                    <MosaicTile color={item} size={22} />
                  ) : null}
                </div>
                <span className="text-[10px] font-bold text-rose-700">{pen}</span>
              </div>
            );
          })}
        </div>

        {selection && isTurn && isMe && (
          <button
            type="button"
            disabled={busy}
            onClick={() => onPlaceRow(-1)}
            className="inline-flex items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer shrink-0"
          >
            <Trash2 size={13} /> 放入负分槽 ({selection.count})
          </button>
        )}
      </div>
    </div>
  );
}

export function CompactOpponentBoard({
  player,
  wallPattern,
  isTurn,
}: {
  player: MosaicPlayerState;
  wallPattern: MosaicColor[][];
  isTurn: boolean;
}) {
  return (
    <div
      className={`mosaic-opp rounded-2xl border bg-white/95 transition ${
        isTurn ? 'border-[#0E7490] ring-2 ring-[#0E7490]/20' : 'border-[#E5DAC5]'
      }`}
    >
      <div className="mosaic-opp-head">
        <div className="flex items-center gap-1.5 min-w-0">
          <AvatarBadge seat={player.seatIndex} avatarId={player.avatarId} size="sm" />
          <span className="min-w-0 text-xs font-bold leading-tight text-[#2C241D] [overflow-wrap:anywhere]">
            {player.nickname}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="rounded-lg bg-[#FAF5EC] border border-[#E5DAC5] px-2 py-0.5 text-[11px] font-extrabold text-[#0E7490]">
            {player.score} 分
          </span>
          {isTurn && <span className="text-[10px] font-bold text-[#0369A1]">选砖中</span>}
        </div>
        {player.floor.length > 0 && (
          <div className="flex flex-wrap items-center gap-0.5 text-[10px] text-rose-700 font-bold">
            <span>负分</span>
            {player.floor.map((it, i) =>
              it === 'first' ? (
                <FirstPlayerSeal key={i} size={12} />
              ) : (
                <MosaicTile key={i} color={it} size={12} />
              ),
            )}
          </div>
        )}
      </div>

      {/* Mini pattern lines */}
      <div className="space-y-0.5">
        {player.lines.map((line, r) => (
          <div key={r} className="flex items-center justify-end gap-0.5 h-3.5">
            {Array.from({ length: r + 1 }).map((_, slot) => {
              const filled = slot >= r + 1 - line.count && line.color;
              return (
                <span
                  key={slot}
                  className="w-3 h-3 rounded-[3px] border border-[#DFD2BC] bg-[#FAF6EE] flex items-center justify-center"
                >
                  {filled && line.color && <MosaicTile color={line.color} size={11} />}
                </span>
              );
            })}
          </div>
        ))}
      </div>

      {/* Mini 5x5 wall */}
      <div className="grid grid-cols-5 gap-0.5">
        {wallPattern.map((rowColors, r) =>
          rowColors.map((clr, c) => (
            <div
              key={`${r}-${c}`}
              className="w-3.5 h-3.5 rounded-[3px] border border-[#E5DAC5] bg-[#F8F2E6] flex items-center justify-center"
            >
              <MosaicTile color={clr} size={12} ghost={!player.wall[r][c]} />
            </div>
          )),
        )}
      </div>
    </div>
  );
}
