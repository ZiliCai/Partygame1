import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { arch, platform } from 'node:os';
import { fileURLToPath } from 'node:url';
import { valleyEngine as engine } from './model/engine.js';
import { chooseRoute, routes, type Route } from './model/routeBot.js';
import { BUILDING_KINDS, marketRowOf } from './model/data.js';
import type { ValleyAction } from './model/types.js';
import { tacticalDice } from './tactical-dice.js';
import { chooseEconomy, chooseHard } from './hard-bot.js';
import { chooseExpert, expertStyles, type ExpertStyle } from './expert.js';
import { variant } from './variants.js';

const [stage, size, group, countText] = process.argv.slice(2);
const n = Number(size), games = Number(countText);
const stages: Record<string, number> = { screen: 0x73156, refine: 0x41d257, confirm: 0x35c2fa1, tune: 0x9cab51d, verify: 0x1543f871 };
if (!Object.hasOwn(stages, stage) || ![2, 3, 4].includes(n) || !Number.isSafeInteger(games) || games <= 0 ||
  !['normal', 'league', ...expertStyles, 'normalPlus', ...routes, 'recommended', 'tactical', 'tactBank', 'tactBroker', 'tactPivot'].includes(group)) throw Error('Expected stage, players, normal|league|route, games');
const isChallenge = group !== 'normal' && group !== 'league';
const seed = stages[stage] + n * 99991 + (group === 'league' ? 22017 : isChallenge ? 51023 : 0);
function mix(x: number) {
  x = Math.imul(x ^ (x >>> 16), 0x21f0aaad);
  x = Math.imul(x ^ (x >>> 15), 0x735a2d97);
  return (x ^ (x >>> 15)) >>> 0;
}
function stream(x: number) { return () => mix(x = (x + 0x9e3779b9) >>> 0) / 2 ** 32; }
function shuffle<T>(items: T[], rng: () => number) {
  for (let j = items.length - 1; j > 0; j--) {
    const k = Math.floor(rng() * (j + 1));
    [items[k], items[j]] = [items[j], items[k]];
  }
  return items;
}
type Policy = Route | 'normal' | 'normalPlus' | ExpertStyle | 'recommended' | 'tactical' | 'tactBank' | 'tactBroker' | 'tactPivot';
function lineup(g: number): Policy[] {
  if (group === 'normal') return Array(n).fill('normal');
  if (isChallenge) return Array.from({ length: n }, (_, p) => p === g % n ? group as Policy : 'normal');
  // Every block assigns every route once to each action position. Each table has distinct routes.
  const rng = stream(mix(seed ^ Math.floor(g / routes.length) ^ 0x3f76e95a));
  const order = shuffle([...routes], rng);
  const offsets = shuffle(routes.map((_, i) => i), rng);
  return offsets.slice(0, n).map(i => order[(i + g) % order.length]);
}
function same(a: ValleyAction, b: ValleyAction) {
  if (a.type !== b.type) return false;
  switch (a.type) {
    case 'roll': return b.type === 'roll' && a.dice === b.dice;
    case 'landmark': return b.type === 'landmark' && a.id === b.id;
    case 'buy': return b.type === 'buy' && a.kind === b.kind;
    case 'nudge': return b.type === 'nudge' && a.die === b.die && a.delta === b.delta;
    default: return true;
  }
}
const seats = Array.from({ length: n }, (_, i) => ({ seatIndex: i, userId: String(i), nickname: String(i), avatarId: 'fox', isBot: true, isHost: i === 0, ready: true, connected: true }));
const out = {
  stage, variant, n, group, seed, games, completed: 0, rounds: 0, roundsSquared: 0, winsByPosition: Array<number>(n).fill(0),
  windmillOwners: 0, windmillGames: 0, rolls: 0, twoDice: 0, copies: 0, highCopies: 0, exhaustedOnly: 0,
  lateBuildWindows: 0, lateWithLow: 0, lateLowKinds: 0,
  routes: Object.fromEntries(['normal', 'normalPlus', 'recommended', 'tactical', 'tactBank', 'tactBroker', 'tactPivot', ...expertStyles, ...routes].map(k => [k, { entries: 0, wins: 0, rolls: 0, twoDice: 0 }])),
  buildings: Object.fromEntries(BUILDING_KINDS.map(k => [k, { gamesBought: 0, copies: 0 }])),
  timing: undefined as undefined | Record<string, unknown>,
};
const times: Record<string, number[]> = { roll: [], adjust: [], build: [] };
const config = engine.getDefaultConfig();
for (let g = 0; g < games; g++) {
  const key = mix(seed ^ mix(g));
  const dice = stream(mix(key ^ 0x835d1b17)), bot = stream(mix(key ^ 0x90fda72f));
  let state = engine.createInitialState(seats, config, stream(mix(key ^ 0xec021ca3)));
  const first = state.startTurnIdx, players = lineup(g);
  const purchased = new Set<string>();
  let round = 1;
  for (let steps = 0; state.phase !== 'finished'; steps++) {
    if (steps >= 5000) throw Error('Game exceeded 5000 actions ' + g);
    const idx = state.currentTurnIdx, pos = (idx - first + n) % n, policy = players[pos], phase = state.phase;
    const time = isChallenge && policy !== 'normal' && (stage === 'confirm' || stage === 'verify');
    const start = time ? performance.now() : 0;
    const view = engine.projectStateForViewer(state, idx);
    const legal = engine.getLegalActions(view, idx);
    let action: ValleyAction | null;
    if (policy === 'normal' || (policy === 'normalPlus' && phase === 'build')) action = engine.chooseBotAction(view, idx, bot, 'normal');
    else if (policy.startsWith('tact')) {
      const style = policy === 'tactBank' ? 'banker' : policy === 'tactBroker' ? 'broker' : policy === 'tactPivot' ? 'pivot4' : 'expert';
      action = phase === 'build' ? chooseExpert(view, legal, bot, style) : tacticalDice(view, legal);
    }
    else if (policy === 'normalPlus') action = chooseRoute('hybrid', view, legal, bot);
    else if (policy === 'expert') action = chooseEconomy(view, legal, bot);
    else if (policy === 'recommended') action = chooseHard(view, legal, bot);
    else if (expertStyles.includes(policy as ExpertStyle)) action = chooseExpert(view, legal, bot, policy as ExpertStyle);
    else action = chooseRoute(policy as Route, view, legal, bot);
    if (time) times[phase].push(performance.now() - start);
    if (!action || !legal.some(a => same(a, action))) throw Error('Illegal action in game ' + g);
    if (action.type === 'roll') {
      out.rolls++; out.twoDice += Number(action.dice === 2);
      out.routes[policy].rolls++; out.routes[policy].twoDice += Number(action.dice === 2);
    }
    if (round >= 10 && phase === 'build') {
      const low = state.market.filter(s => s.row === 'low').length;
      out.lateBuildWindows++; out.lateWithLow += Number(low > 0); out.lateLowKinds += low;
    }
    if (action.type === 'buy') {
      purchased.add(action.kind); out.copies++; out.buildings[action.kind].copies++;
      out.highCopies += Number(marketRowOf(action.kind) === 'high');
    }
    const wasFinal = state.finalRound;
    state = engine.applyAction(state, idx, action, dice).state;
    if (!wasFinal && state.finalRound && state.players[idx].fame < state.config.targetFame) out.exhaustedOnly++;
    if (phase === 'build' && state.phase !== 'finished' && state.currentTurnIdx === first && idx !== first) round++;
  }
  const win = (state.winnerSeatIndex! - first + n) % n;
  const owners = state.players.filter(p => p.windmill).length;
  out.completed++; out.rounds += round; out.roundsSquared += round * round; out.winsByPosition[win]++;
  out.windmillOwners += owners; out.windmillGames += Number(owners > 0);
  for (const k of purchased) out.buildings[k].gamesBought++;
  for (const policy of players) out.routes[policy].entries++;
  out.routes[players[win]].wins++;
}
if (times.roll.length) {
  const stats = (a: number[]) => {
    a.sort((x, y) => x - y);
    return { decisions: a.length, p95ms: a[Math.ceil(a.length * .95) - 1], maxMs: a.at(-1) };
  };
  out.timing = {
    node: process.version, arch: arch(), platform: platform(), all: stats(Object.values(times).flat()),
    phases: Object.fromEntries(Object.entries(times).map(([k, a]) => [k, stats(a)]))
  };
}
const dir = fileURLToPath(new URL('./results/', import.meta.url));
mkdirSync(dir, { recursive: true });
const path = dir + [stage, variant, n, group].join('-') + '.json';
writeFileSync(path + '.' + process.pid, JSON.stringify(out) + '\n');
renameSync(path + '.' + process.pid, path);
console.log(stage, variant, n, group, games);
