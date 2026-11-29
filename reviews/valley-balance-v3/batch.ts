// Each worker process loads one immutable rule set.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
const [stage, variants, counts, groups, normalGames, leagueGames, hardGames] = process.argv.slice(2);
const queue: string[][] = [];
if (stage === 'all') {
  type Manifest = Record<string, Record<string, Record<string, string[]>>>;
  const manifest: Manifest = JSON.parse(readFileSync(new URL('./experiments.json', import.meta.url), 'utf8'));
  for (const [suite, versions] of Object.entries(manifest)) for (const [v, sizes] of Object.entries(versions)) {
    for (const [n, series] of Object.entries(sizes)) for (const pair of series) {
      const [g, k] = pair.split('=');
      queue.push([suite, v, n, g, k]);
    }
  }
} else {
  if (!hardGames) throw Error('Expected all or stage, comma-separated variants/counts/groups, then normal/league/challenge counts');
  for (const v of variants.split(',')) for (const n of counts.split(',')) for (const g of groups.split(',')) {
    queue.push([stage, v, n, g, g === 'normal' ? normalGames : g === 'league' ? leagueGames : hardGames]);
  }
}
const jobs = Number(process.env.JOBS ?? 6);
if (!Number.isInteger(jobs) || jobs < 1) throw Error('JOBS must be a positive integer');
const script = fileURLToPath(new URL('./run.ts', import.meta.url));
async function worker() {
  while (queue.length) {
    const [suite, v, n, g, k] = queue.shift()!;
    await new Promise<void>((resolve, reject) => {
      const p = spawn(process.execPath, ['--import', 'tsx', script, suite, n, g, k], { stdio: 'inherit', env: { ...process.env, TSX_DISABLE_CACHE: '1', VALLEY_VARIANT: v } });
      p.on('error', reject);
      p.on('exit', code => code === 0 ? resolve() : reject(Error('Simulation failed ' + [v, n, g, code].join(' '))));
    });
  }
}
await Promise.all(Array.from({ length: jobs }, worker));
