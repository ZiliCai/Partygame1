import { BUILDINGS, BUILDING_BY_KIND, BUILDING_KINDS, emptyBuildings, LANDMARKS, LANDMARK_BY_ID } from './model/data.js';
import { valleyEngine } from './model/engine.js';
import type { BuildingKind, LandmarkId, ValleyAction, ValleyState } from './model/types.js';
import { chooseRoute, routes, type Route } from './strategies.js';

const kinds = BUILDING_KINDS;
const kindIndex = Object.fromEntries(kinds.map((kind, i) => [kind, i])) as Record<BuildingKind, number>;
const bitOf = Object.fromEntries(kinds.map((kind, i) => [kind, 1 << i])) as Record<BuildingKind, number>;
const highKinds = BUILDINGS.filter(b => b.numbers.every(t => t >= 7)).map(b => b.kind);
const maxActions = 5000;

function mix32(value: number): number {
  value = Math.imul(value ^ (value >>> 16), 0x21f0aaad);
  value = Math.imul(value ^ (value >>> 15), 0x735a2d97);
  return (value ^ (value >>> 15)) >>> 0;
}

function rngStream(seed: number) {
  let x = seed;
  return () => {
    x = (x + 0x6d2b79f5) >>> 0;
    let z = Math.imul(x ^ (x >>> 15), x | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
}

function sameAction(a: ValleyAction, b: ValleyAction) {
  if (a.type !== b.type) return false;
  switch (a.type) {
    case 'roll': return b.type === 'roll' && a.dice === b.dice;
    case 'buy': return b.type === 'buy' && a.kind === b.kind;
    case 'landmark': return b.type === 'landmark' && a.id === b.id;
    case 'nudge': return b.type === 'nudge' && a.die === b.die && a.delta === b.delta;
    default: return true;
  }
}

function makeSeats(n: number) {
  return Array.from({length: n}, (_, i) => ({
    seatIndex: i, userId: String(i), nickname: String(i), avatarId: 'fox', isBot: true,
    isHost: i === 0, ready: true, connected: true,
  }));
}

const diceCounts = () => ({one: 0, two: 0, rerollOne: 0, rerollTwo: 0});
const luckCounts = () => ({gained: 0, spent: 0, empty: 0, capped: 0, end: 0});
const flowCounts = () => ({field: 0, shop: 0, food: 0, estate: 0, landmark: 0});
const seatSums = () => ({
  entries: 0, completedEntries: 0, wins: 0, fame: 0, coins: 0, landmarks: 0, landmarkCost: 0,
  firstLandmarks: 0, firstLandmarkWins: 0, ownFirstLandmarkBuilt: 0, ownFirstLandmarkRounds: 0,
  triggers: 0, triggerWins: 0, windmillPlayers: 0, windmillBuilds: 0, highPurchases: 0,
  one: 0, two: 0, firstTurnBuys: emptyBuildings(), firstBuys: emptyBuildings(),
});
const buildingSums = () => ({
  gamesBought: 0, copies: 0, winnerHeld: 0, winnerBought: 0, winnerCopies: 0,
  initial: 0, ever: 0, final: 0, buildOpportunities: 0, finalStock: 0, coins: 0,
});
function makeSums(lineup: string[]) {
  const n = lineup.length;
  return {
    games: 0, completed: 0, rounds: 0, roundsSquared: 0, turns: 0, extraTurns: 0,
    winnerWithTwo: 0, winnerFame: 0, winnerLandmarks: 0, winnerLandmarkCost: 0, winnerCoins: 0,
    winnerWindmill: 0, windmillGames: 0, windmillPlayers: 0, windmillBuilds: 0,
    anyDoubleGames: 0, bothDiceGames: 0, allDoubleGames: 0, fameTieGames: 0,
    dice: diceCounts(), luck: luckCounts(), flows: flowCounts(),
    end: {fame: 0, exhausted: 0, exhaustedAtFinish: 0, bothOnTrigger: 0},
    errors: {stalled: 0, noLegal: 0, illegal: 0, engine: 0},
    market: {initialKinds: 0, initialEightGames: 0, distinctKinds: 0, newKinds: 0, additions: 0,
      changes: 0, noNewKindsGames: 0, neverChangedGames: 0, buildWindows: 0, finalKinds: 0},
    seats: Array.from({length: n}, seatSums),
    lineupWins: Array<number>(n).fill(0),
    outcomesByRoute: Object.fromEntries([...new Set(lineup)].map(r => [r, seatSums()])) as Record<string, ReturnType<typeof seatSums>>,
    buildings: Object.fromEntries(kinds.map(k => [k, buildingSums()])) as Record<BuildingKind, ReturnType<typeof buildingSums>>,
    landmarks: Object.fromEntries(LANDMARKS.map(({id}) => [id, {
      built: 0, gamesBuilt: 0, rounds: 0, ownerWins: 0, first: 0, firstWins: 0,
      bySeat: Array<number>(n).fill(0), ownerWinsBySeat: Array<number>(n).fill(0), coins: 0,
    }])) as Record<LandmarkId, {built: number; gamesBuilt: number; rounds: number; ownerWins: number;
      first: number; firstWins: number; bySeat: number[]; ownerWinsBySeat: number[]; coins: number}>,
  };
}
export type SimSums = ReturnType<typeof makeSums>;

function gameSeat() {
  return {
    one: 0, two: 0, firstTurnBuy: null as BuildingKind | null, firstBuy: null as BuildingKind | null,
    buys: emptyBuildings(), turns: 0, firstLandmarkRound: 0, landmarkCost: 0, windmillBuilds: 0,
  };
}
function maskOf(market: ValleyState['market']) {
  let result = 0;
  for (const item of market) result |= bitOf[item.kind];
  return result;
}
function popCount(bits: number) {
  let count = 0;
  while (bits) { bits &= bits - 1; count++; }
  return count;
}

interface Purchase {id: LandmarkId; pos: number; round: number}
type Failure = keyof SimSums['errors'];

/** Slots in lineup refer to distinct entrants, even if their strategy names coincide.
 * Game g assigns slot (position + g) % n to position, starting with position 0.
 * Use the same seed and disjoint offset intervals to shard the identical experiment.
 */
type Lineup = string[] | ((absoluteGameIndex: number) => string[]);
function validate(lineup: string[], n: number) {
  if (n < 2 || n > 4 || lineup.length !== n || lineup.some(r => r !== 'normal' && r !== 'easy' && !routes.includes(r as Route))) {
    throw Error('Expected two to four valid Valley routes');
  }
}
export function simulate(input: Lineup, seed: number, games: number, offset = 0): SimSums {
  if (![seed, offset, games].every(Number.isSafeInteger) || offset < 0 || games < 0 || offset + games > 2 ** 32) {
    throw Error('Invalid game seed, count, or offset');
  }
  const firstLineup = typeof input === 'function' ? input(offset) : input;
  const n = firstLineup.length;
  validate(firstLineup, n);
  const sums = makeSums(firstLineup);
  const seats = makeSeats(n);
  const config = valleyEngine.getDefaultConfig();
  let lastErrorReported = false;
  for (let index = offset; index < offset + games; index++) {
    const lineup = index !== offset && typeof input === 'function' ? input(index) : firstLineup;
    if (typeof input === 'function') validate(lineup, n);
    sums.games++;
    for (let pos = 0; pos < n; pos++) {
      sums.seats[pos].entries++;
      const route = lineup[pos];
      (sums.outcomesByRoute[route] ??= seatSums()).entries++;
    }
    try {
      const failure = play(index, seed, lineup, seats, config, sums);
      if (!failure) continue;
      sums.errors[failure]++;
      if (process.env.VALLEY_TRACE_ERRORS && !lastErrorReported) {
        console.error({seed, index, lineup, failure});
        lastErrorReported = true;
      }
    } catch (error) {
      sums.errors.engine++;
      if (process.env.VALLEY_TRACE_ERRORS && !lastErrorReported) {
        console.error({seed, index, lineup, error});
        lastErrorReported = true;
      }
    }
  }
  return sums;
}

function play(index: number, seed: number, lineup: string[], seats: ReturnType<typeof makeSeats>,
  config: ReturnType<typeof valleyEngine.getDefaultConfig>, out: SimSums): Failure | undefined {
  const n = lineup.length;
  const key = mix32(seed ^ mix32(index));
  const diceRng = rngStream(mix32(key ^ 0x835d1b17));
  const botRng = rngStream(mix32(key ^ 0x90fda72f));
  let state = valleyEngine.createInitialState(seats, config, rngStream(mix32(key ^ 0xec021ca3)));
  const order = Array.from({length: n}, (_, pos) => (pos + index) % n);
  const ps = Array.from({length: n}, gameSeat);
  const first = state.startTurnIdx;
  const initialMask = maskOf(state.market);
  let marketMask = initialMask;
  let everMask = initialMask;
  let marketChanges = 0, marketAdditions = 0;
  const marketWindows = new Uint16Array(kinds.length);
  const purchases: Purchase[] = [];
  const localDice = diceCounts(), luck = luckCounts(), flows = flowCounts();
  const byBuilding = emptyBuildings();
  const byLandmark: Partial<Record<LandmarkId, number>> = {};
  let round = 1, turns = 0, extraTurns = 0, trigger = -1;
  let fameTrigger = false, bothOnTrigger = false;

  // Each audit counter is local until a valid winner exists. This keeps partial games
  // visible in the failure denominator without mixing partial cash or turns into means.
  for (let steps = 0; state.phase !== 'finished'; steps++) {
    if (steps >= maxActions) return 'stalled';
    const seat = state.currentTurnIdx;
    const pos = (seat - first + n) % n;
    const p = ps[pos];
    const route = lineup[order[pos]];
    const legal = valleyEngine.getLegalActions(state, seat);
    if (!legal.length) return 'noLegal';
    const action = route === 'normal' || route === 'easy'
      ? valleyEngine.chooseBotAction(state, seat, botRng, route)
      : chooseRoute(route as Route, valleyEngine.projectStateForViewer(state, seat), legal, botRng);
    if (!action || !legal.some(a => sameAction(action, a))) return 'illegal';

    // Save scalars before mutation. Only a roll-side action can publish a new settlement.
    const building = state.phase === 'build';
    const beforeLuck = state.players[seat].luck;
    const wasFinal = state.finalRound;
    if (action.type === 'roll') {
      if (action.dice === 1) { localDice.one++; p.one++; }
      else { localDice.two++; p.two++; }
    }
    if (action.type === 'reroll') {
      if (state.dice!.length === 1) localDice.rerollOne++;
      else localDice.rerollTwo++;
    }
    if (building) {
      for (const stall of state.market) marketWindows[kindIndex[stall.kind]]++;
      if (action.type === 'buy') {
        p.buys[action.kind]++;
        if (!p.turns) p.firstTurnBuy = action.kind;
        if (!p.firstBuy) p.firstBuy = action.kind;
      } else if (action.type === 'landmark') {
        purchases.push({id: action.id, pos, round});
        if (!p.firstLandmarkRound) p.firstLandmarkRound = round;
        p.landmarkCost += LANDMARK_BY_ID[action.id].cost;
      } else if (action.type === 'windmill') {
        p.windmillBuilds++;
      }
      p.turns++;
      turns++;
    }
    state = valleyEngine.applyAction(state, seat, action, diceRng).state;

    if (!building && state.phase === 'build') {
      const spent = Number(action.type === 'nudge');
      const gained = state.players[seat].luck - beforeLuck + spent;
      luck.spent += spent;
      luck.gained += gained;
      let income = false;
      for (const f of state.lastRoll!.flows) {
        if (f.to === seat && f.source !== 'granary' && f.amount > 0) income = true;
        const def = BUILDING_BY_KIND[f.source as BuildingKind];
        if (def) {
          flows[def.category] += f.amount;
          byBuilding[def.kind] += f.amount;
        } else if (f.source !== 'luck') {
          flows.landmark += f.amount;
          const id = f.source as LandmarkId;
          byLandmark[id] = (byLandmark[id] ?? 0) + f.amount;
        }
      }
      if (!income) {
        luck.empty++;
        if (!gained) luck.capped++;
      }
    }
    if (!building) continue;
    if (action.type === 'buy') {
      const after = maskOf(state.market);
      if (after !== marketMask) {
        marketChanges++;
        marketAdditions += popCount(after & ~marketMask);
        everMask |= after;
        marketMask = after;
      }
    }
    if (!wasFinal && state.finalRound) {
      trigger = pos;
      fameTrigger = state.players[seat].fame >= state.config.targetFame;
      bothOnTrigger = fameTrigger && !state.landmarkRow.length;
    }
    if (state.phase === 'finished') continue;
    if (state.players[state.currentTurnIdx].landmarks.includes('post')) {
      flows.landmark++; // startTurn pays one independently of lastRoll.flows.
      byLandmark.post = (byLandmark.post ?? 0) + 1;
    }
    if (state.currentTurnIdx === seat) extraTurns++;
    else if (state.currentTurnIdx === first) round++;
  }
  if (state.winnerSeatIndex === null || trigger < 0) return 'engine';
  const win = (state.winnerSeatIndex - first + n) % n;
  const winner = state.players[state.winnerSeatIndex];
  const millOwners = state.players.filter(player => player.windmill).length;
  out.completed++;
  out.rounds += round;
  out.roundsSquared += round * round;
  out.turns += turns;
  out.extraTurns += extraTurns;
  out.winnerWithTwo += Number(winner.landmarks.length === 2);
  out.winnerFame += winner.fame;
  out.winnerCoins += winner.coins;
  out.winnerLandmarks += winner.landmarks.length;
  out.winnerLandmarkCost += ps[win].landmarkCost;
  out.winnerWindmill += Number(winner.windmill);
  out.windmillGames += Number(millOwners > 0);
  out.windmillPlayers += millOwners;
  out.anyDoubleGames += Number(localDice.two > 0);
  out.bothDiceGames += Number(localDice.one > 0 && localDice.two > 0);
  out.allDoubleGames += Number(localDice.one === 0 && localDice.two > 0);
  out.fameTieGames += Number(state.players.some(player => player !== winner && player.fame === winner.fame));
  out.end[fameTrigger ? 'fame' : 'exhausted']++;
  out.end.bothOnTrigger += Number(bothOnTrigger);
  out.end.exhaustedAtFinish += Number(!state.landmarkRow.length);
  out.lineupWins[order[win]]++;
  for (const key of Object.keys(localDice) as (keyof typeof localDice)[]) out.dice[key] += localDice[key];
  luck.end = state.players.reduce((sum, player) => sum + player.luck, 0);
  for (const key of Object.keys(luck) as (keyof typeof luck)[]) out.luck[key] += luck[key];
  for (const key of Object.keys(flows) as (keyof typeof flows)[]) out.flows[key] += flows[key];

  const initialKinds = popCount(initialMask), distinctKinds = popCount(everMask);
  out.market.initialKinds += initialKinds;
  out.market.initialEightGames += Number(initialKinds === 8);
  out.market.distinctKinds += distinctKinds;
  out.market.newKinds += distinctKinds - initialKinds;
  out.market.noNewKindsGames += Number(distinctKinds === initialKinds);
  out.market.neverChangedGames += Number(!marketChanges);
  out.market.additions += marketAdditions;
  out.market.changes += marketChanges;
  out.market.buildWindows += turns;
  out.market.finalKinds += state.market.length;
  for (const stall of state.market) out.buildings[stall.kind].finalStock += stall.count;
  for (let i = 0; i < kinds.length; i++) {
    const k = kinds[i];
    const buys = ps.reduce((sum, p) => sum + p.buys[k], 0);
    const b = out.buildings[k];
    b.copies += buys;
    b.gamesBought += Number(buys > 0);
    b.winnerHeld += Number(winner.buildings[k] > 0);
    b.winnerBought += Number(ps[win].buys[k] > 0);
    b.winnerCopies += winner.buildings[k];
    b.initial += Number((initialMask & bitOf[k]) !== 0);
    b.ever += Number((everMask & bitOf[k]) !== 0);
    b.final += Number((marketMask & bitOf[k]) !== 0);
    b.buildOpportunities += marketWindows[i];
    b.coins += byBuilding[k];
  }
  const landmarkSeen = new Set<LandmarkId>();
  for (let i = 0; i < purchases.length; i++) {
    const {id, pos, round: builtRound} = purchases[i];
    const l = out.landmarks[id];
    if (!landmarkSeen.has(id)) { l.gamesBuilt++; landmarkSeen.add(id); }
    l.built++;
    l.rounds += builtRound;
    l.bySeat[pos]++;
    if (win === pos) { l.ownerWins++; l.ownerWinsBySeat[pos]++; }
    if (!i) { l.first++; l.firstWins += Number(win === pos); }
  }
  for (const id of Object.keys(byLandmark) as LandmarkId[]) out.landmarks[id].coins += byLandmark[id]!;
  for (let pos = 0; pos < n; pos++) {
    const actor = state.players[(pos + first) % n];
    const p = ps[pos];
    out.windmillBuilds += p.windmillBuilds;
    const highPurchases = highKinds.reduce((sum, k) => sum + p.buys[k], 0);
    for (const dest of [out.seats[pos], out.outcomesByRoute[lineup[order[pos]]]]) {
      dest.completedEntries++;
      dest.wins += Number(win === pos);
      dest.fame += actor.fame;
      dest.coins += actor.coins;
      dest.landmarks += actor.landmarks.length;
      dest.landmarkCost += p.landmarkCost;
      dest.windmillPlayers += Number(actor.windmill);
      dest.windmillBuilds += p.windmillBuilds;
      dest.one += p.one;
      dest.two += p.two;
      dest.highPurchases += highPurchases;
      if (p.firstTurnBuy) dest.firstTurnBuys[p.firstTurnBuy]++;
      if (p.firstBuy) dest.firstBuys[p.firstBuy]++;
      if (p.firstLandmarkRound) { dest.ownFirstLandmarkBuilt++; dest.ownFirstLandmarkRounds += p.firstLandmarkRound; }
      if (purchases[0]?.pos === pos) { dest.firstLandmarks++; dest.firstLandmarkWins += Number(win === pos); }
      if (trigger === pos) { dest.triggers++; dest.triggerWins += Number(win === pos); }
    }
  }
}
