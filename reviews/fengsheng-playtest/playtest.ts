// Run from the repository root. No room, network connection, or wall-clock sleeps.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fengshengEngine as E, fsCount } from '../../packages/shared/src/games/fengsheng/engine.js';
import { FS_COLOR_NAMES, FS_FACTION_NAMES, FS_FUNC_NAMES, FS_MODE_NAMES, fsCard, fsRole } from '../../packages/shared/src/games/fengsheng/data.js';
import type { FsAction, FsEvent, FsFunc, FsPending, FsState } from '../../packages/shared/src/games/fengsheng/types.js';
import type { BotLevel, RoomSeat } from '../../packages/shared/src/types/common.js';
import { chooseSeatAction } from './seat.js';

const games = Number(process.argv[2] ?? 100);
if (!Number.isSafeInteger(games) || games < 1) throw new Error('参数为每种桌型的正整数局数');
const folder = (name: string) => fileURLToPath(new URL(name, import.meta.url));
const sizes = [5, 7, 9];
const levels: BotLevel[] = ['easy', 'normal', 'hard'];
const funcs = Object.keys(FS_FUNC_NAMES) as FsFunc[];
// Zero-based game indices. A one-game smoke run always prints that game.
const traceGames = [0, 0, 0];

function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), seed | 1);
    x = (x + Math.imul(x ^ (x >>> 7), x | 61)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
function stats() {
  return {
    games: 0, wins: { red: 0, blue: 0, grey: 0, draw: 0 }, turns: 0, deaths: 0, lost: 0,
    myWins: 0, steps: 0, viewsChecked: 0, seconds: [] as number[],
    myPrompts: { main: 0, post: 0, decide: 0, probeDiscard: 0, empty: 0, stack: 0 },
    botPrompts: { main: 0, post: 0, decide: 0, probeDiscard: 0, empty: 0, stack: 0 },
    myResponsePass: 0, myOutsideTurnResponse: 0, myEmptyPass: 0, myStackPass: 0,
    func: Object.fromEntries(funcs.map((f) => [f, { opp: 0, uses: 0, botOpp: 0, botUses: 0, canceled: 0, effect: 0, botEffect: 0 }])) as
      Record<FsFunc, { opp: number; uses: number; botOpp: number; botUses: number; canceled: number; effect: number; botEffect: number }>,
    chaosCards: 0, decodeNew: 0, probesMatched: 0, myLost: 0, botLost: 0, botSpentLastCard: 0,
    botPostPassSpecial: 0, botPostSpecial: 0, botRefusalGaveWin: 0, botRefusalGaveOtherFactionWin: 0,
    mySendBouncedWin: 0, botDirectReturn: 0,
  };
}
type Stats = ReturnType<typeof stats>;
const durationMs = { main: 1560, post: 715, decide: 1170, probeDiscard: 715, empty: 455, stack: 910 };
function promptType(s: FsState): keyof typeof durationMs {
  const k = s.prompt.kind;
  if (k === 'respond') return s.window!.stack.length ? 'stack' : 'empty';
  if (k === 'waiting' || k === 'none') throw new Error('裁判的提示无效');
  return k;
}
const showCard = (id: number) => {
  const c = fsCard(id);
  return `#${id}${FS_COLOR_NAMES[c.color]}${FS_FUNC_NAMES[c.func]}·${FS_MODE_NAMES[c.mode]}` +
    (c.probe ? `（赌${FS_FACTION_NAMES[c.probe.bet]}·${c.probe.effect === 'draw2' ? '抽二' : '弃一'}）` : '');
};
function myAction(a: FsAction) {
  if (a.type === 'pass') return '过';
  if (a.type === 'accept') return '接收';
  if (a.type === 'decline') return '拒收';
  return `${{ play: '打出', send: '传出', discard: '弃掉' }[a.type]}${showCard(a.cardId)}` +
    ('target' in a && a.target !== undefined ? ` → P${a.target}` : '');
}

// Only the referee and statistics collector receive authoritative state.
function audit(s: FsState) {
  const ids = [...s.deck, ...s.aside, ...s.discard, ...s.players.flatMap((p) => [...p.hand, ...p.intel]),
    ...(s.transit ? [s.transit.cardId] : []), ...(s.window?.stack.map((c) => c.cardId) ?? [])];
  assert.equal(ids.length, 81);
  assert.equal(new Set(ids).size, 81);
  for (const viewer of [...s.players.map((p) => p.seatIndex), null, 99]) {
    const v = E.projectStateForViewer(s, viewer);
    const me = s.players.findIndex((p) => p.seatIndex === viewer);
    assert.equal(v.deck.length + v.aside.length, 0);
    for (const [i, p] of v.players.entries()) {
      if (i === me) continue;
      assert.equal(p.hand.length, 0);
      if (!p.out) assert.equal(p.faction, null);
      if (!p.roleFaceUp) assert.equal(p.role, null);
    }
    if (s.transit) {
      const t = s.transit;
      assert.equal(v.transit!.cardId, t.faceUp || t.seenBy.includes(me) ? t.cardId : -1);
    }
    for (const c of v.window?.stack ?? []) if (c.func === 'probe' && c.userIdx !== me && c.targetIdx !== me) assert.equal(c.cardId, -1);
    assert(v.probeNotes.every((n) => n.proberIdx === me || n.targetIdx === me));
    assert(v.history.every((e) => e.t !== 'probeResult' || e.by === me || e.target === me));
    assert(v.logs.every((l) => !l.privateTo || l.privateTo.includes(me)));
    for (const l of v.logs) {
      if (/（赌|其实我是卧底|我是一个好人|弃了一张牌/.test(l.text)) assert(l.privateTo?.includes(me));
    }
    // Public event allowlist for the face-down send/refusal and probe channels.
    for (const e of v.history) {
      if (e.t === 'send' && e.mode !== 'text') assert.equal(e.faceUpCard, null);
      if (e.t === 'decline' && e.card !== null) assert.equal(fsCard(e.card).mode, 'text');
      if (e.t === 'play' && e.func === 'probe') assert.equal(e.card, null);
    }
    if (s.prompt.kind === 'probeDiscard' && s.probeNotes.at(-1)?.proberIdx !== me && s.prompt.idx !== me)
      assert.equal(v.prompt.kind, 'waiting');
  }
}

function newEvents(s: FsState, after: FsState): FsEvent[] {
  if (after.history.length < 600) return after.history.slice(s.history.length);
  // At the ring-buffer limit align the retained prefix with the previous suffix.
  let overlap = Math.min(s.history.length, after.history.length);
  while (overlap && JSON.stringify(s.history.slice(-overlap)) !== JSON.stringify(after.history.slice(0, overlap))) overlap--;
  return after.history.slice(overlap);
}

// Match observed effects to the declarer even when other players close the window.
function settledStack(s: FsState, actor: number, action: FsAction): FsPending[] {
  const entries = (s.window?.stack ?? []).map((e) => ({ ...e }));
  if (action.type === 'play') {
    const func = fsCard(action.cardId).func;
    entries.push({ func, cardId: action.cardId, userIdx: actor, targetIdx: action.target ?? null,
      targetCard: action.targetCard ?? null, cancels: func === 'counter' ? entries.length - 1 : null, canceled: false });
  }
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i];
    if (!e.canceled && e.cancels !== null) entries[e.cancels].canceled = true;
  }
  return entries;
}

