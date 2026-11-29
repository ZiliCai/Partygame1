// node --import tsx reviews/railway-balance/audit.ts hard|mixed|rush|hoard|swap players games-or-pairs seed
import assert from 'node:assert/strict';
import { observed } from './observe.js';
import * as engine from '../../packages/shared/src/games/railway/engine.js';
import { RAIL_CITIES as cities, RAIL_ROUTES as routes,
  RAIL_TICKETS as tickets, RAIL_COLORS as colors } from '../../packages/shared/src/games/railway/data.js';
import { railActions, railAvailable, railTicketStatus, RAIL_TURN_LIMIT } from '../../packages/shared/src/games/railway/rules.js';
import type { RailwayView, RailAction } from '../../packages/shared/src/games/railway/types.js';
import type { RoomSeat } from '../../packages/shared/src/types/common.js';

const [mode, players, samples, batch] = process.argv.slice(2);
const n = Number(players), games = Number(samples), seed = Number(batch);
assert(['hard', 'mixed', 'rush', 'hoard', 'swap'].includes(mode) && Number.isInteger(n) && n >= 2 && n <= 5
  && Number.isSafeInteger(games) && games > 0 && Number.isSafeInteger(seed));
// Historical endpoint for paired replay on the current checkout. Local to this audit process.
if (process.env.RAIL_AUDIT_BASELINE === '1') {
  assert.deepEqual(tickets[0], { id: 0, a: '喀什', b: '沈阳', points: 22 });
  tickets[0] = { ...tickets[0], b: '哈尔滨' };
}
function stream(key: number) {
  return () => {
    key = (key + 0x6D2B79F5) | 0;
    let x = Math.imul(key ^ key >>> 15, key | 1);
    x ^= x + Math.imul(x ^ x >>> 7, x | 61);
    return ((x ^ x >>> 14) >>> 0) / 4294967296;
  };
}
const rows = <T>(len: number, init: () => T) => Array.from({length: len}, init);
const zeros = (len: number) => rows(len, () => 0);
const roleStats = () => ({ seats: 0, win: 0, score: 0, done: 0, held: 0, route: 0, net: 0 });
const cards = [...colors, 'loco'] as const;
const stats = {
  seats: rows(n, () => ({ win: 0, square: 0, score: 0 })),
  roles: { hard: roleStats(), normal: roleStats(), rush: roleStats(), hoard: roleStats() },
  tickets: tickets.map(() => ({ offered: 0, held: 0, done: 0, net: 0, win: 0, rejectedWin: 0, lateDead: 0 })),
  routes: routes.map(() => ({ claims: 0, turn: 0, cuts: 0 })), cityGames: zeros(cities.length),
  paid: zeros(cards.length), gray: zeros(cards.length), received: zeros(cards.length),
  turns: 0, trigger: 0, trains: 0, blocked: 0, limit: 0, draws: 0, drawGames: 0,
  sweeps: 0, sweepGames: 0, refills: 0, empty: 0, emptyGames: 0, recycle: 0, dryGames: 0,
  routePoints: 0, ticketPoints: 0, bonus: 0, changed: 0, halfBehind: 0, triggerBehind: 0,
  margins: {} as Record<number, number>,
};
const ends = routes.map(r => [r.a, r.b].map(city => cities.findIndex(c => c.name === city)));
const stations = tickets.map(t => [t.a, t.b].map(city => cities.findIndex(c => c.name === city)));
type Claim = { route: number, seat: number, step: number };
type Choice = { seat: number, id: number, kept: boolean, step: number };

// Undo claims newest first. The first restored path identifies the exact move that cut the ticket.
function countCuts(owners: (number|null)[], claims: Claim[], seat: number, failed: Choice[]) {
  if (!failed.length) return;
  const parent = cities.map((_, i) => i);
  function root(i: number) {
    while (parent[i] !== i) i = parent[i];
    return i;
  }
  function unite(id: number) {
    const [a, b] = ends[id];
    parent[root(a)] = root(b);
  }
  const connected = (id: number) => root(stations[id][0]) === root(stations[id][1]);
  for (const r of routes) {
    if (owners[r.id] === seat || railAvailable(owners, n, seat, r.id)) unite(r.id);
  }
  let pending = failed.filter(c => !connected(c.id));
  for (let i = claims.length - 1; i >= 0 && pending.length; i--) {
    const claim = claims[i];
    if (claim.seat === seat) continue;
    unite(claim.route);
    pending = pending.filter(c => {
      if (!connected(c.id)) return true;
      if (claim.step > c.step) stats.routes[claim.route].cuts++;
      else stats.tickets[c.id].lateDead++;
      return false;
    });
  }
  assert.equal(pending.length, 0);
}

