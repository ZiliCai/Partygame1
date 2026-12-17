import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeftRight, BookOpen, Crown, Hammer, Layers, Route, Shield, Sparkles, Trophy } from 'lucide-react';
import {
  canAfford,
  emptyHand,
  handSize,
  ISLE_COST,
  ISLE_HEXES,
  ISLE_RES,
  ISLE_RES_NAMES,
  ISLE_TARGET,
  isleRates,
  roadSpots,
  settleSpots,
  setupSeat,
  type IsleAction,
  type IsleDev,
  type IsleEvent,
  type IsleHand,
  type IsleView,
  type RoomState,
} from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { Dice3D } from '../Dice3D';
import { EmoteButton } from '../EmoteBar';
import { DICE_ROLL_MS } from '../../lib/ludoAnimation';
import { sound } from '../../lib/sound';
import { IsleBoard, type BoardTargets } from './IsleBoard';
import { DevCard, DevReveal, DevSheet, DiscardSheet, OfferPanel, StealSheet, TradeSheet } from './IsleDialogs';
import { IsleFeed } from './IsleFeed';
import { devArt, HandChips, isleColor, isleEdge, IsleText, PieceGlyph, ResIcon, resIcon } from './IslePieces';
import './isle.css';

interface Props {
  room: RoomState;
  view: IsleView;
  mySeatIndex: number | null;
  onAction: (action: IsleAction) => Promise<void>;
  onEmote: (emoteId: string) => void;
}

type Mode = 'road' | 'settle' | 'city' | null;

const calm = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const center = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width };
};

/** Fly a small image from one element to another (both stay put); the copy removes itself. */
function fly(src: string, from: Element | null, to: Element | null, delay = 0, size = 30, back = false) {
  if (!from || !to || calm()) return;
  window.setTimeout(() => {
    const a = center(from);
    const b = center(to);
    if (!a.w || !b.w) return;
    const el = document.createElement(back ? 'div' : 'img');
    if (el instanceof HTMLImageElement) el.src = src;
    el.className = back ? 'isle-fly isle-fly-back' : 'isle-fly';
    Object.assign(el.style, { left: a.x - size / 2 + 'px', top: a.y - size / 2 + 'px', width: size + 'px', height: (back ? size * 1.4 : size) + 'px' });
    document.body.appendChild(el);
    el.animate(
      [
        { transform: 'translate(0,0) scale(.5)', opacity: 0 },
        { transform: 'translate(0,-16px) scale(1.15)', opacity: 1, offset: 0.22 },
        { transform: `translate(${b.x - a.x}px,${b.y - a.y}px) scale(.75)`, opacity: 0.95 },
      ],
      { duration: 760, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'forwards' },
    );
    window.setTimeout(() => el.remove(), 800);
  }, delay);
}

