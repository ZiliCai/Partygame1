import { useEffect, useMemo, useRef, useState } from 'react';
import { Footprints, Hash, Swords, Trophy, Undo2 } from 'lucide-react';
import {
  xqCanRequest,
  xqFindKing,
  xqLegalTargets,
  xqPieceName,
  xqSideName,
  xqUndoCount,
  type RoomState,
  type XqAction,
  type XqView,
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
import { XiangqiBoard, XqPieceIcon } from './XiangqiBoard';

interface Props {
  room: RoomState;
  view: XqView;
  mySeatIndex: number | null;
  onAction: (action: XqAction) => Promise<void>;
  onEmote: (emoteId: string) => void;
}

const END_TEXT: Record<string, string> = {
  checkmate: '绝杀',
  stalemate: '困毙（无子可走）',
  resign: '对方认输',
  perpetual_check: '对方长将判负',
  repetition: '三次重复局面，和棋',
  move_limit: '60 回合未吃子，和棋',
  material: '双方无进攻子力，和棋',
  agreed: '双方同意和棋',
};

export function XiangqiGameView({ room, view, mySeatIndex, onAction, onEmote }: Props) {
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [sheet, setSheet] = useState<'rules' | 'log' | null>(null);
  const prevMoves = useRef(view.moves.length);
  const prevPhase = useRef(view.phase);

  const me = view.players.find((p) => p.seatIndex === mySeatIndex) ?? null;
  const bottom = me ?? view.players.find((p) => p.side === 1) ?? view.players[0];
  const top = view.players.find((p) => p.seatIndex !== bottom.seatIndex) ?? view.players[1];
  const flipped = bottom.side === -1;
  const isMyTurn = me !== null && view.phase === 'play' && !view.request && view.side === me.side;
  const last = view.moves.length > 0 ? view.moves[view.moves.length - 1] : null;
  const toMove = view.players.find((p) => p.side === view.side);

  useEffect(() => {
    setSelected(null);
    if (view.moves.length > prevMoves.current) {
      const m = view.moves[view.moves.length - 1];
      if (m.check) sound.playTension();
      else if (m.captured !== 0) sound.playCapture();
      else sound.playStep();
    }
    prevMoves.current = view.moves.length;
    if (view.phase === 'finished' && prevPhase.current !== 'finished') sound.playWin();
    prevPhase.current = view.phase;
  }, [view.moves, view.phase]);

  const targets = useMemo(
    () => (selected !== null && isMyTurn ? xqLegalTargets(view.board, selected) : []),
    [selected, isMyTurn, view.board],
  );

  const submit = async (action: XqAction) => {
    if (busy) return;
    setBusy(true);
    try {
      await onAction(action);
    } finally {
      setBusy(false);
    }
  };

  const onTap = (cell: number) => {
    if (!isMyTurn || busy || !me) return;
    const piece = view.board[cell];
    if (selected !== null && targets.includes(cell)) {
      void submit({ type: 'move', from: selected, to: cell });
      return;
    }
    if (piece !== 0 && (piece > 0 ? 1 : -1) === me.side) {
      setSelected(cell === selected ? null : cell);
      return;
    }
    setSelected(null);
  };

  const names = view.players.map((p) => p.nickname);
  const checkedKing = view.phase === 'play' && view.inCheck ? xqFindKing(view.board, view.side) : null;

  const card = (p: typeof bottom) => {
    const seat = room.seats.find((s) => s.seatIndex === p.seatIndex);
    const active = view.phase === 'play' && (view.request ? view.request.fromSeat !== p.seatIndex : view.side === p.side);
    const mine = view.moves.filter((m) => (m.piece > 0 ? 1 : -1) === p.side);
    const taken = mine.filter((m) => m.captured !== 0).map((m) => m.captured);
    return (
      <ClassicPlayerCard
        player={p}
        seat={seat}
        isMe={p.seatIndex === mySeatIndex}
        active={active}
        alert={view.phase === 'play' && view.inCheck && view.side === p.side ? '被将军' : null}
        piece={<XqPieceIcon cell={p.side} size={22} />}
        stats={
          <>
            <span className="inline-flex items-center gap-1"><Footprints size={12} />{mine.length}</span>
            <span className="inline-flex items-center gap-1"><Swords size={12} />{taken.length}</span>
            {taken.length > 0 && (
              <span className="inline-flex -space-x-1.5">
                {taken.slice(-6).map((c, i) => <XqPieceIcon key={i} cell={c} size={15} />)}
              </span>
            )}
            {view.phase === 'finished' && view.winners.length === 1 && view.winners[0] === p.seatIndex && (
              <span className="inline-flex items-center gap-0.5 text-amber-700"><Trophy size={12} />胜</span>
            )}
          </>
        }
        detail={[
          { icon: <XqPieceIcon cell={p.side} size={16} />, label: '执子', value: `${xqSideName(p.side)}${p.side === 1 ? '（先走）' : ''}` },
          { icon: <Footprints size={14} />, label: '已走', value: `${mine.length} 步` },
          { icon: <Swords size={14} />, label: '吃子', value: taken.length ? taken.map((c) => xqPieceName(c)).join(' ') : '0' },
          { icon: <Undo2 size={14} />, label: '悔棋', value: `${p.undosUsed} 次` },
        ]}
      />
    );
  };

  const asker = view.request ? view.players.find((p) => p.seatIndex === view.request!.fromSeat) : undefined;
  const undoN = view.request?.kind === 'undo' ? xqUndoCount({ ...view, keys: [] }, view.request.fromSeat) : 0;
  const winner = view.winners.length === 1 ? view.players.find((p) => p.seatIndex === view.winners[0]) : undefined;
  const round = Math.floor(view.moves.length / 2) + 1;

  return (
    <div className="classic-game">
      <div className="classic-status">
        <div className="flex items-center gap-2 min-w-0 text-xs font-bold text-[#2C241D]">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#F3EDE2] px-2 py-0.5 text-[#5C4F42]">
            <Hash size={12} />
            {round}
          </span>
          {view.phase === 'finished' ? (
            <span className="inline-flex items-center gap-1 text-emerald-800 [overflow-wrap:anywhere]">
              <Trophy size={14} />
              {winner ? `${winner.nickname} 获胜 · ${END_TEXT[view.endReason ?? 'checkmate']}` : END_TEXT[view.endReason ?? 'agreed']}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 [overflow-wrap:anywhere]">
              {toMove && <XqPieceIcon cell={toMove.side} size={16} />}
              {isMyTurn ? (view.inCheck ? '你被将军了，快应将' : '轮到你走棋') : `${toMove?.nickname ?? ''} 走棋中`}
            </span>
          )}
        </div>
        <EmoteButton onSend={onEmote} />
      </div>

      {card(top)}

      <XiangqiBoard
        board={view.board}
        flipped={flipped}
        selected={selected}
        targets={targets}
        lastMove={last ? { from: last.from, to: last.to } : null}
        checkedKing={checkedKing}
        interactive={isMyTurn && !busy}
        onTap={onTap}
      />

      {card(bottom)}

      <ClassicRequestBanner
        request={view.request}
        mySeat={mySeatIndex}
        askerName={asker?.nickname ?? ''}
        undoSize={`${undoN} 步`}
        busy={busy}
        onRespond={(accept) => void submit({ type: 'respond', accept })}
        onCancel={() => void submit({ type: 'cancel_request' })}
      />

      {me && view.phase === 'play' && (
        <ClassicActions
          canUndo={xqCanRequest({ ...view, keys: [] }, me.seatIndex, 'undo')}
          canDraw={xqCanRequest({ ...view, keys: [] }, me.seatIndex, 'draw')}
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
        <ClassicSheet title="中国象棋规则" onClose={() => setSheet(null)}>
          <div className="space-y-2 text-xs leading-relaxed text-[#4A3F33]">
            <p>红方先走，双方轮流走一步。点自己的棋子，绿点是能走到的位置，红色虚线圈是能吃的子；再点目标位置就走过去。蓝色框和蓝圈标出上一步。</p>
            <p><b>走法：</b>车走直线；马走日字，紧挨着的一格有子就「蹩马腿」走不了；象（相）走田字、不能过河，田字中心有子叫「塞象眼」；仕（士）和将（帅）不出九宫；炮不吃子时同车，吃子必须隔一个子；兵（卒）过河前只能前进，过河后可以左右走。</p>
            <p><b>将帅不能照面：</b>同一条直线上中间没有棋子时，将帅不能相对。任何走法都不能让自己的将帅被吃（不能送将）。</p>
            <p><b>胜负：</b>把对方将死，或对方无子可走（困毙）就获胜；认输则对方获胜。</p>
            <p><b>长将与和棋（简化）：</b>同一局面第三次出现时，若其中一方每一步都在将军、另一方没有，长将的一方判负；其他重复局面一律判和（长捉等细则不单独判）。60 回合（120 步）没有吃子判和；双方都没有车马炮兵也判和。</p>
            <p><b>悔棋、求和：</b>都需要对方同意。悔棋退回你的上一步（对方已应着时连同对方那步一起退回）。被拒绝后要再走一步才能重新提。第 10 步之后才能求和。和 AI 练棋时，AI 总会同意悔棋。</p>
          </div>
        </ClassicSheet>
      )}
      {sheet === 'log' && (
        <ClassicLogSheet
          title="棋谱"
          moves={view.moves.map((m, n) => ({ n, text: m.notation, side: (m.piece > 0 ? 0 : 1) as 0 | 1 }))}
          log={view.log}
          names={names}
          onClose={() => setSheet(null)}
        />
      )}
    </div>
  );
}