function probe(v: RailwayView, hoard: boolean, rng: () => number): RailAction {
  const actions = railActions(v);
  if (actions[0].type === 'keep') {
    const sorted = [...v.offer].sort((a,b) => tickets[a].points - tickets[b].points);
    return { type: 'keep', ids: sorted.slice(0, v.phase === 'setup' ? 2 : 1) };
  }
  const claims = actions.filter(a => a.type === 'claim').sort((a,b) =>
    routes[b.route].length - routes[a.route].length || a.locos - b.locos);
  const draws = actions.filter(a => a.type === 'blind' || a.type === 'face');
  const me = v.players[v.viewer!];
  if (claims.length && (!draws.length || (!hoard && (routes[claims[0].route].length >= 4 ||
    v.remainingTurns !== null || me.handCount >= 16 || me.trains < 4)))) return claims[0];
  const ranked = draws.map(a => {
    const c = a.type === 'face' ? v.market[a.slot] : null;
    const value = !c ? 1 : c === 'loco' ? 7 : v.hand![c] < 6 ? 2 + v.hand![c] : 0;
    return { a, score: value + rng() };
  });
  return ranked.sort((a,b) => b.score - a.score)[0]?.a ?? claims[0] ?? actions[0];
}

// The common opening ticket is slot 0. The shuffle randomizes which two tickets occupy slots 1 and 2.
const swaps = tickets.map(() => ({ pairs: 0, delta: 0, square: 0 }));
function playSwap(seats: RoomSeat[], focal: number, slot: number, deckKey: number, botKeys: number[]) {
  const rng = stream(deckKey), bots = botKeys.map(stream);
  let s = engine.createRailway(seats, rng);
  const offer = s.players[focal].offer;
  let step = 0;
  while (s.phase !== 'finished') {
    assert(++step <= n + 2 * RAIL_TURN_LIMIT);
    const seat = s.active;
    const action = s.phase === 'setup' && seat === focal
      ? { type: 'keep' as const, ids: [offer[0], offer[slot]] }
      : engine.railwayEngine.chooseBotAction(s, seat, bots[seat], 'hard');
    assert(action);
    s = engine.applyRailway(s, seat, action, rng);
  }
  const winners = engine.railwayEngine.extractMatchResult(s).participants.filter(p => p.rank === 1);
  return { id: offer[slot], win: winners.some(p => p.seatIndex === focal) ? 1 / winners.length : 0 };
}

