import assert from 'node:assert/strict';
import { avBot } from '../../packages/shared/src/games/avalon/bot.js';
import { getDefaultAvConfig } from '../../packages/shared/src/games/avalon/data.js';
import { applyAv, avActiveSeats, createAvState, projectAv } from '../../packages/shared/src/games/avalon/engine.js';
import type { AvView } from '../../packages/shared/src/games/avalon/types.js';
import type { RoomSeat } from '../../packages/shared/src/types/common.js';

type Memory = 'full' | 'round' | 'two' | 'none' | 'eraseVotes';
type Level = 'normal' | 'hard';
type Side = 'good' | 'evil' | 'both';
interface Condition { memory: Memory; side: Side }

function limitedView(view: AvView, { memory, side }: Condition): AvView {
  if (memory === 'full' || (side !== 'both' && side !== view.myVision?.faction)) return view;
  const rows = view.proposals;
  let proposals: AvView['proposals'];
  switch (memory) {
    case 'round': proposals = rows.filter(row => row.mission === view.missionIndex); break;
    case 'two': proposals = rows.slice(-2); break;
    case 'none': proposals = []; break;
    case 'eraseVotes': proposals = rows.map(row => ({ ...row, votes: {} })); break;
  }
  // The event buffer is a suffix of game history. Match reveals backwards by
  // ordinal, even if identical teams were nominated more than once.
  let revealIndex = rows.length;
  const firstKept = rows.length - proposals.length;
  const events: AvView['events'] = [];
  for (let i = view.events.length - 1; i >= 0; i--) {
    const event = view.events[i];
    if (event.kind === 'voteReveal') {
      revealIndex--;
      if (memory === 'eraseVotes' || revealIndex < firstKept) continue;
    }
    if (event.kind === 'propose' && memory !== 'eraseVotes') {
      const current = (view.phase === 'discuss' || view.phase === 'vote') &&
        event.mission === view.missionIndex && event.attempt === view.rejectTrack + 1;
      if (!current && !proposals.some(p => p.mission === event.mission && p.attempt === event.attempt)) continue;
    }
    events.push(event);
  }
  // Text logs redundantly describe nominations and vote totals. All retained
  // rows still contain that information, except votes in the eraseVotes arm.
  const log = view.log.filter(line => !/^投票(通过|否决)|^第 \d+ 轮（第 \d+ 次组队）/.test(line));
  return { ...view, proposals, events: events.reverse(), log };
}

function randomStream(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mix(seed: number, key: number) {
  let t = Math.imul(seed ^ key, 0x85ebca6b);
  t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35);
  return (t ^ (t >>> 16)) >>> 0;
}

const conditions: Condition[] = [{ memory: 'full', side: 'both' }];
for (const memory of ['round', 'two', 'none'] as const) {
  for (const side of ['good', 'evil', 'both'] as const) conditions.push({ memory, side });
}
conditions.push({ memory: 'eraseVotes', side: 'both' });

function initialDeal(n: number, game: number, seed: number) {
  const seats: RoomSeat[] = Array.from({ length: n }, (_, seatIndex) => ({
    seatIndex, userId: 'u' + seatIndex, nickname: '座位' + seatIndex, avatarId: 'a01',
    isBot: true, isHost: seatIndex === 0, ready: true, connected: true,
  }));
  const state = createAvState(seats, getDefaultAvConfig(), randomStream(seed));
  // Randomize relative role order afresh, stratify Merlin's absolute seat.
  // The engine has already drawn the independent first leader.
  const merlin = state.players.findIndex(p => p.role === 'merlin');
  const targetSeat = game % n;
  const shift = (merlin - targetSeat + n) % n;
  const dealt = state.players.map(({ role, faction }) => ({ role, faction }));
  state.players.forEach((p, i) => Object.assign(p, dealt[(i + shift) % n]));
  assert.equal(state.players[targetSeat].role, 'merlin');
  return state;
}

const phaseId = { propose: 0, discuss: 1, vote: 2, quest: 3, lady: 4, assassinate: 5 };
function play(start: ReturnType<typeof createAvState>, level: Level, condition: Condition, seed: number) {
  let state = start;
  let steps = 0;
  while (state.phase !== 'finished') {
    assert.ok(++steps < 1200, 'game did not terminate');
    const seat = avActiveSeats(state)[0];
    const view = limitedView(projectAv(state, seat), condition);
    // Reuse the same noise for a corresponding decision across treatments,
    // even if an earlier treatment changed the path or the number of RNG draws.
    const attemptKey = view.missionIndex * 6 + view.rejectTrack;
    const key = (attemptKey * 6 + phaseId[state.phase]) * 10 + seat;
    const rng = randomStream(mix(seed, key));
    const action = avBot(view, level, rng);
    assert.ok(action, 'active bot did not act');
    state = applyAv(state, seat, action, rng);
  }
  assert.ok(state.winReason);
  return state.winReason;
}

function run(n: number, level: Level, games: number) {
  const totals = conditions.map(() => ({ wins: 0, hits: 0, gained: 0, lost: 0 }));
  for (let game = 0; game < games; game++) {
    const seed = mix(20261127 + n, game);
    const start = initialDeal(n, game, seed);
    let baseline = false;
    for (const [index, condition] of conditions.entries()) {
      const result = play(start, level, condition, mix(seed, 1234567));
      const won = result === 'quests_and_safe';
      if (index === 0) baseline = won;
      const tally = totals[index];
      tally.wins += Number(won);
      tally.hits += Number(result === 'assassinated');
      tally.gained += Number(won && !baseline);
      tally.lost += Number(!won && baseline);
    }
  }
  conditions.forEach((condition, i) => {
    const { wins, hits, gained, lost } = totals[i];
    assert.equal(wins - totals[0].wins, gained - lost);
    console.log([n, level, condition.memory, condition.side, games, wins, hits, wins + hits, gained, lost].join('\t'));
  });
}

const [size, difficulty, count] = process.argv.slice(2);
const games = Number(count ?? 350);
assert.ok(Number.isSafeInteger(games) && games > 0);
assert.ok(!size || [5, 7, 10].includes(Number(size)));
assert.ok(!difficulty || difficulty === 'normal' || difficulty === 'hard');
console.log('players\tlevel\tmemory\tlimitedSide\tgames\tblueWins\thits\tshots\tgainedVsFull\tlostVsFull');
for (const n of size ? [Number(size)] : [5, 7, 10]) {
  for (const level of ['normal', 'hard'] as const) {
    if (!difficulty || difficulty === level) run(n, level, games);
  }
}
