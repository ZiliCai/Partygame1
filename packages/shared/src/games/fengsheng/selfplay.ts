/* Dev-only self-play: node --import tsx src/games/fengsheng/selfplay.ts [games] [players] */
import { fengshengEngine as E } from './engine.js';
import type { RoomSeat, BotLevel } from '../../types/common.js';

function mulberry(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const games = Number(process.argv[2] ?? 200);
const nList = process.argv[3] ? [Number(process.argv[3])] : [3, 4, 5, 6, 7, 8, 9];
const levels = (process.argv[4] ?? 'normal').split(',') as BotLevel[];
for (const n of nList) {
  const out: Record<string, number> = {};
  let turns = 0, steps = 0, deaths = 0;
  for (let g = 0; g < games; g += 1) {
    const rng = mulberry(g * 977 + n);
    const seats: RoomSeat[] = Array.from({ length: n }, (_, i) => ({ seatIndex: i, userId: `b${i}`, nickname: `P${i}`, avatarId: 'a', isBot: true, isHost: i === 0, ready: true, connected: true }));
    let s = E.createInitialState(seats, { simple: false }, rng);
    let k = 0;
    while (s.phase !== 'finished') {
      const seat = E.getCurrentTurnSeat(s);
      if (seat === null) throw new Error(`stuck g${g} prompt ${JSON.stringify(s.prompt)}`);
      const a = E.chooseBotAction(s, seat, rng, levels[seat % levels.length]);
      if (!a) throw new Error(`no action g${g} ${JSON.stringify(s.prompt)}`);
      s = E.applyAction(s, seat, a, rng).state;
      if (++k > 20000) throw new Error(`too long g${g}`);
    }
    steps += k; turns += s.turnCount; deaths += s.deaths;
    const r = s.winReason ?? '';
    const key = r.includes('潜伏战线获胜') ? 'red' : r.includes('军情处获胜') ? 'blue' : r.includes('打酱油') ? 'grey' : r.includes('只剩') ? 'last' : 'draw';
    out[key] = (out[key] ?? 0) + 1;
  }
  console.log(`${n}人 ${games}局 回合均值 ${(turns / games).toFixed(1)} 动作均值 ${(steps / games).toFixed(0)} 死亡均值 ${(deaths / games).toFixed(2)}`, out);
}
