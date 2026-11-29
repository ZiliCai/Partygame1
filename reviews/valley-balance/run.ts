// Usage (from repo root): VALLEY_VARIANT=base node --import tsx reviews/valley-balance/run.ts survey 2
import { writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const [suite, nText] = process.argv.slice(2);
const variant = process.env.VALLEY_VARIANT ?? 'base';
const n = Number(nText);
if (![2,3,4].includes(n) || !['survey','confirm','matrix','mirrors','anchor'].includes(suite)) throw Error('Use survey|confirm|matrix|mirrors, then 2|3|4');
process.env.VALLEY_PLAYERS = String(n);
const {simulate} = await import('./sim.js');
const {routes} = await import('./strategies.js');
const repeat = (route: string) => Array(n).fill(route) as string[];
// Per-game public fixture draw, separate from dice, deck, and policy randomness.
function field(index: number, seed: number) {
  let t = (Math.imul(index + 1, 0x9e3779b1) ^ seed) >>> 0;
  const items = [...routes];
  for (let j = items.length - 1; j > 0; j--) {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = Math.imul(t ^ t >>> 15, t | 1);
    x ^= x + Math.imul(x ^ x >>> 7, x | 61);
    const k = Math.floor((((x ^ x >>> 14) >>> 0) / 4294967296) * (j + 1));
    [items[k], items[j]] = [items[j], items[k]];
  }
  return items.slice(0, n);
}
const records: Record<string, ReturnType<typeof simulate>> = {};
const seed = (suite === 'confirm' ? 0x3e6c11 : 0x94bda1) + n * 100003;
if (suite === 'survey' || suite === 'confirm') {
  const games = suite === 'confirm' ? 6048 : 2016;
  records.normal = simulate(repeat('normal'), seed, games);
  records.league = simulate(g=>field(g, seed + 9871), seed + 3401, games * 2);
}
if (suite === 'mirrors') {
  for (const route of [...routes, 'easy']) records[route] = simulate(repeat(route), seed, 1008);
}
if (suite === 'anchor') {
  for (const row of routes) {
    const lineup = repeat('normal');
    lineup[0] = row;
    records[row] = simulate(lineup, seed + 5107, 1008);
  }
}
if (suite === 'matrix') {
  for (const [i, row] of routes.entries()) {
    for (const [j,col] of routes.entries()) {
      if (row === col || (n===2 && j<i)) continue;
      const lineup = repeat(col);
      lineup[0] = row;
      records[row+'-'+col] = simulate(lineup, seed + 5711, 1008);
    }
  }
}
const dir = fileURLToPath(new URL('./results/',import.meta.url));
mkdirSync(dir,{recursive:true});
const path = join(dir, [variant,suite,n].join('-')+'.json.gz');
const temp = path+'.'+process.pid+'.tmp';
writeFileSync(temp,gzipSync(JSON.stringify({variant,suite,n,seed,records})));
renameSync(temp,path);
console.log([variant,suite,n,Object.values(records).reduce((a,d)=>a+d.games,0)].join(' '));