for (let game = 0; game < games; game++) {
  // The same game number/size/seed can also be paired across versions and strategy interventions.
  const master = stream(seed ^ Math.imul(n, 0x85ebca6b) ^ Math.imul(game + 1, 0x9e3779b1));
  const deckKey = master() * 2**32, rng = stream(deckKey), checkRng = stream(deckKey);
  const botKeys = rows(n, () => master() * 2**32);
  const bots = botKeys.map(stream);
  const roles = rows(n, () => 'hard' as keyof typeof stats.roles);
  for (let j = 0; j < n; j++) {
    const pos = (j + game) % n;
    if (mode === 'mixed' && j % 2 === 0 && j < n - 1) roles[pos] = 'normal';
    if ((mode === 'rush' || mode === 'hoard') && j === 0) roles[pos] = mode;
  }
  const seats: RoomSeat[] = roles.map((role, seatIndex) => ({ seatIndex, userId: String(seatIndex),
    nickname: role, avatarId: 'a01', isBot: true, isHost: !seatIndex, connected: true, ready: true }));
  if (mode === 'swap') {
    const first = playSwap(seats, game % n, 1, deckKey, botKeys);
    const second = playSwap(seats, game % n, 2, deckKey, botKeys);
    for (const [take, drop] of [[first, second], [second, first]]) {
      const t = swaps[take.id], difference = take.win - drop.win;
      t.pairs++;
      t.delta += difference;
      t.square += difference ** 2;
    }
    continue;
  }
  const ev = observed.events;
  ev.sweeps = ev.refills = ev.empty = ev.recycle = 0;
  let s = observed.createRailway(seats, rng);
  let check = game === 0 ? engine.createRailway(seats, checkRng) : null;
  if (check) assert.deepEqual(s, check);
  const claims: Claim[] = [], choices: Choice[] = [], publicScores: number[][] = [zeros(n)];
  let step = 0, trigger = 0, drawCount = 0, dry = false;
  while (s.phase !== 'finished') {
    if (++step > n + 2 * RAIL_TURN_LIMIT) throw Error('Stalled game ' + game);
    const seat = s.active, role = roles[seat], p = s.players[seat];
    const action = role === 'hard' || role === 'normal'
      ? engine.railwayEngine.chooseBotAction(s, seat, bots[seat], role)
      : probe(engine.projectRailway(s, seat), role === 'hoard', bots[seat]);
    assert(action);
    if (action.type === 'keep') {
      for (const id of p.offer) choices.push({ seat, id, kept: action.ids.includes(id), step });
    } else if (action.type === 'tickets') drawCount++;
    else if (action.type === 'claim') {
      const r = routes[action.route], color = cards.indexOf(action.color);
      const ordinary = r.length - action.locos;
      stats.paid[color] += ordinary;
      stats.paid[8] += action.locos;
      if (r.color === 'gray') { stats.gray[color] += ordinary; stats.gray[8] += action.locos; }
      stats.routes[r.id].claims++;
      stats.routes[r.id].turn += s.turns + 1;
      claims.push({ route: r.id, seat, step });
    }
    const next = observed.applyRailway(s, seat, action, rng);
    if (check) {
      check = engine.applyRailway(check, seat, action, checkRng);
      assert.deepEqual(next, check);
    }
    dry ||= next.deck.length + next.discard.length === 0;
    if (next.turns !== s.turns) publicScores.push(next.players.map(player => player.points));
    if (s.remainingTurns === null && next.remainingTurns !== null) trigger = next.turns;
    s = next;
  }
  stats.turns += s.turns;
  stats.trigger += trigger;
  stats[s.endReason!]++;
  stats.draws += drawCount;
  stats.drawGames += Number(drawCount > 0);
  stats.dryGames += Number(dry);
  stats.emptyGames += Number(ev.empty > 0);
  stats.sweepGames += Number(ev.sweeps > 0);
  for (const key of ['empty', 'sweeps', 'refills', 'recycle'] as const) stats[key] += ev[key];
  const usedCities = new Set(claims.flatMap(c => ends[c.route]));
  for (const city of usedCities) stats.cityGames[city]++;
  const ranking = engine.railwayEngine.extractMatchResult(s).participants;
  const winners = ranking.filter(p => p.rank === 1).map(p => p.seatIndex);
  const margin = ranking[0].score - ranking[1].score;
  stats.margins[margin] = (stats.margins[margin] ?? 0) + 1;
  const noBonus = s.players.map(p => [p.final!.total - p.final!.bonus, p.final!.completed, p.final!.longest]);
  const cmp = (a: number[], b: number[]) => b[0]-a[0] || b[1]-a[1] || b[2]-a[2];
  const best = [...noBonus].sort(cmp)[0];
  stats.changed += Number(noBonus.some((v, i) => (cmp(v, best) === 0) !== winners.includes(i)));
  const behind = (turn: number) => winners.filter(i => publicScores[turn][i] < Math.max(...publicScores[turn])).length / winners.length;
  stats.halfBehind += behind(Math.floor(s.turns / 2));
  if (trigger) stats.triggerBehind += behind(trigger);
  for (const p of s.players) {
    const seat = p.seatIndex, f = p.final!, win = winners.includes(seat) ? 1 / winners.length : 0;
    const st = stats.seats[seat], role = stats.roles[roles[seat]];
    st.win += win; st.square += win * win; st.score += f.total;
    role.seats++; role.win += win; role.score += f.total; role.done += f.completed;
    role.held += p.tickets.length; role.route += p.points; role.net += f.ticketPoints;
    stats.routePoints += p.points; stats.ticketPoints += f.ticketPoints; stats.bonus += f.bonus;
    cards.forEach((c,i) => stats.received[i] += p.hand[c]);
    const done = new Set(railTicketStatus(s.owners, seat, p.tickets).filter(t => t.done).map(t => t.id));
    const failed: Choice[] = [];
    for (const choice of choices.filter(c => c.seat === seat)) {
      const t = stats.tickets[choice.id]; t.offered++;
      if (!choice.kept) { t.rejectedWin += win; continue; }
      t.held++; t.win += win; t.done += Number(done.has(choice.id));
      t.net += tickets[choice.id].points * (done.has(choice.id) ? 1 : -1);
      if (!done.has(choice.id)) failed.push(choice);
    }
    countCuts(s.owners, claims, seat, failed);
  }
}
cards.forEach((_,i) => stats.received[i] += stats.paid[i]);
assert.equal(stats.ticketPoints, stats.tickets.reduce((a,t) => a + t.net, 0));
assert.equal(stats.routePoints + stats.ticketPoints + stats.bonus, stats.seats.reduce((a,s) => a+s.score, 0));
console.log(JSON.stringify(mode === 'swap' ? { mode, n, pairs: games, seed, swaps } : { mode, n, games, seed, stats }));
