import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Dices, Hammer, RotateCcw, X, Check, Lock, ChevronDown, Repeat } from 'lucide-react';
import {
  BUILDINGS,
  BUILDING_BY_KIND,
  LANDMARKS,
  LANDMARK_BY_ID,
  buildingCost,
  marketRowOf,
  rollGainPreview,
  valleyEngine,
  type BuildingKind,
  type LandmarkId,
  type RoomState,
  type ValleyAction,
  type ValleyPlayerState,
  type ValleyState,
} from '@partygame/shared';
import { sound } from '../../lib/sound';
import { DICE_ROLL_MS } from '../../lib/ludoAnimation';
import { AvatarBadge } from '../AvatarBadge';
import { Dice3D } from '../Dice3D';
import { EmoteButton } from '../EmoteBar';
import {
  BuildingArt,
  CATEGORY_STYLE,
  CoinIcon,
  CoinText,
  LandmarkArt,
  MiniBuilding,
  MonumentTile,
  NumberBadge,
  StallTile,
  TownChip,
  townGroups,
} from './ValleyPieces';
import { MarkedLog } from '../LogText';

interface ValleyGameViewProps {
  room: RoomState;
  state: ValleyState;
  mySeatIndex: number | null;
  onAction: (action: ValleyAction) => Promise<void>;
  onEmote: (emoteId: string) => void;
}

type Sheet =
  | { kind: 'building'; building: BuildingKind }
  | { kind: 'landmark'; id: LandmarkId }
  | { kind: 'player'; seat: number }
  | null;

function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** Market groups: cheap 1–5 buildings, the three 6-point estates, then 7–12. Each ordered by trigger number. */
const byNumber = (a: (typeof BUILDINGS)[number], b: (typeof BUILDINGS)[number]) => a.numbers[0] - b.numbers[0];
const MARKET_GROUPS: Array<{ key: string; label: string; kinds: BuildingKind[] }> = [
  {
    key: 'low',
    label: '小数字 1–5',
    kinds: BUILDINGS.filter((b) => marketRowOf(b.kind) === 'low' && b.category !== 'estate').sort(byNumber).map((b) => b.kind),
  },
  { key: 'estate', label: '庄园 · 自己掷出 6', kinds: BUILDINGS.filter((b) => b.category === 'estate').map((b) => b.kind) },
  { key: 'high', label: '大数字 7–12', kinds: BUILDINGS.filter((b) => marketRowOf(b.kind) === 'high').sort(byNumber).map((b) => b.kind) },
];

function signed(n: number): string {
  return n > 0 ? `+${n}` : `${n}`;
}

const has = (p: ValleyPlayerState, id: LandmarkId) => p.landmarks.includes(id);

/** The landmark this player still needs when only one is left. */
function lastLandmark(p: ValleyPlayerState) {
  const open = LANDMARKS.filter((l) => !has(p, l.id));
  return open.length === 1 ? open[0] : null;
}

/** Can win on their next build: one landmark left and the coins for it. */
function atMatchPoint(p: ValleyPlayerState): boolean {
  const last = lastLandmark(p);
  return Boolean(last && p.coins >= last.cost);
}

