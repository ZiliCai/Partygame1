import { readdirSync, readFileSync } from 'node:fs';
import { archived, resultDir } from './archive.js';

type Policy = { entries: number, wins: number };
type Row = {
  n: number, group: string, id: string, games: number, rounds: number,
  positions: number[], policies: Record<string, Policy>
};
const [stage = 'confirm', group = 'league', limit = '12'] = process.argv.slice(2);
const rows = new Map<string, Row>();
for (const row of archived(stage) as Row[]) {
  if (row.group === group) rows.set([row.n, row.id].join('-'), row);
}
for (const filename of readdirSync(resultDir)) {
  const match = filename.match(/^([a-z]+)-([234])-(normal|league|hard)-(.+)\.json$/);
  if (!match || match[1] !== stage || match[3] !== group || filename.includes('_part')) continue;
  const row: Row = JSON.parse(readFileSync(new URL(filename, resultDir), 'utf8'));
  row.id = match[4];
  rows.set([row.n, row.id].join('-'), row);
}
for (const n of [2, 3, 4]) {
  const summaries = [...rows.values()].filter(row => row.n === n).map(row => {
    const rates = group === 'normal'
      ? row.positions.map(wins => 100 * wins / row.games)
      : Object.values(row.policies).map(policy => 100 * policy.wins / policy.entries);
    const metric = group === 'hard' ? rates[0] : Math.max(...rates) - Math.min(...rates);
    return { id: row.id, rounds: row.rounds / row.games, metric, rates };
  });
  summaries.sort((a, b) => group === 'hard' ? b.metric - a.metric : a.metric - b.metric);
  console.log(n, group, group === 'hard' ? '方案 / 轮数 / 高手胜率 / 各策略胜率' : '方案 / 轮数 / 极差 / 各项胜率');
  for (const row of summaries.slice(0, Number(limit))) {
    console.log(row.id, row.rounds.toFixed(2), row.metric.toFixed(2), row.rates.map(v => v.toFixed(1)).join('/'));
  }
}
