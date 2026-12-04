import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { DRAW_BATCH_MAX, DRAW_SIZES, type DrawAction, type DrawStroke, type DrawStrokeMsg, type DrawView, type RoomState } from '@partygame/shared';
import { emitAck, getSocket } from '../../lib/socket';
import { sound } from '../../lib/sound';
import { EmoteButton } from '../EmoteBar';
import { DrawBoard, type DrawBoardHandle } from './DrawBoard';
import {
  DrawChooseOverlay,
  DrawFeed,
  DrawPlayers,
  DrawRevealOverlay,
  DrawRulesSheet,
  DrawTimer,
  DrawTools,
  DrawWordBar,
  type DrawTool,
} from './DrawParts';
import './draw.css';

interface Props {
  room: RoomState;
  view: DrawView;
  mySeatIndex: number | null;
  onAction: (action: DrawAction) => Promise<void>;
  onEmote: (emoteId: string) => void;
  onError: (message: string) => void;
}

interface Batch {
  id: number;
  from: number;
  pts: number[];
  c?: number;
  w?: number;
  e?: boolean;
}

/** Shortest gap between two stroke batches: enough for live drawing, well inside the server's event limit. */
const SEND_GAP_MS = 70;

const cloneStrokes = (s: DrawStroke[]) => s.map((x) => ({ ...x, p: x.p.slice() }));
/** Cheap fingerprint of a canvas: number of strokes and of points. */
const inkOf = (s: DrawStroke[]) => `${s.length}:${s.reduce((n, x) => n + x.p.length, 0)}`;

function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

