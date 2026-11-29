// VALLEY_VARIANT selects the frozen candidate to export.
import { writeFileSync } from 'node:fs';
import { rules, variant } from './variants.js';
import { BUILDINGS, LANDMARKS, MARKET_ROW_STALLS, startCoins, windmillCost } from './model/data.js';
if (variant === 'base' || variant === 'v03') throw Error('Select a named candidate first');
const byN = <T>(get: (n: number) => T) => Object.fromEntries([2, 3, 4].map(n => [n, get(n)]));
const output = {
  version: '0.3', candidate: variant,
  buildings: Object.fromEntries(BUILDINGS.map(({ kind, cost, duelCost, payout, numbers, copies }) => [kind, { cost, duelCost: duelCost ?? cost, payout, numbers, copies }])),
  landmarks: Object.fromEntries(LANDMARKS.map(({ id, cost, fame }) => [id, { cost, fame }])),
  windmill: byN(windmillCost),
  startCoins: byN(n => Array.from({ length: n }, (_, i) => startCoins(n, i))),
  targetFame: byN(n => rules.targetByCount?.[n] ?? rules.target ?? 10),
  rowStalls: { low: MARKET_ROW_STALLS, high: MARKET_ROW_STALLS },
  hardRoute: byN(n => n === 4 ? 'tactBroker' : 'expert'),
  hardPolicy: { module: 'hard-bot.ts', entry: 'chooseHard', diceRoute: byN(n => n === 4 ? 'tacticalDice' : 'hybrid'), fourPlayerDiceModule: 'tactical-dice.ts' },
};
writeFileSync(new URL('./v03.json', import.meta.url), JSON.stringify(output, null, 2) + '\n');
