import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { simulate, fromFile, type Group, type Stage, type Options } from './sim.js';
type Task = {
  stage: Stage;
  id: string;
  n: number;
  group: Group;
  games: number;
  offset: number;
  options: Options;
};
const base = new URL('./', import.meta.url);
function add(a: any, b: any): any {
  if (typeof b === 'number')
    return (a ?? 0) + b;
  const out = a ?? (Array.isArray(b) ? [] : {});
  for (const k of Object.keys(b))
    out[k] = add(out[k], b[k]);
  return out;
}
if (process.argv[2] === 'worker') {
  process.on('message', (t: Task) => { process.send!({ t, ...simulate(t.stage, t.n, t.group, t.games, t.offset, t.options) }); });
}
else {
  const [stage, ...filter] = process.argv.slice(2);
  const dir = new URL('results/', base);
  mkdirSync(dir, { recursive: true });
  const rows = JSON.parse(readFileSync(new URL('experiments.json', base), 'utf8'))[stage];
  assert.ok(rows);
  const queue: Task[] = [], collected = new Map<string, any>();
  const path = (tag: string) => new URL(stage + '-' + tag + '.json', dir);
  for (const row of rows) {
    if (filter.length && !filter.includes(row.id))
      continue;
    for (const n of row.ns) {
      for (const [group, total] of Object.entries(row.groups) as [Group, number][]) {
        const tag = [row.id, n, group].join('-');
        assert.ok(!collected.has(tag));
        const options = { ...(row.file ? fromFile(n) : {}), ...row.options, ...row.byN?.[n] };
        collected.set(tag, { stage, id: row.id, n, group, options, games: total, counts: {}, offsets: [] });
        const chunk = stage === 'align' ? total : (group === 'league' ? 648 : 252);
        for (let i = 0; i < total; i += chunk)
          queue.push({ stage: stage as Stage, id: row.id, n, group, games: Math.min(chunk, total - i), offset: i, options });
      }
    }
  }
  assert.ok(queue.length);
  const hook = queue.some(t => t.options.calibrated) ? ['--import', new URL('valuation-hook.ts', base).href] : [];
  const active = new Set<ReturnType<typeof fork>>();
  const jobs = Number(process.env.JOBS ?? 8);
  assert.ok(Number.isSafeInteger(jobs) && jobs > 0);
  await Promise.all(Array.from({ length: Math.min(queue.length, jobs) }, () => new Promise<void>((resolve, reject) => {
    const child = fork(fileURLToPath(import.meta.url), ['worker'], { execArgv: ['--import', 'tsx', ...hook], env: { ...process.env, TSX_DISABLE_CACHE: '1' } });
    active.add(child);
    const dispatch = () => {
      const task = queue.shift();
      if (task) child.send(task);
      else child.disconnect();
    };
    child.on('message', ({ t, seed, counts }: any) => {
      const tag = [t.id, t.n, t.group].join('-'), r = collected.get(tag);
      if (r.seed !== undefined)
        assert.equal(r.seed, seed);
      r.seed = seed;
      r.counts = add(r.counts, counts);
      r.offsets.push([t.offset, t.games]);
      if (r.games === r.counts.games) {
        let idx = 0;
        for (const [i, c] of r.offsets.sort((a: any, b: any) => a[0] - b[0])) {
          assert.equal(i, idx);
          idx += c;
        }
        assert.equal(idx, r.games);
        delete r.offsets;
        const tmp = new URL(path(tag).href + '.tmp');
        writeFileSync(tmp, JSON.stringify(r) + '\n');
        renameSync(tmp, path(tag));
        const pct = (a: number, b: number) => (100 * a / b).toFixed(1);
        const rates = Object.values(r.counts.policy).map((p: any) => 100 * p.wins / p.entries);
        console.log(tag, 'rounds', (r.counts.rounds / r.games).toFixed(2), 'seats', r.counts.seats.map((v: number) => pct(v, r.games)).join('/'), 'spread', (Math.max(...rates) - Math.min(...rates)).toFixed(1), r.group === 'hard' ? pct(r.counts.policy.hard.wins, r.games) : '');
      }
      dispatch();
    });
    child.on('error', reject);
    child.on('exit', code => {
      active.delete(child);
      if (code === 0) return resolve();
      for (const other of active) other.kill();
      reject(Error('Simulation worker exited with code ' + code));
    });
    dispatch();
  })));
}
