// node --import tsx reviews/railway/selfplay.ts [games per scenario] [seed] [scenario]
import { applyRailway, createRailway, railwayEngine } from '../../packages/shared/src/games/railway/engine.js';
import { RAIL_TURN_LIMIT } from '../../packages/shared/src/games/railway/rules.js';
import type { BotLevel, RoomSeat } from '../../packages/shared/src/types/common.js';

const count = Number(process.argv[2] ?? 500);
const seed = Number(process.argv[3] ?? 73633);
const levels: BotLevel[] = ['easy', 'normal', 'hard'];
const scenarios: Record<string, BotLevel[]> = {
  'easy-normal': ['easy', 'normal'],
  'normal-hard': ['normal', 'hard'],
  'easy-hard': ['easy', 'hard'],
  'mixed-3': levels,
  'mixed-4': [...levels, 'easy'],
  'mixed-5': [...levels, 'easy', 'normal'],
};
const selected = process.argv[4];
if (!Number.isSafeInteger(count) || count <= 0 || !Number.isSafeInteger(seed) ||
    (selected && !Object.hasOwn(scenarios, selected)))
  throw Error('Expected a positive game count, an integer seed and an optional scenario name');

function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function statistics() {
  return {
    seats: 0, wins: 0, points: 0, negative: 0, tickets: 0, done: 0, turns: 0,
    decisions: 0, totalMs: 0, maxMs: 0, scores: {} as Record<number, number>,
  };
}

for (const [index, [scenario, base]] of Object.entries(scenarios).entries()) {
  if (selected && selected !== scenario) continue;
  const stats = { easy: statistics(), normal: statistics(), hard: statistics() };
  let turns = 0, longest = 0;
  const endings = { trains: 0, blocked: 0, limit: 0 };
  for (let game = 0; game < count; game++) {
    const gameSeed = seed + game * 7919 + index * 509;
    const rng = random(gameSeed);
    const bots = base.map((_, i) => random(gameSeed ^ Math.imul(i + 1, 0x9e3779b9)));
    const table = base.length === 2 ? [...base] : base.map((level) => levels[(levels.indexOf(level) + game) % levels.length]);
    if ((base.length === 2 ? game : Math.floor(game / 3)) % 2) table.reverse();
    const seats: RoomSeat[] = table.map((botLevel, seatIndex) => ({
      seatIndex, botLevel, userId: String(seatIndex), nickname: botLevel, avatarId: 'a01',
      isBot: true, isHost: false, ready: true, connected: true,
    }));
    let s = createRailway(seats, rng);
    let steps = 0;
    while (s.phase !== 'finished') {
      // One opening choice per seat, then at most two decisions per completed turn.
      if (++steps > seats.length + 2 * RAIL_TURN_LIMIT) throw Error('Stalled game: ' + [scenario, gameSeed]);
      const seat = s.active, level = table[seat], st = stats[level];
      const start = performance.now();
      const a = railwayEngine.chooseBotAction(s, seat, bots[seat], level);
      const elapsed = performance.now() - start;
      st.decisions++;
      st.totalMs += elapsed;
      st.maxMs = Math.max(st.maxMs, elapsed);
      if (!a) throw Error('Active bot has no decision: ' + [scenario, gameSeed, seat]);
      const next = applyRailway(s, seat, a, rng);
      st.turns += next.turns - s.turns;
      s = next;
    }
    turns += s.turns;
    longest = Math.max(longest, s.turns);
    endings[s.endReason!]++;
    const result = railwayEngine.extractMatchResult(s);
    const winners = result.participants.filter((p) => p.rank === 1).length;
    for (const p of result.participants) {
      const st = stats[table[p.seatIndex]];
      st.seats++;
      st.wins += p.rank === 1 ? 1 / winners : 0;
      st.points += p.score;
      st.negative += Number(p.score < 0);
      st.scores[p.score] = (st.scores[p.score] ?? 0) + 1;
      st.tickets += s.players[p.seatIndex].tickets.length;
      st.done += p.stats.completed;
    }
  }
  console.log(JSON.stringify({ scenario, count, seed, meanTurns: turns / count, longest, endings, stats }));
  if (endings.trains !== count) process.exitCode = 1;
}