export function DrawGameView({ room, view, mySeatIndex, onAction, onEmote, onError }: Props) {
  const me = mySeatIndex;
  const [busy, setBusy] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [tool, setTool] = useState<DrawTool>({ c: 0, w: DRAW_SIZES[1], e: false });

  // ---- The canvas model: what is on the paper, kept outside React so points paint at once. ----
  const strokesRef = useRef<DrawStroke[]>(cloneStrokes(view.strokes));
  const [version, setVersion] = useState(0);
  const boardRef = useRef<DrawBoardHandle>(null);
  const turnRef = useRef(view.turnNo);
  const syncedRef = useRef<DrawView | null>(null);
  const latestRef = useRef<DrawView>(view);
  const offsetRef = useRef(view.serverNow - Date.now());
  // Drawer side: points waiting to go out, one batch in flight at a time.
  const queueRef = useRef<Batch[]>([]);
  const inflightRef = useRef(false);
  const lastSentRef = useRef(0);
  const pumpTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushWaiters = useRef<Array<() => void>>([]);
  const penDownRef = useRef(false);
  const pendingEdits = useRef(0);

  const isDrawer = view.phase === 'draw' && me !== null && me === view.drawerSeat;
  const isDrawerRef = useRef(isDrawer);
  isDrawerRef.current = isDrawer;

  const bump = () => setVersion((v) => v + 1);

  /** Take the server's canvas, unless the drawer has points or edits of their own still on the way. */
  const syncFrom = useCallback((v: DrawView) => {
    syncedRef.current = v;
    latestRef.current = v;
    offsetRef.current = v.serverNow - Date.now();
    if (v.turnNo !== turnRef.current) {
      turnRef.current = v.turnNo;
      queueRef.current = [];
      strokesRef.current = cloneStrokes(v.strokes);
      bump();
      return;
    }
    const mine = v.phase === 'draw' && me !== null && me === v.drawerSeat;
    if (mine) {
      const settled = !penDownRef.current && queueRef.current.length === 0 && !inflightRef.current && pendingEdits.current === 0;
      if (!settled || inkOf(v.strokes) === inkOf(strokesRef.current)) return;
    }
    strokesRef.current = cloneStrokes(v.strokes);
    bump();
  }, [me]);

  // Room state arrives on the socket in order with the stroke batches, so both are handled right there.
  useEffect(() => {
    const socket = getSocket();
    const onState = (r: RoomState) => {
      if (r.code === room.code && r.gameType === 'draw' && r.game) syncFrom(r.game as DrawView);
    };
    const onStroke = (payload: { code: string; stroke: DrawStrokeMsg }) => {
      const m = payload.stroke;
      if (payload.code !== room.code || !m || m.turn !== turnRef.current || isDrawerRef.current) return;
      const list = strokesRef.current;
      if (m.from === 0) {
        if (m.id !== list.length) return;
        list.push({ c: m.c ?? 0, w: m.w ?? DRAW_SIZES[1], ...(m.e ? { e: true } : {}), p: m.pts.slice() });
        boardRef.current?.paintFrom(m.id, 0);
        return;
      }
      const s = list[m.id];
      if (!s || m.id !== list.length - 1 || s.p.length / 2 !== m.from) return;
      s.p.push(...m.pts);
      boardRef.current?.paintFrom(m.id, m.from);
    };
    socket.on('room:state', onState);
    socket.on('game:stroke', onStroke);
    return () => {
      socket.off('room:state', onState);
      socket.off('game:stroke', onStroke);
    };
  }, [room.code, syncFrom]);

  // A view that did not come through room:state (joining, reconnecting).
  useEffect(() => {
    if (syncedRef.current !== view) syncFrom(view);
  }, [view, syncFrom]);

  const settleFlush = () => {
    if (queueRef.current.length === 0 && !inflightRef.current) {
      const waiters = flushWaiters.current.splice(0);
      for (const w of waiters) w();
    }
  };

  const pump = () => {
    if (pumpTimer.current) return;
    if (inflightRef.current) return;
    const batch = queueRef.current[0];
    if (!batch) {
      settleFlush();
      return;
    }
    const wait = lastSentRef.current + SEND_GAP_MS - Date.now();
    if (wait > 0) {
      pumpTimer.current = setTimeout(() => {
        pumpTimer.current = null;
        pump();
      }, wait);
      return;
    }
    queueRef.current.shift();
    inflightRef.current = true;
    lastSentRef.current = Date.now();
    const stroke: DrawStrokeMsg = { turn: turnRef.current, id: batch.id, from: batch.from, pts: batch.pts };
    if (batch.from === 0) Object.assign(stroke, { c: batch.c, w: batch.w, ...(batch.e ? { e: true } : {}) });
    emitAck((cb) => getSocket().emit('game:stroke', { code: room.code, stroke }, cb))
      .then(() => {
        inflightRef.current = false;
        pump();
      })
      .catch((err: unknown) => {
        // Out of step with the server (turn over, too much ink…): start again from its canvas.
        inflightRef.current = false;
        queueRef.current = [];
        strokesRef.current = cloneStrokes(latestRef.current.strokes);
        bump();
        settleFlush();
        if (latestRef.current.phase === 'draw' && latestRef.current.turnNo === stroke.turn) {
          onError(err instanceof Error ? err.message : '这一笔没画上');
        }
      });
  };

  const enqueue = (id: number, from: number, x: number, y: number, meta?: { c: number; w: number; e: boolean }) => {
    const q = queueRef.current;
    const last = q[q.length - 1];
    if (last && last.id === id && last.from + last.pts.length / 2 === from && last.pts.length + 2 <= DRAW_BATCH_MAX) {
      last.pts.push(x, y);
    } else {
      q.push({ id, from, pts: [x, y], ...(meta ?? {}) });
    }
    pump();
  };

  const flush = () =>
    new Promise<void>((resolve) => {
      flushWaiters.current.push(resolve);
      pump();
      settleFlush();
    });

  const onBegin = (x: number, y: number) => {
    penDownRef.current = true;
    const list = strokesRef.current;
    const id = list.length;
    list.push({ c: tool.c, w: tool.w, ...(tool.e ? { e: true } : {}), p: [x, y] });
    boardRef.current?.paintFrom(id, 0);
    enqueue(id, 0, x, y, { c: tool.c, w: tool.w, e: tool.e });
  };
  const onPoint = (x: number, y: number) => {
    const list = strokesRef.current;
    const id = list.length - 1;
    const s = list[id];
    if (!s) return;
    const from = s.p.length / 2;
    s.p.push(x, y);
    boardRef.current?.paintFrom(id, from);
    enqueue(id, from, x, y);
  };
  const onEnd = () => {
    penDownRef.current = false;
    pump();
  };

  useEffect(() => () => {
    if (pumpTimer.current) clearTimeout(pumpTimer.current);
  }, []);

  const act = async (action: DrawAction) => {
    if (busy) return false;
    setBusy(true);
    try {
      await onAction(action);
      return true;
    } catch {
      return false;
    } finally {
      setBusy(false);
    }
  };

  /** Undo and clear wait for every point to reach the server first, so the right stroke goes. */
  const edit = async (kind: 'undo' | 'clear') => {
    await flush();
    pendingEdits.current += 1;
    const before = cloneStrokes(strokesRef.current);
    if (kind === 'undo') strokesRef.current.pop();
    else strokesRef.current = [];
    bump();
    const ok = await act({ type: kind });
    pendingEdits.current -= 1;
    if (!ok) {
      strokesRef.current = before;
      bump();
    }
  };

  // ---- Sounds: a new turn, someone guessing right. ----
  const prevRef = useRef({ turn: view.turnNo, phase: view.phase, guessed: view.guessedSeats.length });
  useEffect(() => {
    const prev = prevRef.current;
    if (view.phase === 'finished' && prev.phase !== 'finished') sound.playWin();
    else if (view.turnNo !== prev.turn && view.phase === 'choose' && view.drawerSeat === me) sound.playFinalRound();
    else if (view.guessedSeats.length > prev.guessed) {
      if (me !== null && view.guessedSeats[view.guessedSeats.length - 1] === me) sound.playWin();
      else sound.playEmote();
    } else if (view.phase === 'reveal' && prev.phase === 'draw') sound.playCapture();
    prevRef.current = { turn: view.turnNo, phase: view.phase, guessed: view.guessedSeats.length };
  }, [view.turnNo, view.phase, view.guessedSeats, view.drawerSeat, me]);

  const timed = view.phase !== 'finished';
  const now = useNow(timed);
  const left = Math.max(0, Math.ceil((view.phaseEndsAt - (now + offsetRef.current)) / 1000));
  const total = view.phase === 'draw' ? view.config.drawSeconds : view.phase === 'choose' ? 15 : 6;

  // Last ten seconds of a drawing: a soft tick for everyone still guessing.
  const tickRef = useRef(left);
  useEffect(() => {
    if (view.phase === 'draw' && left !== tickRef.current && left > 0 && left <= 5) sound.playStep();
    tickRef.current = left;
  }, [left, view.phase]);

  return (
    <div className="draw-root">
      <div className="draw-topbar">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="draw-pill is-dark">
            第 {Math.min(view.round, view.config.rounds)} / {view.config.rounds} 轮
          </span>
          {timed && <DrawTimer seconds={left} total={total} hurry={view.phase === 'draw'} />}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button type="button" onClick={() => setRulesOpen(true)} className="draw-pill is-button" aria-label="你画我猜规则">
            <BookOpen size={14} />
            <span>规则</span>
          </button>
          <EmoteButton onSend={onEmote} toolClassName="draw-pill is-button" drop="down" />
        </div>
      </div>

      <div className="draw-layout">
        <aside className="draw-side">
          <DrawPlayers view={view} seats={room.seats} me={me} />
        </aside>

        <section className="draw-main">
          <DrawWordBar view={view} me={me} />
          <DrawBoard
            ref={boardRef}
            strokes={strokesRef}
            version={version}
            canDraw={isDrawer}
            onBegin={onBegin}
            onPoint={onPoint}
            onEnd={onEnd}
          >
            {view.phase === 'choose' && (
              <DrawChooseOverlay view={view} me={me} busy={busy} onChoose={(index) => void act({ type: 'choose', index })} />
            )}
            {(view.phase === 'reveal' || view.phase === 'finished') && <DrawRevealOverlay view={view} seats={room.seats} />}
          </DrawBoard>
          {isDrawer && (
            <DrawTools
              tool={tool}
              setTool={setTool}
              canUndo={view.strokes.length > 0 || strokesRef.current.length > 0}
              busy={busy}
              onUndo={() => void edit('undo')}
              onClear={() => void edit('clear')}
              onEnd={() => void flush().then(() => act({ type: 'end' }))}
            />
          )}
        </section>

        <section className="draw-chat">
          <DrawFeed view={view} me={me} onSend={(text) => act({ type: 'guess', text })} />
        </section>
      </div>

      {rulesOpen && <DrawRulesSheet onClose={() => setRulesOpen(false)} />}
    </div>
  );
}
