// Build shared first. Run with node --import tsx reviews/luckybox-playtest/playtest.ts [scenario] [games] [seed].
import { luckyboxEngine as engine } from '../../packages/shared/dist/games/luckybox/engine.js';
import { LB_START_BOLTS } from '../../packages/shared/dist/games/luckybox/data.js';
import type { BotLevel, RoomSeat } from '../../packages/shared/src/types/common.js';

const levels: BotLevel[] = ['easy', 'normal', 'hard'];
const scenarios = ['solo-easy', 'solo-normal', 'solo-hard', '2', '3', '4', '6', '8', '12', 'duel'];
const [scenario = 'all', count = '300', seedText = '20261127'] = process.argv.slice(2);
const games = Number(count);
const seed = Number(seedText);
if ((!scenarios.includes(scenario) && scenario !== 'all') || !Number.isSafeInteger(games) || games < 1 || !Number.isSafeInteger(seed)) {
  throw new Error('Expected all or one of ' + scenarios.join(', ') + ', a positive game count and an integer seed');
}

function random(initial: number) {
  let state = initial >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lineup(name: string, g: number): BotLevel[] {
  if (name.startsWith('solo-')) return [name.slice(5) as BotLevel];
  if (name === 'duel') {
    // Cycle all six choices of two hard seats.
    const pairs = [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2]];
    return [0, 1, 2, 3].map(i => pairs[g % 6].includes(i) ? 'hard' : 'normal');
  }
  return Array.from({ length: Number(name) }, (_, i) => levels[(g + i) % 3]);
}

function stats() {
  return { scores: [] as number[], filled: 0, stars: 0, starPoints: 0, moons: 0, moonPoints: 0,
    boltsGained: 0, boltsUsed: 0, marks: 0, extra: 0, maxExtra: 0, wins: 0 };
}
type Stats = ReturnType<typeof stats>;
const round = (n: number) => +n.toFixed(3);

function summarize(s: Stats) {
  const sorted = s.scores.sort((a, b) => a - b);
  const n = sorted.length;
  if (!n) return null;
  const mean = (v: number) => round(v / n);
  const q = (p: number) => sorted[Math.ceil(p * n) - 1];
  return { seats: n, avg: mean(sorted.reduce((a, b) => a + b, 0)), min: sorted[0], p10: q(.1),
    median: q(.5), p90: q(.9), max: sorted[n - 1],
    bins: [45, 60, 65, 70, Infinity].map((hi, i) => sorted.filter(x => x < hi && x >= [-Infinity, 45, 60, 65, 70][i]).length),
    filled: mean(s.filled), stars: mean(s.stars), starPoints: mean(s.starPoints), moons: mean(s.moons), moonPoints: mean(s.moonPoints),
    boltsGained: mean(s.boltsGained), boltsUsed: mean(s.boltsUsed), extraPerMark: round(s.extra / s.marks), maxExtra: s.maxExtra,
    winShare: round(s.wins / n) };
}

function run(name: string) {
  const total = stats();
  const byLevel = { easy: stats(), normal: stats(), hard: stats() };
  let decisions = 0, ties = 0;
  const blocks: { hard: number; normal: number; shared: number }[] = [];
  for (let g = 0; g < games; g++) {
    const table = lineup(name, g);
    const seats: RoomSeat[] = table.map((_, i) => ({ seatIndex: i, userId: 'u' + i, nickname: 'P' + i,
      avatarId: 'a01', isBot: true, isHost: i === 0, ready: true, connected: true }));
    const gameSeed = seed + Math.imul(g + 1, 0x9e3779b1);
    const deal = random(gameSeed);
    const schedule = random(gameSeed ^ 0x23456789);
    const choices = seats.map((_, i) => random(gameSeed ^ Math.imul(i + 1, 0x85ebca6b)));
    let s = engine.createInitialState(seats, {}, deal);
    const chains = seats.map(() => ({ main: 0, extra: 0, current: 0, max: 0 }));
    let steps = 0;
    while (s.phase !== 'finished') {
      const active = engine.getActiveSeats!(s);
      if (!active.length || ++steps > 5000) throw new Error('Stalled game ' + name + '/' + g);
      const i = active[Math.floor(schedule() * active.length)];
      const a = engine.chooseBotAction(s, i, choices[i], table[i]);
      if (!a) throw new Error('Missing action ' + name + '/' + g);
      const before = s.players[i].stats.crosses;
      s = engine.applyAction(s, i, a, deal).state;
      if (a.type === 'mark' || a.type === 'bonus') {
        const chain = chains[i];
        const main = Number(a.type === 'mark');
        if (main) chain.current = 0;
        const extra = s.players[i].stats.crosses - before - main;
        chain.main += main;
        chain.extra += extra;
        chain.current += extra;
        chain.max = Math.max(chain.max, chain.current);
      }
    }
    decisions += steps;
    const winners = s.winnerSeatIndices;
    if (!winners.length) throw new Error('Missing winner');
    if (winners.length > 1) ties++;
    if (name === 'duel') {
      const b = Math.floor(g / 100);
      blocks[b] ??= { hard: 0, normal: 0, shared: 0 };
      const winningLevels = new Set(winners.map(i => table[i]));
      if (winningLevels.size > 1) blocks[b].shared++;
      else if (winningLevels.has('hard')) blocks[b].hard++;
      else blocks[b].normal++;
    }
    for (const p of s.players) {
      const i = p.seatIndex;
      for (const bucket of [total, byLevel[table[i]]]) {
        bucket.scores.push(p.final!.total);
        bucket.filled += p.stats.filled;
        bucket.stars += p.stars.reduce((a, b) => a + Math.min(3, b), 0);
        bucket.starPoints += p.final!.stars;
        bucket.moons += p.moons;
        bucket.moonPoints += p.final!.moons;
        bucket.boltsGained += p.bolts + p.stats.boltsUsed - LB_START_BOLTS;
        bucket.boltsUsed += p.stats.boltsUsed;
        bucket.marks += chains[i].main;
        bucket.extra += chains[i].extra;
        bucket.maxExtra = Math.max(bucket.maxExtra, chains[i].max);
        if (winners.includes(i)) bucket.wins += 1 / winners.length;
      }
    }
  }
  return { name, games, seed, ties, decisions: round(decisions / games), total: summarize(total),
    byLevel: Object.fromEntries(levels.map(l => [l, summarize(byLevel[l])])), blocks };
}
for (const name of scenario === 'all' ? scenarios : [scenario]) console.log(JSON.stringify(run(name)));