function run(n: number, g: number, a: Stats, trace: boolean) {
  const seat = g % n, seed = n * 100003 + g * 977;
  const gameRng = seeded(seed), botRng = seeded(seed ^ 0x4fa241);
  // Walk clockwise from my seat, rotate which level sits immediately after me.
  const level = (i: number) => levels[((i - seat - 1 + n) % n + g) % 3];
  const seats: RoomSeat[] = Array.from({ length: n }, (_, i) => ({
    seatIndex: i, userId: `u${i}`, nickname: `P${i}`, avatarId: 'a', isHost: i === seat,
    isBot: i !== seat, ready: true, connected: true, ...(i !== seat ? { botLevel: level(i) } : {}),
  }));
  let s = E.createInitialState(seats, { simple: false }, gameRng);
  const v0 = E.projectStateForViewer(s, seat), my = v0.players[seat];
  const lines = trace ? [`${n} 人 · 样本 ${g}（从 0 起）· 种子 ${seed} · 我是 P${seat} ${FS_FACTION_NAMES[my.faction!]} / ${fsRole(my.role!).name}`,
    seats.map((p, i) => `P${i}=${i === seat ? '我' : level(i)}`).join(' '),
    `起手（含已完成的抽牌）：${my.hand.map(showCard).join('、')}`,
    ...v0.logs.map((l) => l.text)] : [];
  let ms = 0, steps = 0, directRefuser: number | null = null;
  let lastCardTurn = -1;
  const effect = (f: FsFunc, by: number) => {
    a.func[f].effect++;
    if (by !== seat) a.func[f].botEffect++;
  };
  audit(s);
  a.viewsChecked += n + 2;
  while (s.phase !== 'finished') {
    const actor = E.getCurrentTurnSeat(s);
    assert.notEqual(actor, null);
    const i = actor!, v = E.projectStateForViewer(s, i);
    const legal = E.getLegalActions(v, i);
    const hinted = new Set(legal.flatMap((x) => x.type === 'play' ? [fsCard(x.cardId).func] : []));
    const mine = i === seat;
    const decision = mine ? chooseSeatAction(v, seat) : null;
    const action = decision?.action ?? E.chooseBotAction(s, i, botRng, level(i));
    assert(action && legal.some((x) => JSON.stringify(x) === JSON.stringify(action)));
    const stage = promptType(s);
    (mine ? a.myPrompts : a.botPrompts)[stage]++;
    ms += mine ? 4000 : durationMs[stage];
    for (const f of hinted) { a.func[f].opp++; if (!mine) a.func[f].botOpp++; }
    if (action.type === 'play') {
      const row = a.func[fsCard(action.cardId).func];
      row.uses++;
      if (!mine) row.botUses++;
      if (!mine && stage === 'main' && v.players[i].hand.length === 1) lastCardTurn = s.turnCount;
      if (!mine && fsCard(action.cardId).func === 'return' && s.transit?.mode === 'direct') a.botDirectReturn++;
    }
    if (stage === 'post' && !mine && (hinted.has('chaos') || hinted.has('probe'))) {
      a.botPostSpecial++;
      if (action.type === 'pass') a.botPostPassSpecial++;
    }
    if (mine && s.prompt.kind === 'respond') {
      if (action.type === 'pass') {
        a.myResponsePass++;
        if (stage === 'empty') a.myEmptyPass++; else a.myStackPass++;
      }
      if (s.turnIdx !== seat) a.myOutsideTurnResponse++;
    }
    if (action.type === 'send') directRefuser = null;
    if (s.transit?.mode === 'direct' && action.type === 'decline') directRefuser = i;
    const after = E.applyAction(s, i, action, gameRng).state;
    const logs = after.logs.filter((l) => Number(l.id.slice(1)) > s.seq);
    const events = newEvents(s, after);
    const stack = after.window?.stack.length ? [] : settledStack(s, i, action);
    const counters = stack.filter((e) => e.func === 'counter' && !e.canceled).reverse();
    const burnedCards = new Set<number>();
    const burns = [...stack].reverse().filter((e) => {
      if (e.func !== 'burn' || e.canceled || e.targetCard === null || burnedCards.has(e.targetCard)) return false;
      burnedCards.add(e.targetCard);
      return true;
    });
    for (const e of events) {
      if (e.t === 'canceled') {
        a.func[e.func].canceled++;
        const c = counters.shift()!;
        assert.equal(stack[c.cancels!].func, e.func);
        assert.equal(stack[c.cancels!].userIdx, e.by);
        effect('counter', c.userIdx);
      }
      if (e.t === 'out' && e.how === 'lost') {
        a.lost++;
        if (e.who === seat) a.myLost++;
        else {
          a.botLost++;
          if (lastCardTurn === s.turnCount && e.who === s.turnIdx) a.botSpentLastCard++;
        }
      }
      if (e.t !== 'obtain') continue;
      if (e.how === 'intercept') effect('intercept', e.by);
      if (e.how === 'locked') effect('lock', e.sender);
      if (e.how === 'chaos') a.chaosCards++;
      if (e.how === 'forced' && e.mode === 'direct' && directRefuser !== null && after.phase === 'finished' &&
        after.players[e.by].faction === fsCard(e.card).color && fsCount(after.players[e.by], fsCard(e.card).color) >= 3) {
        if (directRefuser !== seat) {
          a.botRefusalGaveWin++;
          if (!after.winnerSeatIndices.includes(directRefuser)) a.botRefusalGaveOtherFactionWin++;
        }
        if (e.sender === seat) a.mySendBouncedWin++;
      }
    }
    const chaos = events.find((e) => e.t === 'obtain' && e.how === 'chaos');
    if (chaos?.t === 'obtain') effect('chaos', chaos.sender);
    for (const l of logs) {
      if (l.text.endsWith('面前的一张黑色情报被烧毁')) {
        const b = burns.shift()!;
        assert.equal(b.targetIdx, l.seatIndex);
        effect('burn', b.userIdx);
      }
      if (l.text.startsWith('情报退回给 ') || l.text === '情报掉头往回传') effect('return', l.seatIndex);
      if (l.text.endsWith('偷看了这份情报')) {
        effect('decode', l.seatIndex);
        if (s.transit && !s.transit.faceUp && !s.transit.seenBy.includes(l.seatIndex)) a.decodeNew++;
      }
    }
    for (const note of after.probeNotes.slice(s.probeNotes.length)) {
      effect('probe', note.proberIdx);
      if (note.matched) a.probesMatched++;
    }
    // Lower bound: if the intel immediately leaves circulation the skipped list disappears.
    if (after.transit && s.transit) {
      for (const k of after.transit.skipped.filter((j) => !s.transit!.skipped.includes(j)))
        effect('divert', stack.find((e) => e.func === 'divert' && e.targetIdx === k && !e.canceled)!.userIdx);
    }
    steps++;
    if (trace) {
      const beforeView = E.projectStateForViewer(s, seat), afterView = E.projectStateForViewer(after, seat);
      const messages = afterView.logs.filter((l) => Number(l.id.slice(1)) > s.seq).map((l) => l.text);
      const prompt = beforeView.prompt.kind === 'waiting' ? '等待' : ({
        main: '出牌', post: '传后', empty: s.window?.timing === 'arrive' ? '到达窗口' : '传递窗口',
        stack: '响应栈', decide: '决定', probeDiscard: '试探弃牌',
      })[stage];
      const move = mine ? `${myAction(action)}〔${decision!.reason}〕` : action.type === 'pass' ? '过' : '行动';
      const privateView = mine && (stage === 'decide' || stage === 'empty') && beforeView.transit ?
        `（我看见${beforeView.transit.cardId < 0 ? '牌背' : showCard(beforeView.transit.cardId)}）` : '';
      lines.push(`${String(steps).padStart(3, '0')} T${s.turnCount} P${i} ${prompt}${privateView} · ${move}${messages.length ? ' ｜ ' + messages.join(' / ') : ''}`);
    }
    audit(after);
    a.viewsChecked += n + 2;
    s = after;
    assert(steps < 20000, `未终局 n=${n} g=${g}`);
  }
  a.games++; a.turns += s.turnCount; a.deaths += s.deaths; a.steps += steps;
  a.seconds.push(ms / 1000);
  const first = s.players.find((p) => s.winnerSeatIndices.includes(p.seatIndex));
  a.wins[first?.faction ?? 'draw']++;
  if (s.winnerSeatIndices.includes(seat)) a.myWins++;
  if (trace) {
    lines.push(`共 ${steps} 次决策；${s.turnCount} 个玩家回合；死亡 ${s.deaths}，无法传出 ${s.players.filter((p) => p.out === 'lost').length}；预计 ${(ms / 60000).toFixed(2)} 分钟。`);
    writeFileSync(folder(`trace-${n}.log`), lines.join('\n') + '\n');
  }
}

const result = Object.fromEntries(sizes.map((n, i) => {
  const a = stats();
  for (let g = 0; g < games; g++) run(n, g, a, g === Math.min(traceGames[i], games - 1));
  return [n, a];
}));
writeFileSync(folder('stats.json'), JSON.stringify(result, null, 2) + '\n');
for (const [n, a] of Object.entries(result))
  console.log(`${n}人 ${a.games}局`, a.wins, `平均 ${(a.turns / a.games).toFixed(2)} 回合、${(a.seconds.reduce((x, y) => x + y, 0) / 60 / a.games).toFixed(2)} 分钟`);