/** Four little pips: which landmarks this player has built. */
function LandmarkPips({ player, size = 7 }: { player: ValleyPlayerState; size?: number }) {
  return (
    <span className="inline-flex items-center gap-[2px]" aria-label={`地标 ${player.landmarks.length}/4`}>
      {LANDMARKS.map((l) => (
        <span
          key={l.id}
          className="rounded-[2px]"
          style={{
            width: size,
            height: size + 2,
            background: has(player, l.id) ? '#E9A23B' : '#E0D6C6',
            boxShadow: has(player, l.id) ? 'inset 0 -1px 0 #A87A12' : undefined,
          }}
        />
      ))}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Player chip in the dice strip                                       */
/* ------------------------------------------------------------------ */

function PlayerChip({
  player,
  isTurn,
  isMe,
  delta,
  flashKey,
  onOpen,
  seatRef,
}: {
  player: ValleyPlayerState;
  isTurn: boolean;
  isMe: boolean;
  delta?: number;
  flashKey?: string;
  onOpen: () => void;
  seatRef: (el: HTMLElement | null) => void;
}) {
  const matchPoint = atMatchPoint(player);
  const oneLeft = Boolean(lastLandmark(player));
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`relative min-w-0 flex flex-col gap-[2px] rounded-xl px-1 py-[3px] text-left transition ${
        matchPoint ? 'bg-[#FFE4E1] animate-matchpoint-ring' : isTurn ? 'bg-[#FFF6D8] shadow-[0_0_0_2px_#E9A23B]' : 'bg-[#FFFDF8]/90'
      }`}
    >
      {(matchPoint || oneLeft) && (
        <span
          className={`absolute -bottom-2 right-0.5 z-[2] rounded-full px-1.5 text-[9px] font-black text-white leading-[14px] shadow ${
            matchPoint ? 'bg-[#B91C1C] animate-matchpoint' : 'bg-[#C2410C]'
          }`}
        >
          {matchPoint ? '赛点' : '差 1 座'}
        </span>
      )}
      <span className="flex items-center gap-1 min-w-0">
        <span ref={seatRef} className={`relative shrink-0 ${isTurn ? 'animate-seat-bob' : ''}`}>
          <AvatarBadge seat={player.seatIndex} avatarId={player.avatarId} size="sm" className="!w-[20px] !h-[20px] !text-[12px]" />
        </span>
        <span className={`[overflow-wrap:anywhere] min-w-0 text-[10px] font-bold leading-[13px] ${isTurn ? 'text-[#C2410C]' : 'text-[#574C41]'}`}>
          {isMe ? '我' : player.nickname}
        </span>
      </span>
      <span className="flex items-center justify-between gap-1 text-[12px] font-black text-[#2C241D] tabular-nums leading-[14px] px-[1px]">
        <span className="inline-flex items-center gap-[1px]">
          <CoinIcon size={11} />
          {player.coins}
        </span>
        <LandmarkPips player={player} size={6} />
      </span>
      {delta && flashKey ? (
        <span
          key={flashKey}
          className={`pointer-events-none absolute left-1/2 -top-1 z-10 animate-coin-float rounded-full px-1.5 text-[12px] font-black leading-[18px] tabular-nums shadow ${
            delta > 0 ? 'bg-[#FFF4C2] text-[#7A5A00]' : 'bg-[#FBE0E3] text-[#9B1C2C]'
          }`}
        >
          {signed(delta)}
        </span>
      ) : null}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Wide-screen helpers                                                 */
/* ------------------------------------------------------------------ */

/** Side panel and desktop info column widths: fixed minimums, growing a little on big monitors. */
const sideWidth = (w: number) => Math.round(Math.min(400, Math.max(340, w * 0.24)));
const infoWidth = (w: number) => Math.round(Math.min(360, Math.max(300, w * 0.2)));

/** True on devices with a mouse (hover + precise pointer). */
function useFinePointer(): boolean {
  const query = '(hover: hover) and (pointer: fine)';
  const [fine, setFine] = useState(() => typeof window !== 'undefined' && Boolean(window.matchMedia?.(query).matches));
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const on = () => setFine(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return fine;
}

/** Keyboard hint on a button; only shown with a mouse and keyboard. */
function Kbd({ show, children }: { show: boolean; children: React.ReactNode }) {
  if (!show) return null;
  return (
    <kbd className="ml-1 rounded-[5px] bg-black/10 px-1 font-sans text-[10px] font-bold leading-[16px] opacity-80">{children}</kbd>
  );
}

type TipTarget = {
  what: { kind: 'building'; building: BuildingKind } | { kind: 'landmark'; id: LandmarkId };
  rect: DOMRect;
};

/** Mouse hover card: the rules of a building or landmark, next to the card. */
function HoverTip({ tip, state, me }: { tip: TipTarget; state: ValleyState; me: ValleyPlayerState | null }) {
  const W = 236;
  const { rect } = tip;
  const vw = window.innerWidth;
  const right = rect.right + 10 + W <= vw - 8;
  const left = right ? rect.right + 10 : Math.max(8, rect.left - 10 - W);
  const top = Math.max(8, Math.min(rect.top, window.innerHeight - 200));
  let body: React.ReactNode;
  if (tip.what.kind === 'building') {
    const def = BUILDING_BY_KIND[tip.what.building];
    const style = CATEGORY_STYLE[def.category];
    const stock = state.market.find((m) => m.kind === def.kind)?.count ?? 0;
    const mine = me?.buildings[def.kind] ?? 0;
    body = (
      <>
        <div className="flex items-center gap-1.5">
          <NumberBadge numbers={def.numbers} color={style.color} size={12} />
          <span className="text-[14px] font-black text-[#2C241D]">{def.name}</span>
          <span className="ml-auto inline-flex items-center gap-0.5 text-[13px] font-black text-[#2C241D]">
            <CoinIcon size={13} />
            {buildingCost(def, state.players.length)}
          </span>
        </div>
        <div className="mt-1 text-[11px] font-bold" style={{ color: style.color }}>
          {style.label} · {style.rule}
        </div>
        <div className="mt-1 text-[12px] leading-[18px] text-[#3B2F25]">
          <CoinText text={def.desc} size={12} />
        </div>
        <div className="mt-1.5 flex justify-between text-[11px] text-[#8C7E6F]">
          <span>集市余 {stock}</span>
          {me && <span>我有 {mine} 座</span>}
        </div>
      </>
    );
  } else {
    const l = LANDMARK_BY_ID[tip.what.id];
    const built = Boolean(me && me.landmarks.includes(l.id));
    body = (
      <>
        <div className="flex items-center gap-1.5">
          <span className="text-[14px] font-black text-[#2C241D]">{l.name}</span>
          <span className="rounded-full bg-[#B7791F] px-1.5 text-[10px] font-bold leading-4 text-white">{l.title}</span>
          <span className="ml-auto inline-flex items-center gap-0.5 text-[13px] font-black text-[#2C241D]">
            <CoinIcon size={13} />
            {l.cost}
          </span>
        </div>
        <div className="mt-1 text-[12px] leading-[18px] text-[#3B2F25]">
          <CoinText text={l.desc} size={12} />
        </div>
        {me && <div className="mt-1.5 text-[11px] text-[#8C7E6F]">{built ? '已建成' : '还没建'}</div>}
      </>
    );
  }
  return (
    <div
      className="pointer-events-none fixed z-40 rounded-2xl border border-[#E7DFD1] bg-[#FFFDF9] px-3 py-2.5 shadow-[0_10px_30px_rgba(60,35,15,0.28)] animate-log-in"
      style={{ left, top, width: W }}
    >
      {body}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main view                                                           */
/* ------------------------------------------------------------------ */

interface Flight {
  id: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  delay: number;
}

export function ValleyGameView({ room, state, mySeatIndex, onAction, onEmote }: ValleyGameViewProps) {
  const [sheet, setSheet] = useState<Sheet>(null);
  const [choiceClosed, setChoiceClosed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pendingRoll, setPendingRoll] = useState(false);
  const [rootRef, rootW] = useWidth<HTMLDivElement>();
  const [viewH, setViewH] = useState(() => (typeof window !== 'undefined' ? window.innerHeight : 800));
  useEffect(() => {
    const onResize = () => setViewH(window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const n = state.players.length;
  const current = state.players[state.currentTurnIdx];
  const me = state.players.find((p) => p.seatIndex === mySeatIndex) ?? null;
  const isMyTurn = Boolean(me && current && current.seatIndex === me.seatIndex && state.phase !== 'finished');
  const legal = useMemo(
    () => (isMyTurn && mySeatIndex !== null ? valleyEngine.getLegalActions(state, mySeatIndex) : []),
    [isMyTurn, mySeatIndex, state],
  );

  useEffect(() => {
    setSheet((s) => (s?.kind === 'player' ? s : null));
    setChoiceClosed(false);
  }, [state.turnCount, state.phase]);

  /* Seats in the strip: the viewer (or seat 0) first, then in turn order. */
  const anchor = me ? me.seatIndex : 0;
  const ring = Array.from({ length: n }, (_, k) => state.players[(anchor + k) % n]);
  /** Whose landmarks the skyline shows: mine, or the current player's for spectators. */
  const focus = me ?? current;

  /* Dice: a new roll (or a 钟楼 reroll) throws the dice. */
  const rollSig = state.dice ? `${state.turnCount}-${state.rerolled ? 1 : 0}` : null;
  const [rollKey, setRollKey] = useState(0);
  const prevSig = useRef(rollSig);
  const rollStartedAt = useRef(0);
  useEffect(() => {
    if (rollSig && rollSig !== prevSig.current) {
      setRollKey((k) => k + 1);
      rollStartedAt.current = Date.now();
      setPendingRoll(false);
      sound.playDice();
    }
    prevSig.current = rollSig;
  }, [rollSig]);
  const shownDice = state.dice ?? state.lastRoll?.dice ?? [1];
  const diceAreLive = Boolean(state.dice);

  /* Coin flows: once the dice land, coins fly between the player chips (the bank is the dice tray). */
  const plazaRef = useRef<HTMLDivElement>(null);
  const trayRef = useRef<HTMLDivElement>(null);
  const seatEls = useRef(new Map<number, HTMLElement>());
  const [flash, setFlash] = useState<{ key: string; deltas: Record<number, number>; total: number; roller: number } | null>(null);
  const [flights, setFlights] = useState<Flight[]>([]);
  const lastSeq = useRef(state.lastRoll?.seq ?? 0);
  useEffect(() => {
    const lr = state.lastRoll;
    if (!lr || lr.seq === lastSeq.current) return;
    lastSeq.current = lr.seq;
    const deltas: Record<number, number> = {};
    for (const f of lr.flows) {
      if (f.from >= 0) deltas[f.from] = (deltas[f.from] ?? 0) - f.amount;
      if (f.to >= 0) deltas[f.to] = (deltas[f.to] ?? 0) + f.amount;
    }
    const wait = Math.max(0, DICE_ROLL_MS - (Date.now() - rollStartedAt.current));
    const show = setTimeout(() => {
      setFlash({ key: `f${lr.seq}`, deltas, total: lr.total, roller: lr.seatIndex });
      const plaza = plazaRef.current?.getBoundingClientRect();
      if (plaza) {
        const tray = trayRef.current?.getBoundingClientRect();
        const centre = tray
          ? { x: tray.left + tray.width / 2 - plaza.left, y: tray.top + tray.height / 2 - plaza.top }
          : { x: plaza.width / 2, y: plaza.height / 2 };
        const at = (seat: number) => {
          if (seat < 0) return centre;
          const r = seatEls.current.get(seat)?.getBoundingClientRect();
          return r ? { x: r.left + r.width / 2 - plaza.left, y: r.top + r.height / 2 - plaza.top } : centre;
        };
        const list: Flight[] = [];
        lr.flows.forEach((f, i) => {
          const a = at(f.from);
          const b = at(f.to);
          for (let c = 0; c < Math.min(3, f.amount); c++) {
            list.push({ id: `${lr.seq}-${i}-${c}`, x0: a.x, y0: a.y, x1: b.x, y1: b.y, delay: i * 120 + c * 90 });
          }
        });
        setFlights(list);
      }
      if (Object.values(deltas).some((d) => d !== 0)) sound.playStep();
    }, wait);
    const hide = setTimeout(() => {
      setFlash(null);
      setFlights([]);
    }, wait + 2200);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [state.lastRoll]);

  const lastLog = useRef(state.logs[state.logs.length - 1]?.id);
  useEffect(() => {
    const last = state.logs[state.logs.length - 1];
    if (!last || last.id === lastLog.current) return;
    lastLog.current = last.id;
    if (last.kind === 'landmark' || last.kind === 'finish') sound.playWin();
    else if (last.kind === 'build') sound.playFlight();
    else if (last.kind === 'steal' || last.kind === 'swap') sound.playCapture();
  }, [state.logs]);

  const act = async (action: ValleyAction) => {
    if (busy) return;
    setBusy(true);
    if (action.type === 'roll' || action.type === 'reroll') setPendingRoll(true);
    try {
      await onAction(action);
      setSheet(null);
    } catch {
      setPendingRoll(false);
    } finally {
      setBusy(false);
    }
  };

  /*
   * Layout by the space we actually get (not by device):
   * - phone: one column, market 4 across, scroll for the rest.
   * - medium (tablet portrait, phone landscape): one column, market 6 across.
   * - wide2 (tablet landscape, small laptop): side panel + market.
   * - wide3 (desktop): side panel + market + info column.
   */
  const short = viewH < 560; // phone held sideways
  const layout: 'phone' | 'medium' | 'wide2' | 'wide3' =
    rootW >= 1180 && !short ? 'wide3' : rootW >= 900 || (rootW >= 700 && short) ? 'wide2' : rootW >= 640 ? 'medium' : 'phone';
  const wide = layout === 'wide2' || layout === 'wide3';
  const compact = wide ? short : viewH < 760;
  const innerW = rootW > 0 ? rootW : 380;
  const SIDE_W = sideWidth(innerW);
  const INFO_W = infoWidth(innerW);
  const paneW = wide ? SIDE_W : innerW;
  const monumentW = Math.min(112, Math.floor((paneW - 16 - 3 * 8) / 4));
  const marketW = wide ? innerW - SIDE_W - 12 - (layout === 'wide3' ? INFO_W + 12 : 0) : innerW;
  const marketCols = layout === 'phone' || (wide && marketW < 560) ? 4 : 6;
  const stallW = Math.min(150, Math.floor((marketW - 16 - (marketCols - 1) * 6) / marketCols));
  // Wide: the whole page fits the window and each column scrolls on its own.
  const [rootTop, setRootTop] = useState(64);
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (el) setRootTop(el.getBoundingClientRect().top + window.scrollY);
  }, [rootRef, wide]);
  const wideH = Math.max(short ? 280 : 480, viewH - rootTop - 12);
  // Card picture height: phones trade it for rows; wide screens grow it to fill the column (4 rows of cards).
  const stallArt = wide
    ? Math.max(0.45, Math.min(0.85, ((wideH - 16 - 3 * 18 - 2 * 6 - 3 * 6) / 4 - 34) / stallW))
    : compact
      ? 0.5
      : 0.66;
  const diceSize = wide && !short ? 32 : compact ? 22 : 26;
  const stripH = compact ? 52 : 60;
  const miniSize = wide ? 28 : compact ? 18 : 24;

  /* Mouse and keyboard extras (desktop): hover a card for its rules, keys for the main actions. */
  const finePointer = useFinePointer();
  const [tip, setTip] = useState<TipTarget | null>(null);
  const showTip = (target: TipTarget['what'], el: HTMLElement) => {
    if (!finePointer) return;
    setTip({ what: target, rect: el.getBoundingClientRect() });
  };
  const hideTip = () => setTip(null);
  useEffect(() => setTip(null), [state.phase, state.turnCount, sheet]);

  const canBuyKind = (k: BuildingKind) => legal.some((a) => a.type === 'buy' && a.kind === k);
  const canBuildLandmark = (id: LandmarkId) => legal.some((a) => a.type === 'landmark' && a.id === id);
  const building = isMyTurn && state.phase === 'build';
  const adjusting = isMyTurn && state.phase === 'adjust';
  const rolling = isMyTurn && state.phase === 'roll';
  const choosing = isMyTurn && (state.phase === 'steal' || state.phase === 'swap');

  const total = (state.dice ?? []).reduce((a, b) => a + b, 0);
  const latestLog = state.logs[state.logs.length - 1];
  const litTotal = flash?.total ?? (state.phase !== 'roll' && state.dice ? total : null);
  // Market cards light up only once the dice have landed (the flash starts after the throw).
  const marketLit = flash?.total ?? null;

  /* Match point: one landmark left and the coins for it. */
  const matchPoint = state.phase === 'finished' ? [] : state.players.filter(atMatchPoint);
  const currentAtMatchPoint = Boolean(current && matchPoint.some((p) => p.seatIndex === current.seatIndex));
  const mpKey = matchPoint.map((p) => p.seatIndex).join(',');
  const prevMp = useRef(mpKey);
  useEffect(() => {
    const before = new Set(prevMp.current.split(',').filter(Boolean));
    if (mpKey.split(',').some((x) => x && !before.has(x))) sound.playTension();
    prevMp.current = mpKey;
  }, [mpKey]);
  const heartbeatTurn = useRef(state.turnCount);
  useEffect(() => {
    if (!currentAtMatchPoint || state.phase !== 'roll' || heartbeatTurn.current === state.turnCount) return;
    heartbeatTurn.current = state.turnCount;
    sound.playHeartbeat();
  }, [currentAtMatchPoint, state.phase, state.turnCount]);

  /* My number street: which of my buildings answer each roll, and what my own roll would net. */
  const street = useMemo(() => {
    if (!me) return [];
    return Array.from({ length: 12 }, (_, i) => {
      const num = i + 1;
      const kinds = (Object.keys(me.buildings) as BuildingKind[]).filter(
        (k) => me.buildings[k] > 0 && BUILDING_BY_KIND[k].numbers.includes(num),
      );
      return { num, kinds, gain: rollGainPreview(state, me.seatIndex, num) };
    });
  }, [me, state]);

  const windmillDef = LANDMARK_BY_ID.windmill;

  /* Keyboard: Space/Enter = main action, 1/2 = dice count, R = reroll, N = don't build, Esc = close. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.key === 'Escape') {
        if (sheet) setSheet(null);
        else if (choosing && !choiceClosed) setChoiceClosed(true);
        return;
      }
      if (sheet || busy) return;
      const k = e.key.toLowerCase();
      const primary = k === ' ' || k === 'enter';
      // Let a focused button handle its own Space/Enter.
      if (primary && t?.closest('button, a, [role="button"]')) return;
      const two = Boolean(me && has(me, 'windmill'));
      let a: ValleyAction | null = null;
      if (rolling) {
        if (primary) a = { type: 'roll', dice: two ? 2 : 1 };
        else if (k === '1') a = { type: 'roll', dice: 1 };
        else if (k === '2' && two) a = { type: 'roll', dice: 2 };
      } else if (adjusting) {
        if (k === 'r') a = { type: 'reroll' };
        else if (primary) a = { type: 'keep' };
      } else if (building && k === 'n') {
        a = { type: 'pass' };
      }
      if (a) {
        e.preventDefault();
        void act(a);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const canWindmill = canBuildLandmark('windmill');

  // Skyline: my four landmarks
  const skylineEl = (
    <section className="valley-sky relative rounded-[20px] px-2 pt-1 pb-2 overflow-hidden">
      <div className={`relative z-[1] flex items-center justify-between px-0.5 ${compact ? 'hidden' : ''}`}>
        <span className="text-[11px] font-black text-[#5A2E0C] tracking-wide">
          {focus && focus.seatIndex !== me?.seatIndex ? `${focus.nickname} 的地标` : '我的地标'} · 建齐 4 座即胜
        </span>
        {focus && <span className="text-[11px] font-black text-[#5A2E0C] tabular-nums">{focus.landmarks.length} / 4</span>}
      </div>
      <div className="relative z-[1] flex justify-center gap-2 mt-0.5">
        {focus &&
          LANDMARKS.map((l, i) => {
            const built = has(focus, l.id);
            const isLast = !built && focus.landmarks.length === LANDMARKS.length - 1;
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => setSheet({ kind: 'landmark', id: l.id })}
                onMouseEnter={(e) => showTip({ kind: 'landmark', id: l.id }, e.currentTarget)}
                onMouseLeave={hideTip}
                className="shrink-0 valley-hoverable"
              >
                <MonumentTile
                  id={l.id}
                  width={monumentW}
                  built={built}
                  order={i + 1}
                  compact={compact}
                  danger={isLast && atMatchPoint(focus)}
                  status={building && !built ? (canBuildLandmark(l.id) ? 'affordable' : 'dim') : 'none'}
                />
              </button>
            );
          })}
      </div>
    </section>
  );
  // Dice strip: the dice tray on the left, every player as a chip
  const diceEl = (
    <section ref={plazaRef} className={`valley-plaza relative rounded-[18px] flex gap-1.5 ${wide ? 'flex-col items-stretch px-2 pt-3 pb-3' : 'items-center px-1.5'}`}
      style={wide ? undefined : { height: stripH }}>
      {matchPoint.length > 0 && (
        <span
          key={mpKey}
          className="absolute left-1/2 -top-[15px] z-[6] -translate-x-1/2 whitespace-nowrap rounded-full px-3 text-[12px] font-black leading-[22px] text-white shadow-lg animate-matchpoint bg-gradient-to-r from-[#991B1B] to-[#DC2626]"
        >
          {matchPoint.some((p) => p.seatIndex === me?.seatIndex)
            ? '🔥 你到赛点了！建成最后一座地标就赢'
            : `🔥 赛点！${matchPoint.map((p) => p.nickname).join('、')} 建成最后一座就赢`}
        </span>
      )}
      <div ref={trayRef} className={`valley-dice-tray shrink-0 flex items-center gap-0.5 rounded-full ${wide ? 'self-center pl-3 pr-4' : 'pl-1.5 pr-2'}`}
        style={{ height: wide ? 60 : stripH - 12 }}>
        <div className={`flex items-center -my-2 ${diceAreLive || rolling ? '' : 'opacity-50'}`}>
          {shownDice.map((v, i) => (
            <Dice3D
              key={i}
              value={v}
              rollKey={rollKey}
              size={diceSize}
              accent="#FFE7A3"
              canRoll={rolling && !(me && has(me, 'windmill')) && !busy}
              pending={pendingRoll}
              onRoll={() => void act({ type: 'roll', dice: 1 })}
            />
          ))}
        </div>
        <span className={`min-w-[18px] text-center font-black leading-none tabular-nums ${diceAreLive ? 'text-[22px] text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.45)]' : 'text-[16px] text-white/55'}`}>
          {diceAreLive ? total : state.lastRoll?.total ?? ''}
        </span>
      </div>
      <div
        className={`flex-1 min-w-0 grid ${wide ? 'gap-x-2 gap-y-3' : 'gap-1'}`}
        style={{ gridTemplateColumns: `repeat(${wide ? Math.min(n, 2) : n}, minmax(0, 1fr))` }}
      >
        {ring.map((p) => (
          <PlayerChip
            key={p.seatIndex}
            player={p}
            isMe={p.seatIndex === me?.seatIndex}
            isTurn={state.phase !== 'finished' && current?.seatIndex === p.seatIndex}
            delta={flash?.deltas[p.seatIndex]}
            flashKey={flash?.key}
            onOpen={() => setSheet({ kind: 'player', seat: p.seatIndex })}
            seatRef={(el) => {
              if (el) seatEls.current.set(p.seatIndex, el);
              else seatEls.current.delete(p.seatIndex);
            }}
          />
        ))}
      </div>

      {flights.map((f) => (
        <span
          key={f.id}
          className="pointer-events-none absolute z-[4] animate-coin-fly"
          style={
            {
              left: 0,
              top: 0,
              '--x0': `${f.x0 - 8}px`,
              '--y0': `${f.y0 - 8}px`,
              '--x1': `${f.x1 - 8}px`,
              '--y1': `${f.y1 - 8}px`,
              animationDelay: `${f.delay}ms`,
            } as React.CSSProperties
          }
        >
          <CoinIcon size={16} />
        </span>
      ))}
    </section>
  );
  // Market street: every kind on sale, 1–6 then 7–12
  const marketEl = (
    <section className={`valley-street rounded-[20px] px-2 pt-1 pb-2 ${layout === 'wide3' ? 'min-h-full pt-2' : ''}`}>
      {MARKET_GROUPS.map((group, gi) => (
        <div key={group.key} className={gi > 0 ? 'mt-1.5' : ''}>
          <div className="flex items-center justify-between px-0.5 h-[16px] mb-0.5">
            <span className="text-[12px] font-black text-[#FFF3DD] tracking-wide">
              {group.label}
              {group.key === 'high' && me && !has(me, 'windmill') && <span className="ml-1 text-[10px] font-bold text-[#FFD58A]">· 自己要建风车才掷得出</span>}
            </span>
          </div>
          <div className="grid gap-x-1.5 gap-y-1.5 justify-center" style={{ gridTemplateColumns: `repeat(${marketCols}, ${stallW}px)` }}>
            {group.kinds.map((kind) => {
              const count = state.market.find((s) => s.kind === kind)?.count ?? 0;
              const lit = marketLit !== null && BUILDING_BY_KIND[kind].numbers.includes(marketLit);
              return (
                <button
                  key={`${kind}-${lit ? flash?.key : ''}`}
                  type="button"
                  onClick={() => setSheet({ kind: 'building', building: kind })}
                  onMouseEnter={(e) => showTip({ kind: 'building', building: kind }, e.currentTarget)}
                  onMouseLeave={hideTip}
                  className="shrink-0 valley-hoverable"
                >
                  <StallTile
                    lit={lit}
                    kind={kind}
                    width={stallW}
                    cost={buildingCost(BUILDING_BY_KIND[kind], n)}
                    count={count}
                    soldOut={count === 0}
                    artRatio={stallArt}
                    status={count === 0 ? 'dim' : building ? (canBuyKind(kind) ? 'affordable' : 'dim') : 'none'}
                  />
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
  // My district: buildings laid out by the roll that wakes them
  const districtEl = (
    me && (
      <section className={`valley-district ${wide ? '' : 'mt-2'} rounded-[20px] px-2 pt-1.5 pb-1.5 ${isMyTurn ? 'ring-2 ring-[#C2410C]' : ''}`}>
        <div className="flex items-center gap-2 mb-1">
          <span className="text-[11px] font-black text-[#5A2E0C]">我的街区</span>
          <span className="text-[10px] text-[#8C7E6F]">数字下方是自己掷出时的收入</span>
        </div>
        {[0, 6].map((start) => {
          const locked = start === 6 && !has(me, 'windmill');
          return (
            <div key={start} className={`relative ${start === 6 ? 'mt-1' : ''}`}>
              <div className="grid grid-cols-6 gap-1">
                {street.slice(start, start + 6).map((slot) => {
                  const lit = litTotal === slot.num;
                  return (
                    <div
                      key={slot.num}
                      className={`relative rounded-[8px] px-0.5 pt-0.5 pb-[1px] flex flex-col items-center transition ${
                        lit ? 'bg-[#FFE9A8] shadow-[0_0_0_2px_#E9A23B] animate-town-lit' : locked ? 'bg-[#EDE5D8]/60' : 'bg-white/75'
                      }`}
                      style={{ minHeight: miniSize + (compact ? 16 : 22) }}
                    >
                      <div className="flex flex-wrap justify-center gap-[3px]" style={{ minHeight: miniSize }}>
                        {slot.kinds.map((k) => (
                          <button key={k} type="button" onClick={() => setSheet({ kind: 'building', building: k })}>
                            <MiniBuilding kind={k} count={me.buildings[k]} size={miniSize} />
                          </button>
                        ))}
                      </div>
                      <div className="mt-auto flex items-center gap-0.5 leading-none">
                        <span className={`text-[12px] font-black tabular-nums ${locked ? 'text-[#B9AD9C]' : 'text-[#3B2410]'}`}>{slot.num}</span>
                        {!locked && slot.gain !== 0 && (
                          <span className={`text-[9px] font-bold tabular-nums ${slot.gain > 0 ? 'text-[#3F7A1F]' : 'text-[#B42318]'}`}>
                            {signed(slot.gain)}
                          </span>
                        )}
                        {locked && slot.num === 7 && <Lock className="w-2.5 h-2.5 text-[#B9AD9C]" />}
                      </div>
                    </div>
                  );
                })}
              </div>
              {locked && (
                <button
                  type="button"
                  onClick={() => setSheet({ kind: 'landmark', id: 'windmill' })}
                  style={{ position: 'absolute', inset: 0 }}
                  className={`z-[1] flex items-center justify-center gap-2 rounded-[10px] border-2 border-dashed fx-ripple ${
                    canWindmill ? 'border-[#C2410C] bg-[#FFF1DC]/90' : 'border-[#C9B79C] bg-[#F3EADB]/85'
                  }`}
                >
                  <LandmarkArt id="windmill" className={`rounded-lg shadow object-cover ${compact ? 'w-7 h-9' : 'w-8 h-10'}`} />
                  <span className="flex flex-col items-start leading-tight">
                    <span className="text-[14px] font-black text-[#2C241D] inline-flex items-center gap-1">
                      建风车 <CoinIcon size={15} />
                      {windmillDef.cost}
                    </span>
                    <span className="text-[11px] font-semibold text-[#786B5D]">第 1 座地标，解锁双骰</span>
                  </span>
                  {canWindmill && <span className="rounded-full bg-[#C2410C] px-2 py-0.5 text-[11px] font-bold text-white">现在可建</span>}
                </button>
              )}
            </div>
          );
        })}
      </section>
    )
  );
  // Bottom bar (stays pinned while scrolling the extras)
  const dockEl = (
    <div className={wide ? 'sticky bottom-0 z-30 mt-auto pb-2' : 'valley-bottom-dock sticky bottom-0 z-30 mt-auto pt-3 safe-bottom'}>
      <div
        className={`game-bar flex gap-2 ${
          wide ? 'flex-col items-stretch px-3 py-2.5' : 'items-center pl-3 pr-1.5 py-1.5'
        }`}
      >
        <div className="flex-1 min-w-0">
          {latestLog && (
            <div key={latestLog.id} className="animate-log-in text-xs font-semibold text-[#2C241D] truncate leading-5">
              <MarkedLog text={latestLog.text} names={state.players.map((p) => ({ name: p.nickname }))} terms={[...BUILDINGS.map((b) => b.name), ...LANDMARKS.map((l) => l.name)]} />
            </div>
          )}
          <div className="text-[11px] leading-4 text-[#8C7E6F] whitespace-nowrap overflow-hidden text-ellipsis">
            {state.phase === 'finished' ? (
              '对局已结束'
            ) : rolling ? (
              <span className="font-bold text-[#C2410C]">轮到你：掷骰子</span>
            ) : adjusting ? (
              <span className="font-bold text-[#9B1C2C]">钟楼：不满意可以重掷一次</span>
            ) : choosing ? (
              <span className="font-bold text-[#7B4FA8]">{state.phase === 'steal' ? '钱庄开张：选一位玩家收钱' : '换铺开张：可以换一座建筑'}</span>
            ) : building ? (
              <span className="font-bold text-[#C2410C]">点集市建筑或地标来建造</span>
            ) : (
              `${current?.nickname ?? ''} 思考中…`
            )}
          </div>
        </div>

        <div className={wide ? 'flex items-center justify-end gap-2' : 'contents'}>
          {rolling && me && has(me, 'windmill') && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => void act({ type: 'roll', dice: 1 })}
                className="shrink-0 rounded-2xl px-3 h-11 text-sm font-bold border border-[#2C241D] text-[#2C241D] fx-ripple disabled:opacity-40"
              >
                掷 1 颗
                <Kbd show={finePointer}>1</Kbd>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void act({ type: 'roll', dice: 2 })}
                className="shrink-0 flex items-center gap-1 rounded-2xl px-3 h-11 text-white text-sm font-bold fx-ripple disabled:opacity-40"
                style={{ background: '#C2410C' }}
              >
                <Dices className="w-4 h-4" />掷 2 颗
                <Kbd show={finePointer}>空格</Kbd>
              </button>
            </>
          )}
          {rolling && !(me && has(me, 'windmill')) && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void act({ type: 'roll', dice: 1 })}
              className="shrink-0 flex items-center gap-1.5 rounded-2xl px-4 h-11 text-white text-sm font-bold fx-ripple disabled:opacity-40"
              style={{ background: '#C2410C' }}
            >
              <Dices className="w-4 h-4" />掷骰
              <Kbd show={finePointer}>空格</Kbd>
            </button>
          )}
          {adjusting && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => void act({ type: 'reroll' })}
                className="shrink-0 flex items-center gap-1 rounded-2xl px-3 h-11 text-sm font-bold border border-[#2C241D] text-[#2C241D] fx-ripple disabled:opacity-40"
              >
                <RotateCcw className="w-4 h-4" />重掷
                <Kbd show={finePointer}>R</Kbd>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void act({ type: 'keep' })}
                className="shrink-0 flex items-center gap-1 rounded-2xl px-4 h-11 text-white text-sm font-bold fx-ripple disabled:opacity-40"
                style={{ background: '#C2410C' }}
              >
                <Check className="w-4 h-4" />就这样
                <Kbd show={finePointer}>空格</Kbd>
              </button>
            </>
          )}
          {choosing && choiceClosed && (
            <button
              type="button"
              onClick={() => setChoiceClosed(false)}
              className="shrink-0 rounded-2xl px-4 h-11 text-white text-sm font-bold fx-ripple"
              style={{ background: '#7B4FA8' }}
            >
              去选择
            </button>
          )}
          {building && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void act({ type: 'pass' })}
              className="shrink-0 rounded-2xl px-4 h-11 text-sm font-bold border border-[#2C241D] text-[#2C241D] fx-ripple disabled:opacity-40"
            >
              不建了
              <Kbd show={finePointer}>N</Kbd>
            </button>
          )}
          <EmoteButton onSend={onEmote} />
        </div>
      </div>
    </div>
  );
  const extras = (
    <ValleyExtras
      state={state}
      me={me}
      layout={layout === 'wide3' ? 'column' : layout === 'phone' ? 'stack' : 'grid'}
      onOpenPlayer={(seat) => setSheet({ kind: 'player', seat })}
    />
  );

  return (
    <div
      ref={rootRef}
      className={wide ? 'grid gap-3 min-h-0' : 'flex-1 flex flex-col gap-1.5 min-h-0'}
      style={
        wide
          ? {
              height: wideH,
              gridTemplateColumns: layout === 'wide3' ? `${SIDE_W}px minmax(0, 1fr) ${INFO_W}px` : `${SIDE_W}px minmax(0, 1fr)`,
            }
          : undefined
      }
    >
      {wide ? (
        <>
          {/* Side panel: landmarks, dice and players, my district, actions */}
          <div className="valley-scroll min-h-0 overflow-y-auto flex flex-col gap-2 pt-4 px-0.5 [&>*]:shrink-0">
            {skylineEl}
            {diceEl}
            {districtEl}
            {dockEl}
          </div>
          <div className="valley-scroll min-h-0 overflow-y-auto pb-2">
            {marketEl}
            {layout === 'wide2' && extras}
          </div>
          {layout === 'wide3' && <div className="valley-scroll min-h-0 overflow-y-auto pb-2">{extras}</div>}
        </>
      ) : (
        <>
          {skylineEl}
          {diceEl}
          {marketEl}
          {districtEl}
          {/* Below the fold: details you can scroll down to */}
          {extras}
          {/* Bottom bar (stays pinned while scrolling the extras) */}
          {dockEl}
        </>
      )}

      {currentAtMatchPoint && (
        <div
          key={`v-${current?.seatIndex}`}
          className={`pointer-events-none fixed inset-0 z-[25] animate-vignette ${current?.seatIndex === me?.seatIndex ? 'valley-vignette-gold' : 'valley-vignette-red'}`}
        />
      )}
      {choosing && !choiceClosed && me && state.phase === 'steal' && (
        <StealSheet state={state} me={me} busy={busy} onClose={() => setChoiceClosed(true)} onAction={(a) => void act(a)} />
      )}
      {choosing && !choiceClosed && me && state.phase === 'swap' && (
        <SwapSheet state={state} me={me} busy={busy} onClose={() => setChoiceClosed(true)} onAction={(a) => void act(a)} />
      )}
      {sheet && (
        <ValleySheet
          sheet={sheet}
          state={state}
          me={me}
          legal={legal}
          busy={busy}
          onClose={() => setSheet(null)}
          onAction={(a) => void act(a)}
        />
      )}
      {tip && finePointer && !sheet && <HoverTip tip={tip} state={state} me={me} />}
      <span className="hidden">{room.code}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sheets                                                              */
/* ------------------------------------------------------------------ */

function SheetFrame({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-[2px] md:items-center md:p-6" onClick={onClose}>
      <div
        className="w-full max-w-lg max-h-[85dvh] overflow-y-auto rounded-t-3xl md:rounded-3xl bg-[#FFFDF9] p-4 pb-5 safe-bottom shadow-2xl animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

function CloseButton({ onClose }: { onClose: () => void }) {
  return (
    <button
      type="button"
      onClick={onClose}
      className="w-9 h-9 shrink-0 rounded-xl bg-[#F3EDE2] text-[#786B5D] flex items-center justify-center"
      aria-label="关闭"
    >
      <X className="w-4 h-4" />
    </button>
  );
}

/** 钱庄: choose who pays. */
function StealSheet({
  state,
  me,
  busy,
  onClose,
  onAction,
}: {
  state: ValleyState;
  me: ValleyPlayerState;
  busy: boolean;
  onClose: () => void;
  onAction: (a: ValleyAction) => void;
}) {
  const payout = BUILDING_BY_KIND.pawn.payout;
  const targets = state.players.filter((p) => p.seatIndex !== me.seatIndex && p.coins > 0);
  return (
    <SheetFrame onClose={onClose}>
      <div className="flex items-center gap-3 mb-3">
        <BuildingArt kind="pawn" className="w-12 h-12 rounded-xl" />
        <div className="flex-1">
          <p className="text-base font-black text-[#2C241D]">钱庄开张</p>
          <p className="text-xs text-[#786B5D]"><CoinText text={`点名一位玩家，拿他最多 ${payout}金`} /></p>
        </div>
        <CloseButton onClose={onClose} />
      </div>
      <div className="flex flex-col gap-2">
        {targets.map((p) => (
          <button
            key={p.seatIndex}
            type="button"
            disabled={busy}
            onClick={() => onAction({ type: 'steal', target: p.seatIndex })}
            className={`flex items-center gap-2 rounded-2xl border px-3 py-2 text-left fx-ripple press-soft ${atMatchPoint(p) ? 'border-[#DC2626] bg-[#FFF1F0]' : 'border-[#E7DFD1] bg-white'}`}
          >
            <AvatarBadge avatarId={p.avatarId} size="sm" />
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-bold leading-snug text-[#2C241D] [overflow-wrap:anywhere]">{p.nickname}</span>
              <span className="flex items-center gap-2 text-[11px] text-[#786B5D]">
                <span className="inline-flex items-center gap-0.5"><CoinIcon size={11} />{p.coins}</span>
                <LandmarkPips player={p} />
                {atMatchPoint(p) && <span className="font-bold text-[#B91C1C]">赛点</span>}
              </span>
            </span>
            <span className="shrink-0 rounded-full bg-[#7B4FA8] px-3 py-1 text-xs font-black text-white inline-flex items-center gap-1">
              拿 {Math.min(payout, p.coins)} <CoinIcon size={12} />
            </span>
          </button>
        ))}
      </div>
    </SheetFrame>
  );
}

/** 换铺: pick a player, one of their buildings, and one of yours. */
function SwapSheet({
  state,
  me,
  busy,
  onClose,
  onAction,
}: {
  state: ValleyState;
  me: ValleyPlayerState;
  busy: boolean;
  onClose: () => void;
  onAction: (a: ValleyAction) => void;
}) {
  const tradeable = (p: ValleyPlayerState) =>
    townGroups(p).filter((g) => BUILDING_BY_KIND[g.kind].category !== 'estate');
  const others = state.players.filter((p) => p.seatIndex !== me.seatIndex && tradeable(p).length > 0);
  const [target, setTarget] = useState(others[0]?.seatIndex ?? -1);
  const [take, setTake] = useState<BuildingKind | null>(null);
  const [give, setGive] = useState<BuildingKind | null>(null);
  const targetPlayer = state.players.find((p) => p.seatIndex === target);
  const ready = targetPlayer && take && give && take !== give;

  const Pick = ({ kind, count, on, onPick }: { kind: BuildingKind; count: number; on: boolean; onPick: () => void }) => (
    <button
      type="button"
      onClick={onPick}
      className={`rounded-xl p-1 ${on ? 'bg-[#EBE0F5] shadow-[0_0_0_2px_#7B4FA8]' : ''}`}
    >
      <TownChip kind={kind} count={count} size={44} />
      <span className="block mt-1 text-[10px] font-bold text-[#574C41] text-center">{BUILDING_BY_KIND[kind].name}</span>
    </button>
  );

  return (
    <SheetFrame onClose={onClose}>
      <div className="flex items-center gap-3 mb-3">
        <BuildingArt kind="exchange" className="w-12 h-12 rounded-xl" />
        <div className="flex-1">
          <p className="text-base font-black text-[#2C241D]">换铺开张</p>
          <p className="text-xs text-[#786B5D]">用你的一座建筑，换别人的一座（庄园不能换）</p>
        </div>
        <CloseButton onClose={onClose} />
      </div>

      <p className="text-[12px] font-bold text-[#574C41] mb-1">1. 和谁换</p>
      <div className="flex gap-2 mb-3 overflow-x-auto no-scrollbar">
        {others.map((p) => (
          <button
            key={p.seatIndex}
            type="button"
            onClick={() => {
              setTarget(p.seatIndex);
              setTake(null);
            }}
            className={`shrink-0 flex items-center gap-1.5 rounded-full border px-2 py-1 ${target === p.seatIndex ? 'border-[#7B4FA8] bg-[#EBE0F5]' : 'border-[#E7DFD1] bg-white'}`}
          >
            <AvatarBadge seat={p.seatIndex} avatarId={p.avatarId} size="sm" className="!w-[22px] !h-[22px] !text-[12px]" />
            <span className="text-xs font-bold text-[#2C241D]">{p.nickname}</span>
            <LandmarkPips player={p} size={5} />
          </button>
        ))}
      </div>

      {targetPlayer && (
        <>
          <p className="text-[12px] font-bold text-[#574C41] mb-1">2. 换走 {targetPlayer.nickname} 的</p>
          <div className="flex flex-wrap gap-1.5 mb-3">
            {tradeable(targetPlayer).map((g) => (
              <Pick key={g.kind} kind={g.kind} count={g.count} on={take === g.kind} onPick={() => setTake(g.kind)} />
            ))}
          </div>
        </>
      )}

      <p className="text-[12px] font-bold text-[#574C41] mb-1">3. 给出你的</p>
      <div className="flex flex-wrap gap-1.5 mb-3">
        {tradeable(me).map((g) => (
          <Pick key={g.kind} kind={g.kind} count={g.count} on={give === g.kind} onPick={() => setGive(g.kind)} />
        ))}
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          disabled={!ready || busy}
          onClick={() => ready && onAction({ type: 'swap', target, give: give!, take: take! })}
          className="flex-1 flex items-center justify-center gap-1.5 rounded-2xl h-12 text-white font-bold disabled:opacity-35 fx-ripple press-soft"
          style={{ background: '#7B4FA8' }}
        >
          <Repeat className="w-4 h-4" />
          {ready ? `用${BUILDING_BY_KIND[give!].name}换${BUILDING_BY_KIND[take!].name}` : '选好再换'}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => onAction({ type: 'skipSwap' })}
          className="rounded-2xl h-12 px-4 font-bold border border-[#2C241D] text-[#2C241D]"
        >
          不换了
        </button>
      </div>
    </SheetFrame>
  );
}

function ValleySheet({
  sheet,
  state,
  me,
  legal,
  busy,
  onClose,
  onAction,
}: {
  sheet: NonNullable<Sheet>;
  state: ValleyState;
  me: ValleyPlayerState | null;
  legal: ValleyAction[];
  busy: boolean;
  onClose: () => void;
  onAction: (a: ValleyAction) => void;
}) {
  const n = state.players.length;
  let art: React.ReactNode = null;
  let title = '';
  let lines: React.ReactNode[] = [];
  let action: ValleyAction | null = null;
  let actionLabel: React.ReactNode = null;
  let blocked = '';

  if (sheet.kind === 'building') {
    const def = BUILDING_BY_KIND[sheet.building];
    const style = CATEGORY_STYLE[def.category];
    const cost = buildingCost(def, n);
    const stall = state.market.find((s) => s.kind === def.kind);
    art = <BuildingArt kind={def.kind} className="w-28 h-28 rounded-xl" />;
    title = def.name;
    lines = [
      <span key="c" className="inline-flex items-center gap-1.5">
        <span className="rounded-full px-2 text-[11px] font-bold text-white leading-5" style={{ background: style.color }}>
          {style.label}
        </span>
        <span className="text-[11px] text-[#786B5D]">{style.rule}</span>
      </span>,
      <span key="d" className="inline-flex items-center gap-1.5 text-sm font-bold text-[#2C241D]">
        <NumberBadge numbers={def.numbers} color={style.color} size={13} />
        <span><CoinText text={def.desc.replace(/^.*?：/, '')} /></span>
      </span>,
      <span key="o" className="text-[11px] text-[#786B5D]">
        {stall ? `集市还有 ${stall.count} 座` : '已经卖完了'}
        {me ? ` · 你已有 ${me.buildings[def.kind]} 座` : ''}
      </span>,
    ];
    if (stall) {
      action = { type: 'buy', kind: def.kind };
      actionLabel = (
        <>
          <Hammer className="w-4 h-4" />建造 <CoinIcon size={15} />
          {cost}
        </>
      );
      if (def.category === 'estate' && me && me.buildings[def.kind] > 0) blocked = '庄园每种只能建 1 座';
    }
  } else if (sheet.kind === 'landmark') {
    const def = LANDMARK_BY_ID[sheet.id];
    const builders = state.players.filter((p) => has(p, def.id));
    art = <LandmarkArt id={def.id} className="w-28 h-36 rounded-xl" />;
    title = def.name;
    lines = [
      <span key="t" className="inline-flex items-center gap-2 text-sm font-bold text-[#2C241D]">
        <span className="rounded-full bg-[#B7791F] px-2 text-[11px] text-white leading-5">{def.title}</span>
        <span className="inline-flex items-center gap-0.5"><CoinIcon size={15} />{def.cost}</span>
      </span>,
      <span key="d" className="text-sm text-[#2C241D]">能力：<CoinText text={def.desc} /></span>,
      <span key="o" className="text-[11px] text-[#786B5D]">
        每人各建一座，建齐 4 座立刻获胜。{builders.length ? `已建成：${builders.map((p) => p.nickname).join('、')}` : '还没有人建'}
      </span>,
    ];
    if (me && !has(me, def.id)) {
      action = { type: 'landmark', id: def.id };
      actionLabel = (
        <>
          <Hammer className="w-4 h-4" />建成 <CoinIcon size={15} />
          {def.cost}
        </>
      );
    } else if (me) {
      blocked = '你已经建好了';
    }
  } else {
    const p = state.players.find((x) => x.seatIndex === sheet.seat)!;
    return (
      <SheetFrame onClose={onClose}>
        <div className="flex items-center gap-3 mb-3">
          <span className="text-base font-bold leading-snug text-[#2C241D] flex-1 min-w-0 [overflow-wrap:anywhere]">{p.nickname} 的小镇</span>
          <span className="inline-flex items-center gap-1 text-sm font-black"><CoinIcon size={16} />{p.coins}</span>
          <LandmarkPips player={p} size={8} />
          <CloseButton onClose={onClose} />
        </div>
        <div className="flex gap-2 mb-3">
          {LANDMARKS.map((l) => (
            <span key={l.id} className="flex flex-col items-center gap-0.5">
              <LandmarkArt id={l.id} className={`w-11 h-14 rounded-md ${has(p, l.id) ? '' : 'grayscale opacity-40'}`} />
              <span className="text-[10px] font-bold text-[#574C41]">{l.name}</span>
            </span>
          ))}
        </div>
        <div className="flex flex-wrap gap-2.5 pl-1 pt-1">
          {townGroups(p).map(({ kind, count }) => (
            <TownChip key={kind} kind={kind} count={count} size={48} />
          ))}
        </div>
      </SheetFrame>
    );
  }

  const legalNow = action !== null && legal.some((a) => JSON.stringify(a) === JSON.stringify(action));
  if (!blocked && action && !legalNow) {
    if (!legal.length) blocked = '还没轮到你';
    else if (state.phase !== 'build') blocked = '先掷骰结算，再建造';
    else blocked = '金币不够';
  }

  return (
    <SheetFrame onClose={onClose}>
      <div className="flex gap-4">
        <div className="shrink-0 overflow-hidden rounded-xl">{art}</div>
        <div className="flex-1 min-w-0 flex flex-col gap-1.5">
          <p className="text-base font-bold text-[#2C241D]">{title}</p>
          {lines}
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        {action && (
          <button
            type="button"
            disabled={!legalNow || busy}
            onClick={() => action && onAction(action)}
            className="flex-1 flex items-center justify-center gap-1.5 rounded-2xl h-12 text-white font-bold disabled:opacity-35 transition fx-ripple press-soft"
            style={{ background: '#2C241D' }}
          >
            {actionLabel}
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="w-12 h-12 shrink-0 rounded-2xl bg-[#F3EDE2] text-[#786B5D] flex items-center justify-center"
          aria-label="关闭"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      {blocked && <p className="mt-2 text-center text-[11px] text-[#8C7E6F]">{blocked}</p>}
    </SheetFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Below the fold: log, every town, landmark guide, quick rules        */
/* ------------------------------------------------------------------ */

function ValleyExtras({
  state,
  me,
  layout,
  onOpenPlayer,
}: {
  state: ValleyState;
  me: ValleyPlayerState | null;
  /** stack: phone, below the fold; grid: two columns under the market; column: the desktop info column. */
  layout: 'stack' | 'grid' | 'column';
  onOpenPlayer: (seat: number) => void;
}) {
  const card = 'rounded-[18px] bg-[#FFFDF9] border border-[#E7DFD1] px-3 py-2.5 shadow-[0_2px_8px_rgba(80,55,20,0.08)]';
  return (
    <div className={layout === 'grid' ? 'grid grid-cols-2 items-start gap-2 pt-3' : layout === 'column' ? 'flex flex-col gap-2 pt-4' : 'flex flex-col gap-2 pt-3'}>
      {layout === 'stack' && (
        <div className="flex items-center justify-center gap-1 text-[11px] font-semibold text-[#FFF3DD] drop-shadow">
          <ChevronDown className="w-3.5 h-3.5" />
          下滑查看对局记录、各家小镇和规则
        </div>
      )}

      <section className={card}>
        <h3 className="text-[13px] font-black text-[#2C241D] mb-1.5">对局记录</h3>
        <ol className="flex flex-col gap-1">
          {[...state.logs].reverse().slice(0, 12).map((log) => (
            <li key={log.id} className="text-[12px] leading-[17px] text-[#574C41] border-b border-dashed border-[#EDE5D8] pb-1 last:border-0">
              <MarkedLog text={log.text} names={state.players.map((p) => ({ name: p.nickname }))} terms={[...BUILDINGS.map((b) => b.name), ...LANDMARKS.map((l) => l.name)]} />
            </li>
          ))}
        </ol>
      </section>

      <section className={card}>
        <h3 className="text-[13px] font-black text-[#2C241D] mb-1.5">各家小镇</h3>
        <div className="flex flex-col gap-2.5">
          {state.players.map((p) => (
            <button key={p.seatIndex} type="button" onClick={() => onOpenPlayer(p.seatIndex)} className="text-left">
              <div className="flex items-center gap-2 mb-1">
                <AvatarBadge seat={p.seatIndex} avatarId={p.avatarId} size="sm" />
                <span className="text-[12px] font-bold leading-tight text-[#2C241D] flex-1 min-w-0 [overflow-wrap:anywhere]">{p.seatIndex === me?.seatIndex ? `${p.nickname}（我）` : p.nickname}</span>
                <span className="inline-flex items-center gap-0.5 text-[12px] font-black"><CoinIcon size={13} />{p.coins}</span>
                <LandmarkPips player={p} size={7} />
              </div>
              <div className="flex flex-wrap gap-2 pl-1 pt-1">
                {townGroups(p).map(({ kind, count }) => (
                  <TownChip key={kind} kind={kind} count={count} size={34} />
                ))}
              </div>
            </button>
          ))}
        </div>
      </section>

      <section className={card}>
        <h3 className="text-[13px] font-black text-[#2C241D] mb-1.5">地标（每人各一套，建齐即胜）</h3>
        <div className="flex flex-col gap-1.5">
          {LANDMARKS.map((l, i) => (
            <div key={l.id} className="flex items-center gap-2">
              <LandmarkArt id={l.id} className="w-9 h-12 rounded-md shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#2C241D]">
                  {i + 1}. {l.name}
                  <span className="inline-flex items-center gap-0.5 font-black"><CoinIcon size={12} />{l.cost}</span>
                  <span className="rounded-full bg-[#B7791F] px-1.5 text-[10px] text-white leading-4">{l.title}</span>
                </div>
                <div className="text-[11px] leading-4 text-[#574C41]"><CoinText text={l.desc} size={11} /></div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className={card}>
        <h3 className="text-[13px] font-black text-[#2C241D] mb-1.5">规则速查</h3>
        <ul className="flex flex-col gap-1 text-[12px] leading-[18px] text-[#574C41]">
          <li>每回合：掷骰 → 对应点数的建筑开工 → 买一座建筑或一座自己的地标（也可以不建）。</li>
          {(['field', 'shop', 'food', 'estate'] as const).map((c) => (
            <li key={c} className="flex items-center gap-1.5">
              <span className="rounded-full px-1.5 text-[10px] font-bold text-white leading-4" style={{ background: CATEGORY_STYLE[c].color }}>{CATEGORY_STYLE[c].label}</span>
              {CATEGORY_STYLE[c].rule}
            </li>
          ))}
          <li>风车是第 1 座地标：建成后自己可以掷 2 颗骰子。别人掷出 7–12 时，你的田园和食肆照样开工。</li>
          <li>建造时一分钱都没有，银行会接济 1 金。</li>
          <li>胜利：谁先建齐自己的 4 座地标，谁立刻获胜。</li>
          {layout !== 'stack' && (
            <li className="hidden [@media(hover:hover)_and_(pointer:fine)]:block">
              键盘：空格 掷骰 / 确认，1、2 选骰子数，R 重掷，N 不建了，Esc 关闭弹窗。鼠标停在卡牌上可看说明。
            </li>
          )}
        </ul>
      </section>
    </div>
  );
}
