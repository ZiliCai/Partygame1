import { useEffect, useMemo, useState } from 'react';
import {
  getHoldemActionBounds,
  type HoldemAction,
  type HoldemView,
} from '@partygame/shared';
import { ChipIcon } from './HoldemCards';

interface Props {
  view: HoldemView;
  mySeatIndex: number | null;
  busy: boolean;
  onAction: (action: HoldemAction) => Promise<void>;
}

/**
 * Compact single-row betting bar anchored right under the poker table so the
 * full table, personal hole cards/chips, and every action button stay in one screen.
 */
export function HoldemActionDock({ view, mySeatIndex, busy, onAction }: Props) {
  const me = mySeatIndex !== null ? view.players.find((p) => p.seatIndex === mySeatIndex) ?? null : null;
  const bounds = useMemo(
    () => (mySeatIndex !== null ? getHoldemActionBounds(view, mySeatIndex) : null),
    [view, mySeatIndex],
  );

  const [raiseOpen, setRaiseOpen] = useState(false);
  const [raiseTo, setRaiseTo] = useState(0);

  useEffect(() => {
    setRaiseOpen(false);
    if (bounds?.canRaise) {
      setRaiseTo(bounds.minRaiseTo);
    }
  }, [view.seq, bounds?.canRaise, bounds?.minRaiseTo]);

  if (!me) {
    return (
      <div className="hm-dock hm-dock-spec">
        <span className="text-xs font-semibold text-[#6B5E50]">观战中 · 暗牌会在摊牌时自动公开</span>
      </div>
    );
  }

  const isMyTurn = view.phase === 'playing' && view.currentSeat === me.seatIndex;
  const step = Math.max(5, view.smallBlind);
  const snap = (raw: number) => {
    if (!bounds) return raw;
    if (raw >= bounds.maxRaiseTo) return bounds.maxRaiseTo;
    const rounded = Math.round(raw / step) * step;
    return Math.max(bounds.minRaiseTo, Math.min(bounds.maxRaiseTo, rounded));
  };

  const potAfterCall = view.totalPot + (bounds?.callAmount ?? 0);
  const halfPotTarget = bounds ? snap(view.currentBet + Math.max(view.bigBlind, Math.round(potAfterCall * 0.5))) : 0;
  const fullPotTarget = bounds ? snap(view.currentBet + Math.max(view.bigBlind, potAfterCall)) : 0;

  const aliveHumans = view.players.filter((p) => !p.eliminated && !p.isBot);
  const readyHumans = aliveHumans.filter((p) => view.readyNext.includes(p.seatIndex)).length;
  const iAmReady = view.readyNext.includes(me.seatIndex);
  const currentActor =
    view.currentSeat !== null ? view.players.find((p) => p.seatIndex === view.currentSeat) : null;

  return (
    <div className={`hm-dock ${isMyTurn ? 'is-my-turn' : ''}`}>
      {/* Expandable raise / all-in sizing tray popping upward so table never shifts */}
      {isMyTurn && bounds?.canRaise && raiseOpen && (
        <div className="hm-raise-tray">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#5C4F42]">
              <span>{view.currentBet === 0 ? '下注至' : '加注至'}</span>
              <ChipIcon amount={raiseTo} size={15} />
              <strong className="text-sm text-[#B45309] tabular-nums">{raiseTo}</strong>
              {raiseTo === bounds.maxRaiseTo && (
                <span className="ml-0.5 rounded bg-[#FEE2E2] px-1.5 py-0.5 text-[10px] font-extrabold text-[#B91C1C]">
                  全下
                </span>
              )}
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" className="hm-preset" onClick={() => setRaiseTo(bounds.minRaiseTo)}>
                <span>最小</span>
                <ChipIcon amount={bounds.minRaiseTo} size={13} />
                <span>{bounds.minRaiseTo}</span>
              </button>
              {halfPotTarget > bounds.minRaiseTo && halfPotTarget < bounds.maxRaiseTo && (
                <button type="button" className="hm-preset" onClick={() => setRaiseTo(halfPotTarget)}>
                  <span>半池</span>
                  <ChipIcon amount={halfPotTarget} size={13} />
                  <span>{halfPotTarget}</span>
                </button>
              )}
              {fullPotTarget > halfPotTarget && fullPotTarget < bounds.maxRaiseTo && (
                <button type="button" className="hm-preset" onClick={() => setRaiseTo(fullPotTarget)}>
                  <span>满池</span>
                  <ChipIcon amount={fullPotTarget} size={13} />
                  <span>{fullPotTarget}</span>
                </button>
              )}
              <button type="button" className="hm-preset is-allin" onClick={() => setRaiseTo(bounds.maxRaiseTo)}>
                <span>全下</span>
                <ChipIcon amount={bounds.maxRaiseTo} size={13} />
                <span>{bounds.maxRaiseTo}</span>
              </button>
            </div>
          </div>

          <div className="mt-2 flex items-center gap-2">
            <input
              type="range"
              min={bounds.minRaiseTo}
              max={bounds.maxRaiseTo}
              step={step}
              value={Math.min(bounds.maxRaiseTo, Math.max(bounds.minRaiseTo, raiseTo))}
              onChange={(e) => {
                const v = Number(e.target.value);
                setRaiseTo(v >= bounds.maxRaiseTo ? bounds.maxRaiseTo : Math.max(bounds.minRaiseTo, v));
              }}
              className="hm-slider flex-1"
              aria-label="选择加注筹码额"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void onAction({ type: 'raise', to: raiseTo })}
              className="hm-btn hm-btn-confirm shrink-0 gap-1"
            >
              <span>{raiseTo === bounds.maxRaiseTo ? '确认全下' : '确认'}</span>
              <ChipIcon amount={raiseTo} size={14} />
              <span>{raiseTo}</span>
            </button>
          </div>
        </div>
      )}

      {/* Primary single-row action bar */}
      <div className="hm-action-bar">
        {view.phase === 'hand_over' ? (
          me.eliminated ? (
            <div className="hm-wait-pill">你已出局，正在观看剩余牌手对决…</div>
          ) : iAmReady ? (
            <div className="hm-wait-pill">
              已就绪（{readyHumans}/{Math.max(1, aliveHumans.length)}），等待其他玩家点下一手…
            </div>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onAction({ type: 'next_hand' })}
              className="hm-btn hm-btn-primary w-full"
            >
              进入下一手
              {aliveHumans.length > 1 ? `（${readyHumans}/${aliveHumans.length}）` : ''}
            </button>
          )
        ) : view.phase === 'finished' ? (
          <div className="hm-wait-pill">本局德州扑克已结束</div>
        ) : isMyTurn && bounds ? (
          <div className="grid grid-cols-3 gap-2 w-full">
            <button
              type="button"
              disabled={busy || !bounds.canFold}
              onClick={() => void onAction({ type: 'fold' })}
              className={`hm-btn hm-btn-fold ${bounds.canCheck ? 'opacity-75' : ''}`}
              title={bounds.canCheck ? '当前可直接免费过牌' : '放弃本手底池'}
            >
              弃牌
            </button>

            {bounds.canCheck ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void onAction({ type: 'check' })}
                className="hm-btn hm-btn-primary"
              >
                过牌
              </button>
            ) : (
              <button
                type="button"
                disabled={busy || !bounds.canCall}
                onClick={() => void onAction({ type: 'call' })}
                className="hm-btn hm-btn-primary gap-1"
              >
                <span>{bounds.isAllInOnlyCall ? '全下' : '跟注'}</span>
                <ChipIcon amount={bounds.callAmount} size={15} />
                <span>{bounds.callAmount}</span>
              </button>
            )}

            <button
              type="button"
              disabled={busy || !bounds.canRaise}
              onClick={() => setRaiseOpen((o) => !o)}
              className={`hm-btn hm-btn-raise ${raiseOpen ? 'is-open' : ''}`}
            >
              {!bounds.canRaise
                ? '不可加注'
                : raiseOpen
                  ? '收起尺度'
                  : view.currentBet === 0
                    ? '下注'
                    : '加注'}
            </button>
          </div>
        ) : (
          <div className="hm-wait-pill">
            {currentActor ? `轮到 ${currentActor.nickname} 思考…` : '发牌中…'}
          </div>
        )}
      </div>
    </div>
  );
}
