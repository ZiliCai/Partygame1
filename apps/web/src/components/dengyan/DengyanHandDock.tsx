import { Lightbulb } from 'lucide-react';
import {
  isBombKind,
  type DengyanAction,
  type DengyanCombo,
  type DengyanView,
} from '@partygame/shared';

interface Props {
  view: DengyanView;
  mySeatIndex: number | null;
  busy: boolean;
  activeCombo: DengyanCombo | null;
  legalHintsCount: number;
  noPlayAtAll: boolean;
  onHint: () => void;
  onPlay: () => Promise<void>;
  onAction: (action: DengyanAction) => Promise<void>;
}

/**
 * Compact single-row action bar anchored immediately below the card table
 * so the table, personal hand/score, and all play controls fit inside one screen.
 */
export function DengyanHandDock({
  view,
  mySeatIndex,
  busy,
  activeCombo,
  legalHintsCount,
  noPlayAtAll,
  onHint,
  onPlay,
  onAction,
}: Props) {
  const me = mySeatIndex !== null ? view.players.find((p) => p.seatIndex === mySeatIndex) ?? null : null;

  if (!me) {
    return (
      <div className="dy-dock dy-dock-spec">
        <span className="text-xs font-semibold text-[#6B5E50]">观战中 · 每小局结束自动亮出余牌</span>
      </div>
    );
  }

  const isMyTurn = view.phase === 'playing' && view.currentSeat === me.seatIndex;
  const canPass = isMyTurn && view.trick !== null;
  const canPlay = isMyTurn && activeCombo !== null;

  const humans = view.players.filter((p) => !p.isBot);
  const readyHumans = humans.filter((p) => view.readyNext.includes(p.seatIndex)).length;
  const iAmReady = view.readyNext.includes(me.seatIndex);
  const currentActor = view.players.find((p) => p.seatIndex === view.currentSeat);

  return (
    <div className={`dy-dock ${isMyTurn ? 'is-my-turn' : ''}`}>
      <div className="dy-action-bar">
        {view.phase === 'round_over' ? (
          iAmReady ? (
            <div className="dy-wait-pill">
              已就绪（{readyHumans}/{Math.max(1, humans.length)}），等待其他玩家点下一局…
            </div>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onAction({ type: 'next_round' })}
              className="dy-btn dy-btn-primary w-full"
            >
              进入第 {view.roundNumber + 1} 局
              {humans.length > 1 ? `（${readyHumans}/${humans.length}）` : ''}
            </button>
          )
        ) : view.phase === 'finished' ? (
          <div className="dy-wait-pill">全部牌局已结束</div>
        ) : isMyTurn ? (
          <div className="grid grid-cols-3 gap-2 w-full">
            <button
              type="button"
              disabled={busy || !canPass}
              onClick={() => void onAction({ type: 'pass' })}
              className={`dy-btn dy-btn-pass ${noPlayAtAll ? 'is-emphasis' : ''}`}
            >
              不要
            </button>

            <button
              type="button"
              disabled={busy || legalHintsCount === 0}
              onClick={onHint}
              className="dy-btn dy-btn-hint"
            >
              <Lightbulb size={14} />
              <span>提示</span>
            </button>

            <button
              type="button"
              disabled={busy || !canPlay}
              onClick={() => void onPlay()}
              className={`dy-btn ${activeCombo && isBombKind(activeCombo.kind) ? 'dy-btn-bomb' : 'dy-btn-primary'}`}
            >
              {activeCombo && isBombKind(activeCombo.kind) ? '炸出！' : '出牌'}
            </button>
          </div>
        ) : (
          <div className="dy-wait-pill">
            {currentActor ? `轮到 ${currentActor.nickname} 思考…` : '发牌中…'}
          </div>
        )}
      </div>
    </div>
  );
}
