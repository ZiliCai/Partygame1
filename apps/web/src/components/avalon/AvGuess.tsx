import { X } from 'lucide-react';
import { AV_ROLE_ORDER, AV_ROLES, type AvFaction, type AvRole, type AvView } from '@partygame/shared';

/** A private guess: a specific role, or just a side when unsure. */
export type AvGuess = AvRole | AvFaction;

export const guessLabel = (g: AvGuess) =>
  g === 'good' ? '好人' : g === 'evil' ? '坏人' : AV_ROLES[g].name;

export const guessFaction = (g: AvGuess): AvFaction =>
  g === 'good' || g === 'evil' ? g : AV_ROLES[g].faction;

/** At the end of the game: did the guess match the real role (or side)? */
export function guessCorrect(g: AvGuess, role: AvRole | null, faction: AvFaction | null): boolean | null {
  if (!role || !faction) return null;
  return g === 'good' || g === 'evil' ? g === faction : g === role;
}

const storageKey = (roomCode: string, view: AvView) => `av-guess:${roomCode}:${view.log[0] ?? ''}`;

export function loadGuesses(roomCode: string, view: AvView): Record<number, AvGuess> {
  try {
    const raw = window.localStorage.getItem(storageKey(roomCode, view));
    return raw ? (JSON.parse(raw) as Record<number, AvGuess>) : {};
  } catch {
    return {};
  }
}

export function saveGuesses(roomCode: string, view: AvView, guesses: Record<number, AvGuess>) {
  try {
    window.localStorage.setItem(storageKey(roomCode, view), JSON.stringify(guesses));
  } catch {
    /* storage unavailable: guesses last for this page only */
  }
}

/** Bottom sheet for marking what you think one player is. Only you see it. */
export function AvGuessSheet({
  view,
  seat,
  current,
  onPick,
  onClose,
}: {
  view: AvView;
  seat: number;
  current: AvGuess | undefined;
  onPick: (guess: AvGuess | null) => void;
  onClose: () => void;
}) {
  const player = view.players.find((p) => p.seatIndex === seat);
  const roles = AV_ROLE_ORDER.filter((r) => view.rolesInPlay.includes(r));

  return (
    <div className="av-modal-backdrop" onClick={onClose}>
      <div className="av-modal space-y-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-black av-serif text-[#2c241d] [overflow-wrap:anywhere]">
              你猜 {seat + 1}号 {player?.nickname} 是？
            </h3>
            <p className="text-[11.5px] text-[#78654e] mt-0.5">只有你自己看得到，会标在对方的座位上。</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#f3ece0] p-1.5 text-[#6e5f4e] shrink-0"
            aria-label="关闭猜身份面板"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="av-guess-grid">
          {roles.map((r) => (
            <button
              key={r}
              type="button"
              className="av-guess-role"
              data-faction={AV_ROLES[r].faction}
              data-on={current === r || undefined}
              onClick={() => onPick(r)}
            >
              <img src={AV_ROLES[r].art} alt="" draggable={false} />
              <span>{AV_ROLES[r].name}</span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            className="av-guess-side"
            data-faction="good"
            data-on={current === 'good' || undefined}
            onClick={() => onPick('good')}
          >
            只知道是好人
          </button>
          <button
            type="button"
            className="av-guess-side"
            data-faction="evil"
            data-on={current === 'evil' || undefined}
            onClick={() => onPick('evil')}
          >
            只知道是坏人
          </button>
          <button
            type="button"
            className="av-guess-side"
            disabled={current === undefined}
            onClick={() => onPick(null)}
          >
            清除标记
          </button>
        </div>
      </div>
    </div>
  );
}