export function IsleGameView({ room, view: v, mySeatIndex, onAction, onEmote }: Props) {
  const me = v.players.find((p) => p.seatIndex === mySeatIndex) ?? null;
  const my = me?.seatIndex ?? null;
  const finished = v.phase === 'finished';
  const hand: IsleHand = v.hand ?? emptyHand();
  const name = (seat: number | null) => (seat === null ? '' : seat === my ? '你' : v.players.find((p) => p.seatIndex === seat)?.nickname ?? '');

  const [busy, setBusy] = useState(false);
  const act = async (a: IsleAction) => {
    setBusy(true);
    try {
      await onAction(a);
      return true;
    } catch {
      return false;
    } finally {
      setBusy(false);
    }
  };
  const [mode, setMode] = useState<Mode>(null);
  const [trade, setTrade] = useState(false);
  const [devOpen, setDevOpen] = useState<{ d: IsleDev; fresh: boolean } | null>(null);
  const [reveal, setReveal] = useState<{ d: IsleDev; key: number } | null>(null);
  useEffect(() => setMode(null), [v.phase, v.current, v.turn]);
  useEffect(() => {
    if (v.offer) setTrade(false);
  }, [v.offer]);

  /* ---------- animations: dice, production, steals ---------- */
  const lastRoll = [...v.events].reverse().find((e): e is Extract<IsleEvent, { kind: 'roll' }> => e.kind === 'roll') ?? null;
  const [glow, setGlow] = useState<{ n: number; key: number } | null>(null);
  const [gains, setGains] = useState<{ key: number; by: Record<number, IsleHand> } | null>(null);
  const seenSeq = useRef(v.events.at(-1)?.seq ?? 0);
  useEffect(() => {
    const fresh = v.events.filter((e) => e.seq > seenSeq.current);
    seenSeq.current = v.events.at(-1)?.seq ?? seenSeq.current;
    const timers: number[] = [];
    const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, calm() ? 0 : ms));
    const target = (seat: number) =>
      (seat === my ? document.querySelector('[data-isle-hand]') : null) ?? document.querySelector(`[data-isle-chip="${seat}"]`);
    for (const e of fresh) {
      if (e.kind === 'roll') {
        sound.playDice();
        const sum = e.dice[0] + e.dice[1];
        later(DICE_ROLL_MS, () => {
          setGlow({ n: sum, key: e.seq });
          if (e.gains.length) {
            sound.playStep();
            setGains({ key: e.seq, by: Object.fromEntries(e.gains.map((g) => [g.seat, g.hand])) });
          }
        });
        later(DICE_ROLL_MS + 2600, () => {
          setGlow((g) => (g?.key === e.seq ? null : g));
          setGains((g) => (g?.key === e.seq ? null : g));
        });
        // One flying card per building that produced, from its hex to the owner.
        let k = 0;
        for (const g of e.gains)
          for (const r of ISLE_RES) {
            let left = g.hand[r];
            for (const h of ISLE_HEXES) {
              if (!left || v.board.numbers[h.id] !== sum || v.board.terrain[h.id] !== r || h.id === v.robber) continue;
              for (const x of h.vertices) {
                const b = v.buildings[x];
                if (!left || b?.seat !== g.seat) continue;
                const n = Math.min(left, b.kind === 'city' ? 2 : 1);
                for (let i = 0; i < n; i++)
                  fly(resIcon(r), document.querySelector(`[data-isle-hex="${h.id}"] .isle-token`), target(g.seat), DICE_ROLL_MS + 120 + 90 * k++);
                left -= n;
              }
            }
          }
      } else if (e.kind === 'build') sound.playStep();
      else if (e.kind === 'buy') {
        const card = e.seat === my ? v.fresh?.at(-1) : undefined;
        if (card) later(150, () => setReveal({ d: card, key: e.seq }));
        else fly('', document.querySelector('.isle-bankline'), target(e.seat), 0, 22, true);
        sound.playFlight();
      }
      else if (e.kind === 'steal') {
        sound.playCapture();
        fly(e.res ? resIcon(e.res) : '', target(e.from), target(e.seat), 150, 26, !e.res);
      } else if (e.kind === 'trade') {
        sound.playMove();
        for (const r of ISLE_RES) {
          if (e.give[r]) fly(resIcon(r), target(e.seat), target(e.with), 0, 26);
          if (e.get[r]) fly(resIcon(r), target(e.with), target(e.seat), 120, 26);
        }
      } else if (e.kind === 'dev' || e.kind === 'award') sound.playEmote();
    }
    return () => timers.forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.events]);

  /* ---------- whose move, and what the board offers ---------- */
  const setupMine = v.phase === 'setup' && my !== null && setupSeat(v) === my;
  const myTurn = !finished && v.phase !== 'setup' && v.current === my;
  const freeRoads = myTurn && v.freeRoads > 0;
  const main = myTurn && v.phase === 'main' && !freeRoads;
  const discardNeed = my !== null && v.phase === 'discard' ? v.discards[my] ?? 0 : 0;
  const mySettlements = my === null ? [] : v.buildings.flatMap((b, x) => (b?.seat === my && b.kind === 'settlement' ? [x] : []));
  const roadsOk = my !== null ? roadSpots(v, my) : [];
  const settleOk = my !== null ? settleSpots(v, my) : [];
  const rates = my !== null ? isleRates(v, my) : emptyHand();

  let targets: BoardTargets = {};
  if (setupMine) targets = v.setup.vertex === null ? { vertices: settleSpots(v, my!, true) } : { edges: roadSpots(v, my!, v.setup.vertex) };
  else if (freeRoads) targets = { edges: roadsOk };
  else if (myTurn && v.phase === 'robber') targets = { hexes: ISLE_HEXES.filter((h) => h.id !== v.robber).map((h) => h.id) };
  else if (main && mode === 'road') targets = { edges: roadsOk };
  else if (main && mode === 'settle') targets = { vertices: settleOk };
  else if (main && mode === 'city') targets = { vertices: mySettlements };

  const onVertex = async (x: number) => {
    if (busy) return;
    if (setupMine || mode === 'settle') await act({ type: 'settle', vertex: x });
    else if (mode === 'city') await act({ type: 'city', vertex: x });
    setMode(null);
  };
  const onEdge = async (e: number) => {
    if (busy) return;
    await act({ type: 'road', edge: e });
    setMode(null);
  };
  const onHex = (h: number) => !busy && void act({ type: 'robber', hex: h });

  /* ---------- prompt ---------- */
  const cur = v.phase === 'setup' ? setupSeat(v) : v.current;
  const waitingDiscard = Object.keys(v.discards).map(Number);
  const prompt = finished
    ? `${name(v.winner)} 拿到 ${v.players.find((p) => p.seatIndex === v.winner)?.finalPoints ?? ISLE_TARGET} 分，获胜！`
    : v.phase === 'setup'
      ? setupMine
        ? v.setup.vertex === null
          ? `选一个闪光的路口，建你的第 ${v.setup.step < v.order.length ? 1 : 2} 座村庄`
          : '给刚建的村庄修一条路'
        : `${name(cur)} 正在布置开局村庄`
      : v.phase === 'roll'
        ? myTurn
          ? freeRoads
            ? `免费修路：还剩 ${v.freeRoads} 段`
            : '轮到你了：掷骰子' + (v.dev?.includes('knight') && !v.devPlayed ? '（也可以先打护卫）' : '')
          : `等 ${name(cur)} 掷骰子`
        : v.phase === 'discard'
          ? discardNeed
            ? `掷出 7：你要弃掉 ${discardNeed} 张牌`
            : `掷出 7：等 ${waitingDiscard.map(name).join('、')} 弃牌`
          : v.phase === 'robber'
            ? myTurn
              ? '点一块地，把山贼挪过去'
              : `${name(cur)} 正在挪山贼`
            : v.phase === 'steal'
              ? myTurn
                ? '选一位玩家抽牌'
                : `${name(cur)} 正在挑人抽牌`
              : freeRoads
                ? `免费修路：还剩 ${v.freeRoads} 段，点闪光的路段`
                : main
                  ? mode === 'road'
                    ? '点一段闪光的路修路'
                    : mode === 'settle'
                      ? '点一个闪光的路口建村庄'
                      : mode === 'city'
                        ? '点你的一座村庄，升级成城镇'
                        : '建造、交易，或者结束回合'
                  : `${name(cur)} 的回合`;

  /* ---------- players ---------- */
  const ordered = v.order.map((s) => v.players.find((p) => p.seatIndex === s)!);
  const playersEl = (
    <div className="isle-players">
      {ordered.map((p) => {
        const turn = !finished && p.seatIndex === cur;
        const pts = finished ? p.finalPoints ?? p.points : p.seatIndex === my ? v.myPoints ?? p.points : p.points;
        const g = gains?.by[p.seatIndex];
        return (
          <div
            key={p.seatIndex}
            className="isle-chip"
            data-isle-chip={p.seatIndex}
            data-turn={turn || undefined}
            data-me={p.seatIndex === my || undefined}
            data-win={(finished && p.seatIndex === v.winner) || undefined}
            style={{ ['--pc' as string]: isleColor(p.seatIndex), ['--pe' as string]: isleEdge(p.seatIndex) }}
          >
            <div className="isle-chip-top">
              <AvatarBadge seat={p.seatIndex} avatarId={p.avatarId} size="md" className="isle-avatar shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="isle-chip-name [overflow-wrap:anywhere]">
                  {finished && p.seatIndex === v.winner && <Trophy className="mr-0.5 inline h-3.5 w-3.5 text-[#B7791F]" />}
                  {p.nickname}
                  {p.seatIndex === my && <span className="isle-you">你</span>}
                </div>
                <div className="isle-chip-stats">
                  <span title="手牌">
                    <Layers className="h-3 w-3" />
                    {p.handCount}
                  </span>
                  <span title="锦囊">
                    <Sparkles className="h-3 w-3" />
                    {p.devCount}
                  </span>
                  <span
                    title={v.largestArmy === p.seatIndex ? '最强护卫队 +2 分' : '打出的护卫'}
                    data-award={v.largestArmy === p.seatIndex || undefined}
                  >
                    <Shield className="h-3 w-3" />
                    {p.knights}
                    {v.largestArmy === p.seatIndex && <b>+2</b>}
                  </span>
                  <span
                    title={v.longestRoad === p.seatIndex ? '最长道路 +2 分' : '最长连续道路'}
                    data-award={v.longestRoad === p.seatIndex || undefined}
                  >
                    <Route className="h-3 w-3" />
                    {p.roadLength}
                    {v.longestRoad === p.seatIndex && <b>+2</b>}
                  </span>
                </div>
              </div>
              <div className="isle-chip-pts" title={p.seatIndex === my && !finished ? '含你手里的牌坊' : '分数'}>
                {pts}
                <small>/{v.target}</small>
              </div>
            </div>
            {g && (
              <span key={gains!.key} className="isle-chip-gain">
                <HandChips hand={g} size={16} />
              </span>
            )}
          </div>
        );
      })}
    </div>
  );

  /* ---------- dice ---------- */
  const canRoll = myTurn && v.phase === 'roll' && !freeRoads && !busy;
  const diceEl = (
    <div className="isle-dice" data-coach={canRoll||undefined} data-live={canRoll || undefined}>
      {[0, 1].map((i) => (
        <Dice3D
          key={i}
          value={lastRoll?.dice[i] ?? null}
          rollKey={lastRoll?.seq ?? 0}
          size={24}
          accent="#FFE7A3"
          canRoll={canRoll}
          pending={busy && v.phase === 'roll'}
          onRoll={() => void act({ type: 'roll' })}
        />
      ))}
      {lastRoll && v.phase !== 'roll' && v.phase !== 'setup' && (
        <b className="isle-dice-sum" data-seven={lastRoll.dice[0] + lastRoll.dice[1] === 7 || undefined}>
          {lastRoll.dice[0] + lastRoll.dice[1]}
        </b>
      )}
    </div>
  );

  /* ---------- my hand and actions ---------- */
  const p = me;
  const canPlayDev = myTurn && (v.phase === 'roll' || v.phase === 'main') && !v.devPlayed && !freeRoads && !v.offer;
  const devWhy = !myTurn ? '轮到你时才能打' : v.devPlayed ? '这回合已经打过一张锦囊' : '先处理完眼前这一步';
  const build = (m: Exclude<Mode, null>, label: string, cost: IsleHand, ok: boolean, icon: ReactNode) => (
    <button
      type="button"
      className="isle-build"
      data-on={mode === m || undefined}
      disabled={!main || busy || !ok}
      onClick={() => setMode(mode === m ? null : m)}
    >
      <span className="isle-build-label">
        {icon}
        {label}
      </span>
      <span className="isle-build-cost">
        <HandChips hand={cost} size={14} />
      </span>
    </button>
  );
  const handEl = p && (
    <section className="isle-hand" data-isle-hand>
      <div className="isle-cards">
        {ISLE_RES.map((r) => (
          <div key={r} className="isle-card" data-res={r} data-zero={hand[r] === 0 || undefined} title={ISLE_RES_NAMES[r]}>
            <ResIcon r={r} size={34} />
            <b>{hand[r]}</b>
            <span>{ISLE_RES_NAMES[r]}</span>
          </div>
        ))}
      </div>
      {v.dev?.length || v.fresh?.length ? (
        <div className="isle-devrow" data-isle-devs>
          <span className="isle-devrow-label">
            <Sparkles className="h-3.5 w-3.5" />
            锦囊
          </span>
          <div className="isle-devrow-cards">
            {v.dev!.map((d, i) => (
              <DevCard key={'d' + i} d={d} ready={canPlayDev && d !== 'point'} onClick={() => setDevOpen({ d, fresh: false })} />
            ))}
            {v.fresh!.map((d, i) => (
              <DevCard key={'f' + i} d={d} fresh onClick={() => setDevOpen({ d, fresh: true })} />
            ))}
          </div>
        </div>
      ) : null}
      <div className="isle-actions">
        {v.phase === 'roll' && myTurn && !freeRoads ? (
          <button type="button" className="isle-primary isle-roll" disabled={busy} onClick={() => void act({ type: 'roll' })}>
            掷骰子
          </button>
        ) : (
          <>
            {build('road', '修路', ISLE_COST.road, canAfford(hand, ISLE_COST.road) && p.pieces.road > 0 && roadsOk.length > 0, <PieceGlyph kind="road" seat={p.seatIndex} size={15} />)}
            {build(
              'settle',
              '村庄',
              ISLE_COST.settlement,
              canAfford(hand, ISLE_COST.settlement) && p.pieces.settlement > 0 && settleOk.length > 0,
              <PieceGlyph kind="settlement" seat={p.seatIndex} size={15} />,
            )}
            {build('city', '城镇', ISLE_COST.city, canAfford(hand, ISLE_COST.city) && p.pieces.city > 0 && mySettlements.length > 0, <PieceGlyph kind="city" seat={p.seatIndex} size={15} />)}
            <button
              type="button"
              className="isle-build"
              disabled={!main || busy || !canAfford(hand, ISLE_COST.dev) || v.devLeft === 0}
              onClick={() => void act({ type: 'buy' })}
            >
              <span className="isle-build-label">
                <Sparkles className="h-3.5 w-3.5" />
                锦囊
              </span>
              <span className="isle-build-cost">
                <HandChips hand={ISLE_COST.dev} size={14} />
              </span>
            </button>
          </>
        )}
      </div>
      <div className="isle-actions">
        <button type="button" className="isle-ghost-btn" disabled={!main || busy || !!v.offer || handSize(hand) === 0} onClick={() => setTrade(true)}>
          <ArrowLeftRight className="h-4 w-4" /> 交易
        </button>
        <button type="button" className="isle-primary" disabled={!main || busy || !!v.offer} onClick={() => void act({ type: 'end' })}>
          结束回合
        </button>
        <RulesButton />
        <EmoteButton onSend={onEmote} />
      </div>
      {main && (settleOk.length === 0 || p.pieces.settlement === 0) && canAfford(hand, ISLE_COST.settlement) && (
        <p className="isle-hint">{p.pieces.settlement === 0 ? '5 座村庄都建了，先把村庄升级成城镇。' : '还没有能建村庄的路口：村庄要建在自己的路上，并和别的建筑隔开至少一段路。'}</p>
      )}
    </section>
  );

  /* ---------- final ---------- */
  const finalEl = finished && (
    <section className="isle-final">
      <h3>
        <Crown className="h-4 w-4" /> 最终得分
      </h3>
      <table>
        <thead>
          <tr>
            <th>玩家</th>
            <th>村庄</th>
            <th>城镇</th>
            <th>道路</th>
            <th>护卫</th>
            <th>牌坊</th>
            <th>合计</th>
          </tr>
        </thead>
        <tbody>
          {[...v.players]
            .sort((a, b) => (b.finalPoints ?? 0) - (a.finalPoints ?? 0))
            .map((q) => {
              const mine = v.buildings.filter((b) => b?.seat === q.seatIndex);
              return (
                <tr key={q.seatIndex} data-win={q.seatIndex === v.winner || undefined}>
                  <td className="[overflow-wrap:anywhere]">{q.nickname}</td>
                  <td>{mine.filter((b) => b!.kind === 'settlement').length}</td>
                  <td>{mine.filter((b) => b!.kind === 'city').length}</td>
                  <td>{v.longestRoad === q.seatIndex ? '+2' : '—'}</td>
                  <td>{v.largestArmy === q.seatIndex ? '+2' : '—'}</td>
                  <td>{(q.finalPoints ?? q.points) - q.points || '—'}</td>
                  <td>
                    <b>{q.finalPoints ?? q.points}</b>
                  </td>
                </tr>
              );
            })}
        </tbody>
      </table>
    </section>
  );

  const devPick = devOpen;
  return (
    <div className="isle-game">
      {playersEl}
      <div className="isle-main">
        <div className="isle-board-col">
          <div className="isle-board-wrap">
            <IsleBoard v={v} targets={targets} glow={glow} onVertex={onVertex} onEdge={onEdge} onHex={onHex} />
          </div>
          <div className="isle-bankline">
            <span className="isle-bankline-label">银行</span>
            {ISLE_RES.map((r) => (
              <span key={r} title={ISLE_RES_NAMES[r]}>
                <ResIcon r={r} size={16} />
                {v.bank[r]}
              </span>
            ))}
            <span title="剩余锦囊">
              <Sparkles className="h-3.5 w-3.5" />
              {v.devLeft}
            </span>
          </div>
        </div>
        <div className="isle-side">
          <div className="isle-dock">
          <div className="isle-prompt" data-mine={setupMine || myTurn || discardNeed > 0 || undefined} data-done={finished || undefined}>
            <Hammer className="h-4 w-4 shrink-0" />
            <span>{prompt}</span>
            {mode && main && (
              <button type="button" className="isle-prompt-cancel" onClick={() => setMode(null)}>
                取消
              </button>
            )}
            {v.phase !== 'setup' && diceEl}
          </div>
          <OfferPanel v={v} me={my} hand={v.hand} act={act} busy={busy} />
          {handEl}
          {!me && (
            <div className="isle-actions justify-center">
              <span className="text-xs text-[#7A6A55]">你在旁观 · 房间 {room.code}</span>
              <RulesButton />
            </div>
          )}
          </div>
          {finalEl}
          <IsleFeed v={v} me={my} />
        </div>
      </div>

      {trade && main && <TradeSheet v={v} hand={hand} rates={rates} act={act} onClose={() => setTrade(false)} />}
      {discardNeed > 0 && <DiscardSheet key={v.seq} hand={hand} need={discardNeed} act={act} />}
      {myTurn && v.phase === 'steal' && <StealSheet v={v} act={act} />}
      {reveal && (
        <DevReveal
          key={reveal.key}
          d={reveal.d}
          onClose={() => {
            fly(devArt(reveal.d), document.querySelector('.isle-flip'), document.querySelector('[data-isle-devs]'), 0, 56);
            setReveal(null);
          }}
        />
      )}
      {devPick && (
        <DevSheet
          d={devPick.d}
          fresh={devPick.fresh}
          canPlay={canPlayDev && !devPick.fresh && devPick.d !== 'point' && (devPick.d === 'knight' || v.phase === 'main' || v.phase === 'roll')}
          why={devWhy}
          bank={v.bank}
          act={act}
          onClose={() => setDevOpen(null)}
        />
      )}
    </div>
  );
}

function RulesButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="isle-icon-btn" aria-label="规则">
        <BookOpen className="h-4 w-4" />
      </button>
      {open && (
        <div className="isle-sheet-backdrop" onClick={() => setOpen(false)}>
          <div className="isle-sheet isle-rules" role="dialog" aria-label="丰饶岛规则" onClick={(e) => e.stopPropagation()}>
            <h3>丰饶岛 · 规则</h3>
            <ul>
              <li><IsleText text="开局按顺序每人建 1 座村庄、修 1 条路，再倒序来一轮。第二座村庄立刻拿到周围地块各 1 张资源。" /></li>
              <li><IsleText text="每回合先掷两颗骰子：点数对应的地块给相邻的村庄 1 张、城镇 2 张资源（山贼所在地块不产）。" /></li>
              <li><IsleText text="掷出 7：手牌超过 7 张的人弃掉一半；掷骰的人把山贼挪到另一块地，并从那里的一位玩家手里抽 1 张。" /></li>
              <li><IsleText text="然后可以按任意顺序建造、交易。和其他玩家交易随意谈；和银行 4 换 1，有港口按港口比例。" /></li>
              <li className="isle-rules-costs">
                <span>
                  <PieceGlyph kind="road" seat={0} /> 道路 <HandChips hand={ISLE_COST.road} size={14} />
                </span>
                <span>
                  <PieceGlyph kind="settlement" seat={0} /> 村庄（1 分）<HandChips hand={ISLE_COST.settlement} size={14} />
                </span>
                <span>
                  <PieceGlyph kind="city" seat={0} /> 城镇（2 分）<HandChips hand={ISLE_COST.city} size={14} />
                </span>
                <span>
                  <Sparkles className="inline h-3.5 w-3.5" /> 锦囊 <HandChips hand={ISLE_COST.dev} size={14} />
                </span>
              </li>
              <li><IsleText text="村庄要建在自己的路上，且相邻路口都不能有建筑。城镇由自己的村庄升级。" /></li>
              <li><IsleText text="锦囊买下的当回合不能用，每回合最多打一张（牌坊不用打出，直接计分）。护卫可以在掷骰前打。" /></li>
              <li><IsleText text="连续道路至少 5 段且最长的人得「最长道路」2 分；打出至少 3 张护卫且最多的人得「最强护卫队」2 分。" /></li>
              <li>在自己的回合拿到 {ISLE_TARGET} 分即获胜。</li>
            </ul>
            <button type="button" className="isle-primary mt-2 w-full" onClick={() => setOpen(false)}>
              知道了
            </button>
          </div>
        </div>
      )}
    </>
  );
}

