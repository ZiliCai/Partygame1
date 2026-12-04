import { useState, type CSSProperties } from 'react';
import type { FoundryPublicPlayer, FoundryView } from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { DetailSheet } from '../GrowthArt';
import { FOUNDRY_SEAT_META } from './FoundryPieces';

export type FoundryStatKind = 'cash' | 'vp' | 'income' | 'hand' | 'links' | 'spent';

export const FOUNDRY_STAT_LABEL: Record<FoundryStatKind, string> = {
  cash: '现金',
  vp: '分数',
  income: '每轮收入',
  hand: '手牌',
  links: '剩余路段',
  spent: '本轮花费',
};

const STAT_HINT: Record<FoundryStatKind, string> = {
  cash: '建造、铺路、研发、买煤铁都花这里的钱。',
  vp: '时代结束时，翻面的工业和连到它们的路段会计分。',
  income: '每轮结束时按这个数领钱，负数要倒扣。',
  hand: '每回合打出卡牌来行动，回合末补满。',
  links: '还能铺的运河或铁路段数。',
  spent: '本轮已花的钱。花得少的人下一轮先行动。',
};

/** Small coloured pictograms for player stats, so each number is known by its picture. */
export function FoundryStatIcon({ kind, size = 16 }: { kind: FoundryStatKind; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true" className="inline-block shrink-0">
      {kind === 'cash' && (
        <g>
          <circle cx="10" cy="10" r="8.6" fill="#E9B23A" stroke="#9A6508" strokeWidth="1.2" />
          <circle cx="10" cy="10" r="6.6" fill="none" stroke="#FFF1B8" strokeWidth=".8" />
          <text x="10" y="14" textAnchor="middle" fontSize="11" fontWeight="900" fill="#6B4204" fontFamily="Georgia, serif">£</text>
        </g>
      )}
      {kind === 'vp' && (
        <path
          d="M10 1.6l2.5 5.3 5.8.7-4.3 4 1.1 5.8L10 14.6l-5.1 2.8 1.1-5.8-4.3-4 5.8-.7z"
          fill="#B4233A"
          stroke="#7A1426"
          strokeWidth="1"
          strokeLinejoin="round"
        />
      )}
      {kind === 'income' && (
        <g>
          <circle cx="10" cy="10" r="8.6" fill="#0F8A6E" />
          <path d="M5.5 12.8 9 9.3l2.2 2.2 3.6-3.8" fill="none" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M11.9 7.5h3.1v3.1" fill="none" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
      {kind === 'hand' && (
        <g strokeLinejoin="round">
          <rect x="2.6" y="3.4" width="9.6" height="13" rx="1.8" fill="#B79C76" stroke="#6E5536" strokeWidth="1" transform="rotate(-12 7.4 9.9)" />
          <rect x="7.6" y="3.6" width="9.6" height="13" rx="1.8" fill="#FFFBEB" stroke="#6E5536" strokeWidth="1.1" />
          <path d="M10 7.2h4.8M10 9.8h4.8" stroke="#C9A877" strokeWidth="1.1" strokeLinecap="round" />
        </g>
      )}
      {kind === 'links' && (
        <g strokeLinecap="round">
          <path d="M3.4 6h13.2M3.4 10h13.2M3.4 14h13.2" stroke="#9C7B55" strokeWidth="2" />
          <path d="M6.6 3v14M13.4 3v14" stroke="#3F362E" strokeWidth="1.9" />
        </g>
      )}
      {kind === 'spent' && (
        <g>
          <path d="M4.5 2.5h11v15l-1.8-1.3-1.9 1.3-1.8-1.3-1.8 1.3-1.9-1.3-1.8 1.3z" fill="#F3EDE2" stroke="#786B5D" strokeWidth="1.1" strokeLinejoin="round" />
          <path d="M7.2 6.5h5.6M7.2 9.2h5.6M7.2 11.9h3.4" stroke="#786B5D" strokeWidth="1.1" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

function statValue(p: FoundryPublicPlayer, kind: FoundryStatKind): string {
  switch (kind) {
    case 'cash':
      return `£${p.cash}`;
    case 'vp':
      return String(p.vp);
    case 'income':
      return p.income >= 0 ? `+${p.income}` : String(p.income);
    case 'hand':
      return String(p.handCount);
    case 'links':
      return String(p.linksLeft);
    case 'spent':
      return `£${p.spent}`;
  }
}

const CARD_STATS: FoundryStatKind[] = ['cash', 'vp', 'income', 'hand', 'links', 'spent'];

/**
 * One equal-size card per player: avatar, full name, and six stats shown as picture + number.
 * Tap a card for the same stats with their names and what they mean.
 */
export function FoundryPlayerCards({
  view,
  mySeatIndex,
  onInspectMat,
}: {
  view: FoundryView;
  mySeatIndex: number | null;
  onInspectMat: (seat: number) => void;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const openPlayer = open === null ? null : view.players.find((p) => p.seatIndex === open) ?? null;

  return (
    <>
      <div className="foundry-players-row" data-count={view.players.length}>
        {view.players.map((p) => {
          const meta = FOUNDRY_SEAT_META[p.seatIndex % FOUNDRY_SEAT_META.length];
          const isTurn = view.phase !== 'finished' && view.currentSeat === p.seatIndex;
          const isMe = mySeatIndex === p.seatIndex;
          const order = view.turnOrder.indexOf(p.seatIndex) + 1;
          return (
            <button
              key={p.seatIndex}
              type="button"
              onClick={() => setOpen(p.seatIndex)}
              className="foundry-player-card"
              data-turn={isTurn || undefined}
              style={{ '--seat': meta.color, '--seat-ring': meta.ring, '--seat-bg': meta.bg } as CSSProperties}
              aria-label={`${p.nickname}，${CARD_STATS.map((k) => `${FOUNDRY_STAT_LABEL[k]}${statValue(p, k)}`).join('，')}`}
            >
              <span className="foundry-player-head">
                <span className="relative shrink-0">
                  <AvatarBadge seat={p.seatIndex} avatarId={p.avatarId} size="sm" />
                  {order > 0 && (
                    <span className="foundry-player-order" title={`本轮第 ${order} 位行动`}>
                      {order}
                    </span>
                  )}
                </span>
                <span className="foundry-player-name">{p.nickname}</span>
                {isMe && <span className="foundry-player-me">你</span>}
              </span>
              <span className="foundry-player-stats">
                {CARD_STATS.map((k) => (
                  <span key={k} className="foundry-player-stat" data-kind={k}>
                    <FoundryStatIcon kind={k} size={15} />
                    <span>{statValue(p, k)}</span>
                  </span>
                ))}
              </span>
            </button>
          );
        })}
      </div>

      {openPlayer && (
        <DetailSheet onClose={() => setOpen(null)}>
          <div className="flex flex-col items-center gap-1.5">
            <AvatarBadge avatarId={openPlayer.avatarId} size="md" />
            <p className="text-base font-extrabold text-[#2C241D] [overflow-wrap:anywhere]">{openPlayer.nickname}</p>
            <span
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold"
              style={{
                background: FOUNDRY_SEAT_META[openPlayer.seatIndex % FOUNDRY_SEAT_META.length].bg,
                color: FOUNDRY_SEAT_META[openPlayer.seatIndex % FOUNDRY_SEAT_META.length].color,
              }}
            >
              本轮第 {view.turnOrder.indexOf(openPlayer.seatIndex) + 1} 位行动
            </span>
          </div>
          <ul className="mt-3 space-y-1.5 text-left">
            {CARD_STATS.map((k) => (
              <li key={k} className="flex items-start gap-2.5 rounded-xl bg-[#FAF5EC] px-3 py-2">
                <FoundryStatIcon kind={k} size={20} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-bold text-[#2C241D]">{FOUNDRY_STAT_LABEL[k]}</span>
                    <span className="text-sm font-extrabold text-[#2C241D] tabular-nums">{statValue(openPlayer, k)}</span>
                  </span>
                  <span className="block text-[11px] leading-snug text-[#786B5D]">{STAT_HINT[k]}</span>
                </span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => {
              onInspectMat(openPlayer.seatIndex);
              setOpen(null);
            }}
            className="mt-3 w-full rounded-xl bg-[#7C2D12] px-3 py-2 text-xs font-bold text-white active:scale-[0.98] transition"
          >
            查看{mySeatIndex === openPlayer.seatIndex ? '我' : '这位玩家'}的工业科技板
          </button>
        </DetailSheet>
      )}
    </>
  );
}
