import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen } from 'lucide-react';
import {
  findLegalPlays,
  isBombKind,
  resolveCombos,
  type DengyanAction,
  type DengyanCard,
  type DengyanView,
  type RoomState,
} from '@partygame/shared';
import { sound } from '../../lib/sound';
import { EmoteButton } from '../EmoteBar';
import { DengyanHandDock } from './DengyanHandDock';
import { DengyanGuideModal, DengyanLogStrip } from './DengyanPanels';
import { DengyanTable } from './DengyanTable';
import './dengyan.css';

interface Props {
  room: RoomState;
  view: DengyanView;
  mySeatIndex: number | null;
  onAction: (action: DengyanAction) => Promise<void>;
  onEmote: (emoteId: string) => void;
}

export function DengyanGameView({ room, view, mySeatIndex, onAction, onEmote }: Props) {
  const [busy, setBusy] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [selected, setSelected] = useState<DengyanCard[]>([]);
  const [hintIdx, setHintIdx] = useState(0);
  const prevRef = useRef({ seq: view.seq, playSeq: view.lastPlay?.seq ?? -1, phase: view.phase });

  // Clear selection whenever turn or round advances
  useEffect(() => {
    setSelected([]);
    setHintIdx(0);
  }, [view.seq, view.roundNumber]);

  useEffect(() => {
    const prev = prevRef.current;
    const playSeq = view.lastPlay?.seq ?? -1;
    if (view.seq === prev.seq) return;
    if (view.phase === 'finished' && prev.phase !== 'finished') {
      sound.playWin();
    } else if (view.phase === 'round_over' && prev.phase === 'playing') {
      sound.playCapture();
    } else if (view.lastPlay && playSeq !== prev.playSeq) {
      if (isBombKind(view.lastPlay.combo.kind)) sound.playCapture();
      else sound.playMove();
    } else if (view.phase === 'playing' && view.currentSeat === mySeatIndex) {
      sound.playStep();
    }
    prevRef.current = { seq: view.seq, playSeq, phase: view.phase };
  }, [view.seq, view.phase, view.lastPlay, view.currentSeat, mySeatIndex]);

  const isMyTurn = view.phase === 'playing' && mySeatIndex !== null && view.currentSeat === mySeatIndex;
  const target = view.trick?.combo ?? null;

  const legalHints = useMemo(
    () => (isMyTurn ? findLegalPlays(view.myHand, target) : []),
    [isMyTurn, view.myHand, target],
  );

  const selectedCombos = useMemo(() => {
    if (selected.length === 0) return [];
    const allowSoloJoker = view.myHand.length === 1;
    return resolveCombos(selected, target, allowSoloJoker);
  }, [selected, target, view.myHand.length]);

  const activeCombo = selectedCombos[0] ?? null;
  const noPlayAtAll = isMyTurn && legalHints.length === 0 && target !== null;

  const handleAction = async (action: DengyanAction) => {
    if (busy) return;
    setBusy(true);
    try {
      await onAction(action);
    } finally {
      setBusy(false);
    }
  };

  const toggleCard = (card: DengyanCard) => {
    setSelected((prev) => (prev.includes(card) ? prev.filter((c) => c !== card) : [...prev, card]));
  };

  const handleHint = () => {
    if (legalHints.length === 0) return;
    const pick = legalHints[hintIdx % legalHints.length];
    setSelected(pick.cards);
    setHintIdx((i) => i + 1);
  };

  const handlePlay = async () => {
    if (!isMyTurn || !activeCombo) return;
    await handleAction({ type: 'play', cards: selected, rank: activeCombo.rank });
  };

  const myRoomSeat = mySeatIndex !== null ? room.seats.find((s) => s.seatIndex === mySeatIndex) : undefined;

  return (
    <div className="dy-root">
      {/* Compact top bar (includes compact log modal button to save full vertical height) */}
      <div className="dy-topbar">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="dy-info-chip is-dark">
            第 {view.roundNumber} / {view.config.totalRounds} 局
          </span>
          <span className="dy-info-chip is-phone-hidden">摸牌堆 {view.drawPileCount} 张</span>
          <span className={`dy-info-chip is-phone-hidden ${view.multiplier > 1 ? 'is-hot' : ''}`}>
            倍率 ×{view.multiplier}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="dy-tool-btn"
            aria-label="查看干瞪眼规则"
          >
            <BookOpen size={14} />
            <span className="tool-label">规则</span>
          </button>
          <DengyanLogStrip view={view} compact />
          <EmoteButton onSend={onEmote} toolClassName="dy-tool-btn" drop="down" />
        </div>
      </div>

      {/* Main indigo-felt card table (includes integrated bottom hand, score & brass turn pointer) */}
      <DengyanTable
        view={view}
        seats={room.seats}
        mySeatIndex={mySeatIndex}
        myRoomSeat={myRoomSeat}
        selected={selected}
        onToggleCard={toggleCard}
        activeCombo={activeCombo}
        noPlayAtAll={noPlayAtAll}
      />

      {/* Compact single-row play action bar right below the table */}
      <DengyanHandDock
        view={view}
        mySeatIndex={mySeatIndex}
        busy={busy}
        activeCombo={activeCombo}
        legalHintsCount={legalHints.length}
        noPlayAtAll={noPlayAtAll}
        onHint={handleHint}
        onPlay={handlePlay}
        onAction={handleAction}
      />

      {guideOpen && <DengyanGuideModal onClose={() => setGuideOpen(false)} />}
    </div>
  );
}
