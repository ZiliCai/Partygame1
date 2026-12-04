import { useEffect, useRef, useState } from 'react';
import { Check, CircleDot, Hash, Trophy, Undo2, X } from 'lucide-react';
import {
  gomokuCanRequest,
  gomokuColorName,
  gomokuPointName,
  gomokuUndoCount,
  type GomokuAction,
  type GomokuView,
  type RoomState,
} from '@partygame/shared';
import { EmoteButton } from '../EmoteBar';
import { sound } from '../../lib/sound';
import {
  ClassicActions,
  ClassicLogLine,
  ClassicLogSheet,
  ClassicPlayerCard,
  ClassicRequestBanner,
  ClassicSheet,
} from '../classic/ClassicParts';
import { GomokuBoard, StoneIcon } from './GomokuBoard';

interface Props {
  room: RoomState;
  view: GomokuView;
  mySeatIndex: number | null;
  onAction: (action: GomokuAction) => Promise<void>;
  onEmote: (emoteId: string) => void;
}

const END_TEXT: Record<string, string> = {
  five: '连成五子',
  resign: '对方认输',
  full: '棋盘下满，和棋',
  agreed: '双方同意和棋',
};

export function GomokuGameView({ room, view, mySeatIndex, onAction, onEmote }: Props) {
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<number | null>(null);
  const [sheet, setSheet] = useState<'rules' | 'log' | null>(null);
  // The stone that just came down (ours or the opponent's) falls in; nothing falls on load or undo.
  const [dropIdx, setDropIdx] = useState<number | null>(null);
  const prevMoves = useRef(view.moves.length);
  const prevPhase = useRef(view.phase);

  const me = view.players.find((p) => p.seatIndex === mySeatIndex) ?? null;
  const bottom = me ?? view.players[0];
  const top = view.players.find((p) => p.seatIndex !== bottom.seatIndex) ?? view.players[1];
  const isMyTurn = me !== null && view.phase === 'play' && !view.request && view.currentSeat === me.seatIndex;
  const lastIdx = view.moves.length > 0 ? view.moves[view.moves.length - 1] : null;
  const toMove = view.players.find((p) => p.seatIndex === view.currentSeat);

  // A new stone or an undo clears the picked point.
  useEffect(() => {
    setPreview(null);
    if (view.moves.length > prevMoves.current) {
      sound.playStep();
      setDropIdx(view.moves[view.moves.length - 1]);
    } else if (view.moves.length < prevMoves.current) {
      setDropIdx(null);
    }
    prevMoves.current = view.moves.length;
    if (view.phase === 'finished' && prevPhase.current !== 'finished') sound.playWin();
    prevPhase.current = view.phase;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a change in the number of stones matters
  }, [view.moves.length, view.phase]);

  const submit = async (action: GomokuAction) => {
    if (busy) return;
    setBusy(true);
    try {
      await onAction(action);
    } finally {
      setBusy(false);
    }
  };

  const onTap = (idx: number) => {
    if (!isMyTurn || busy || view.board[idx] !== -1) return;
    // Tap once to aim, again on the same point (or the button) to place.
    if (preview === idx) void submit({ type: 'place', idx });
    else setPreview(idx);
  };

  const names = view.players.map((p) => p.nickname);
  const card = (p: typeof bottom) => {
    const seat = room.seats.find((s) => s.seatIndex === p.seatIndex);
    const active = view.phase === 'play' && (view.request ? view.request.fromSeat !== p.seatIndex : view.currentSeat === p.seatIndex);
    return (
      <ClassicPlayerCard
        player={p}
        seat={seat}
        isMe={p.seatIndex === mySeatIndex}
        active={active}
        piece={<StoneIcon color={p.color} size={20} />}
        stats={
          <>
            <span className="inline-flex items-center gap-1"><StoneIcon color={p.color} size={12} />{p.stones}</span>
            {p.undosUsed > 0 && <span className="inline-flex items-center gap-0.5"><Undo2 size={12} />{p.undosUsed}</span>}
            {view.phase === 'finished' && view.winners.length === 1 && view.winners[0] === p.seatIndex && (
              <span className="inline-flex items-center gap-0.5 text-amber-700"><Trophy size={12} />胜</span>
            )}
          </>
        }
        detail={[
          { icon: <StoneIcon color={p.color} size={14} />, label: '执子', value: `${gomokuColorName(p.color)}棋${p.color === 0 ? '（先行）' : ''}` },
          { icon: <CircleDot size={14} />, label: '已落子', value: `${p.stones} 手` },
          { icon: <Undo2 size={14} />, label: '悔棋', value: `${p.undosUsed} 次` },
        ]}
      />
    );
  };

  const asker = view.request ? view.players.find((p) => p.seatIndex === view.request!.fromSeat) : undefined;
  const undoN = view.request && view.request.kind === 'undo' ? gomokuUndoCount(view, view.request.fromSeat) : 0;
  const winner = view.winners.length === 1 ? view.players.find((p) => p.seatIndex === view.winners[0]) : undefined;

  return (
    <div className="classic-game">
      <div className="classic-status">
        <div className="flex items-center gap-2 min-w-0 text-xs font-bold text-[#2C241D]">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#F3EDE2] px-2 py-0.5 text-[#5C4F42]">
            <Hash size={12} />
            {view.moves.length}
          </span>
          {view.phase === 'finished' ? (
            <span className="inline-flex items-center gap-1 text-emerald-800 [overflow-wrap:anywhere]">
              <Trophy size={14} />
              {winner ? `${winner.nickname} 获胜 · ${END_TEXT[view.endReason ?? 'five']}` : END_TEXT[view.endReason ?? 'agreed']}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 [overflow-wrap:anywhere]">
              {toMove && <StoneIcon color={toMove.color} size={14} />}
              {isMyTurn ? '轮到你落子' : `${toMove?.nickname ?? ''} 落子中`}
            </span>
          )}
        </div>
        <EmoteButton onSend={onEmote} />
      </div>

      {card(top)}

      <GomokuBoard
        size={view.size}
        board={view.board}
        lastIdx={lastIdx}
        dropIdx={dropIdx}
        winLine={view.winLine}
        preview={preview}
        previewColor={me?.color ?? 0}
        interactive={isMyTurn && !busy}
        onTap={onTap}
      />

      {preview !== null && isMyTurn && (
        <div className="classic-confirm">
          <button type="button" onClick={() => setPreview(null)} className="classic-btn inline-flex items-center gap-1 py-2.5 px-4">
            <X size={15} />
            取消
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void submit({ type: 'place', idx: preview })}
            className="classic-btn is-primary inline-flex items-center gap-1.5 py-2.5 px-6 text-sm"
          >
            <Check size={16} />
            落子 {gomokuPointName(preview, view.size)}
          </button>
        </div>
      )}

      {card(bottom)}

      <ClassicRequestBanner
        request={view.request}
        mySeat={mySeatIndex}
        askerName={asker?.nickname ?? ''}
        undoSize={`${undoN} 手`}
        busy={busy}
        onRespond={(accept) => void submit({ type: 'respond', accept })}
        onCancel={() => void submit({ type: 'cancel_request' })}
      />

      {me && view.phase === 'play' && (
        <ClassicActions
          canUndo={gomokuCanRequest(view, me.seatIndex, 'undo')}
          canDraw={gomokuCanRequest(view, me.seatIndex, 'draw')}
          busy={busy}
          onUndo={() => void submit({ type: 'request', kind: 'undo' })}
          onDraw={() => void submit({ type: 'request', kind: 'draw' })}
          onResign={() => void submit({ type: 'resign' })}
          onRules={() => setSheet('rules')}
          onLog={() => setSheet('log')}
        />
      )}
      {(!me || view.phase !== 'play') && (
        <div className="grid grid-cols-2 gap-1.5">
          <button type="button" onClick={() => setSheet('log')} className="classic-action">棋谱</button>
          <button type="button" onClick={() => setSheet('rules')} className="classic-action">规则</button>
        </div>
      )}

      <ClassicLogLine log={view.log} names={names} />

      {sheet === 'rules' && (
        <ClassicSheet title="五子棋规则" onClose={() => setSheet(null)}>
          <div className="space-y-2 text-xs leading-relaxed text-[#4A3F33]">
            <p>15×15 棋盘，黑棋先行，双方轮流在交叉点上落一子。</p>
            <p>横、竖、斜任一方向先连成五子（或更长）者获胜。本房为<b>无禁手</b>规则，黑棋没有三三、四四、长连的限制。</p>
            <p>落子：点一下交叉点瞄准（出现红圈和十字线），再点一次同一点或按「落子」确认。</p>
            <p>悔棋：需要对方同意。轮到对方时悔棋退回你刚下的 1 手；对方已经应了一手时退回 2 手。被拒绝后，要再下一手才能重新请求。</p>
            <p>求和：第 10 手之后可以提出，对方同意即和棋。棋盘下满也算和棋。认输则对方直接获胜。</p>
            <p>和 AI 练棋时，AI 总会同意悔棋。</p>
          </div>
        </ClassicSheet>
      )}
      {sheet === 'log' && (
        <ClassicLogSheet
          title="棋谱"
          moves={view.moves.map((idx, n) => ({ n, text: `${n % 2 === 0 ? '黑' : '白'} ${gomokuPointName(idx, view.size)}`, side: (n % 2) as 0 | 1 }))}
          log={view.log}
          names={names}
          onClose={() => setSheet(null)}
        />
      )}
    </div>
  );
}
