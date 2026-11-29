import { performance } from 'node:perf_hooks';
import { gemsEngine } from '../../packages/shared/src/games/gems/engine.ts';
import type { BotLevel, RoomSeat } from '../../packages/shared/src/types/common.ts';

const games = Number(process.argv[2] ?? 1000);
const baseSeed = Number(process.argv[3] ?? 20261126);
if (!Number.isSafeInteger(games) || games < 1 || !Number.isSafeInteger(baseSeed)) {
  throw new Error('用法：node --import tsx reviews/bot-ai/simulate.ts [每组局数] [起始种子]');
}
const groups: BotLevel[][] = [
  ['hard', 'normal'], ['normal', 'easy'], ['hard', 'normal', 'normal', 'normal'],
  Array(4).fill('hard'), Array(4).fill('easy'), Array(4).fill('normal'),
];
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6D2B79F5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const timings: number[] = [];
const results = groups.map((levels) => {
  const n = levels.length;
  const wins = { easy: 0, normal: 0, hard: 0 };
  const failures: { seed: number; turn: number; reason: string }[] = [];
  let finished = 0, rounds = 0, passes = 0;
  for (let i = 0; i < games; i++) {
    const seed = (baseSeed + Math.imul(i, 0x9e3779b9)) >>> 0;
    const board = seeded(seed);
    const seats: RoomSeat[] = levels.map((_, seatIndex) => ({
      seatIndex, userId: String(seatIndex), nickname: String(seatIndex), avatarId: 'fox',
      isBot: true, isHost: seatIndex === 0, ready: true, connected: true,
      botLevel: levels[(i + seatIndex) % n],
    }));
    const decisions = seats.map((_, j) => seeded(seed ^ Math.imul(j + 1, 0x85ebca6b)));
    let state = gemsEngine.createInitialState(seats, { targetScore: 15 }, board);
    try {
      while (state.phase !== 'finished') {
        if (state.turnCount > 450 * n) throw new Error('round-cap');
        const seat = gemsEngine.getCurrentTurnSeat(state)!;
        const legal = gemsEngine.getLegalActions(state, seat);
        if (!legal.length) throw new Error('no-legal-action');
        const level = seats[seat].botLevel!;
        const start = level === 'hard' ? performance.now() : 0;
        const action = gemsEngine.chooseBotAction(state, seat, decisions[seat], level);
        if (level === 'hard') timings.push(performance.now() - start);
        if (!action || !legal.some((a) => JSON.stringify(a) === JSON.stringify(action))) throw new Error('invalid-action');
        if (action.type === 'pass') passes++;
        state = gemsEngine.applyAction(state, seat, action, board).state;
      }
      const winner = gemsEngine.extractMatchResult(state).winnerSeatIndex;
      wins[seats[winner].botLevel!]++;
      rounds += (state.turnCount - 1) / n;
      finished++;
    } catch (e) {
      failures.push({ seed, turn: state.turnCount, reason: String(e) });
    }
  }
  return { levels, games, finished, wins, meanRounds: finished ? rounds / finished : null, passes, failures };
});
timings.sort((a, b) => a - b);
const hardP95Ms = timings[Math.ceil(0.95 * timings.length) - 1];
const winRate = (group: number, level: BotLevel) => results[group].wins[level] / games;
const passed = results.every((r) => r.finished === games) && winRate(0, 'hard') >= 0.65
  && winRate(1, 'normal') >= 0.65 && winRate(2, 'hard') >= 0.4
  && results[4].meanRounds! <= 1.5 * results[5].meanRounds! && hardP95Ms < 50;
console.log(JSON.stringify({ baseSeed, targetScore: 15, results, hardDecisions: timings.length, hardP95Ms, passed }, null, 2));
if (!passed) process.exitCode = 1;
