import { useEffect, useRef, useState } from 'react';
import { BookOpen } from 'lucide-react';
import type { HoldemAction, HoldemView, RoomState } from '@partygame/shared';
import { sound } from '../../lib/sound';
import { EmoteButton } from '../EmoteBar';
import { HoldemActionDock } from './HoldemActionDock';
import { ChipIcon } from './HoldemCards';
import { HoldemGuideModal, HoldemLogStrip } from './HoldemPanels';
import { HoldemTable } from './HoldemTable';
import './holdem.css';

interface Props {
  room: RoomState;
  view: HoldemView;
  mySeatIndex: number | null;
  onAction: (action: HoldemAction) => Promise<void>;
  onEmote: (emoteId: string) => void;
}

export function HoldemGameView({ room, view, mySeatIndex, onAction, onEmote }: Props) {
  const [busy, setBusy] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const prevSeq = useRef(view.seq);
  const prevCommunityLen = useRef(view.community.length);
  const prevPhase = useRef(view.phase);

  // Subtle sound cues on street deals, turn arrival, and hand showdown
  useEffect(() => {
    if (view.seq === prevSeq.current) return;
    if (view.phase === 'finished' && prevPhase.current !== 'finished') {
      sound.playWin();
    } else if (view.phase === 'hand_over' && prevPhase.current === 'playing') {
      const won = mySeatIndex !== null && view.lastAwards.some((a) => a.winners.includes(mySeatIndex));
      if (won) sound.playCapture();
      else sound.playStep();
    } else if (view.community.length > prevCommunityLen.current) {
      sound.playMove();
    } else if (view.phase === 'playing' && view.currentSeat === mySeatIndex) {
      sound.playStep();
    }
    prevSeq.current = view.seq;
    prevCommunityLen.current = view.community.length;
    prevPhase.current = view.phase;
  }, [view.seq, view.phase, view.community.length, view.currentSeat, view.lastAwards, mySeatIndex]);

  const handleAction = async (action: HoldemAction) => {
    if (busy) return;
    setBusy(true);
    try {
      await onAction(action);
    } finally {
      setBusy(false);
    }
  };

  const myRoomSeat = mySeatIndex !== null ? room.seats.find((s) => s.seatIndex === mySeatIndex) : undefined;
  const aliveCount = view.players.filter((p) => !p.eliminated).length;

  return (
    <div className="hm-root">
      {/* Compact top info bar */}
      <div className="hm-topbar">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="hm-info-chip is-dark">
            {view.config.mode === 'hands'
              ? `第 ${view.handNumber} / ${view.config.handLimit} 手`
              : `SNG · 第 ${view.handNumber} 手`}
          </span>
          <span className="hm-info-chip">
            <ChipIcon amount={view.bigBlind} size={13} />
            盲注 {view.smallBlind}/{view.bigBlind}
          </span>
          <span className="hm-info-chip is-phone-hidden">在桌 {aliveCount} 人</span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="hm-tool-btn"
            aria-label="查看牌型大小与规则"
          >
            <BookOpen size={14} />
            <span className="tool-label">牌型</span>
          </button>
          <HoldemLogStrip view={view} compact />
          <EmoteButton onSend={onEmote} toolClassName="hm-tool-btn" drop="down" />
        </div>
      </div>

      {/* Main walnut-and-felt poker table (includes my bottom seat, cards & chips) */}
      <HoldemTable view={view} seats={room.seats} mySeatIndex={mySeatIndex} myRoomSeat={myRoomSeat} />

      {/* Compact single-row betting action bar (raise tray pops upward as overlay) */}
      <HoldemActionDock
        view={view}
        mySeatIndex={mySeatIndex}
        busy={busy}
        onAction={handleAction}
      />

      {guideOpen && <HoldemGuideModal onClose={() => setGuideOpen(false)} />}
    </div>
  );
}
