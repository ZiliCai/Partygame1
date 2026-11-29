import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { merge } from './merge.js';
import { archived } from './archive.js';
type Options = {
  windmill?: number;
};
type Task = [
  number,
  string,
  number,
  string,
  (Options | string)?
];
const [stage, ...filters] = process.argv.slice(2);
const manifest = JSON.parse(readFileSync(new URL('./experiments.json', import.meta.url), 'utf8')) as Record<string, Task[]>;
const experiments: Task[] = manifest[stage] ?? archived(stage).map((row: {
  n: number;
  group: string;
  games: number;
  id: string;
  options: Options;
}) => [row.n, row.group, row.games, row.id, row.options]);
const selected = experiments.filter(t => !filters.length || filters.includes(t[3]));
if (!selected?.length)
  throw Error('No matching experiments');
const outputKeys = selected.map(([n, group, , id]) => [n, group, id.toLowerCase()].join('-'));
if (new Set(outputKeys).size !== outputKeys.length)
  throw Error('Experiment names must be unique even on a case-insensitive filesystem');
const jobs = Number(process.env.JOBS ?? 6);
if (!Number.isInteger(jobs) || jobs < 1)
  throw Error('JOBS must be positive');
const queue: {
  task: Task;
  offset: number;
}[] = [];
const merges: (() => void)[] = [];
for (const task of selected) {
  const [n, group, count, id, options] = task;
  if (stage !== 'confirm' && stage !== 'precision') {
    queue.push({ task, offset: 0 });
    continue;
  }
  const chunk = group === 'league' ? 1512 : 504;
  const offsets: number[] = [];
  for (let start = 0; start < count; start += chunk) {
    offsets.push(start);
    queue.push({ task: [n, group, Math.min(chunk, count - start), id + '_part' + start, options], offset: start });
  }
  merges.push(() => merge(stage, n, group, id, offsets, count));
}
async function worker() {
  while (queue.length) {
    const { task, offset } = queue.shift()!;
    const [n, group, count, id, options] = task;
    const windmill = options === 'v04'
      ? JSON.parse(readFileSync(new URL('./v04.json', import.meta.url), 'utf8')).windmill[n]
      : (options as Options | undefined)?.windmill;
    const override = windmill !== undefined && windmill !== (n === 2 ? 1 : 2);
    const flags = override ? ['--import', new URL('./windmill-hook.ts', import.meta.url).href] : [];
    const value = typeof options === 'object' ? JSON.stringify(options) : options ?? 'base';
    const args = ['--import', 'tsx', ...flags, fileURLToPath(new URL('./sim.ts', import.meta.url)), stage, String(n), group, String(count), id, value, String(offset)];
    await new Promise<void>((resolve, reject) => {
      const child = spawn(process.execPath, args, { stdio: 'inherit', env: { ...process.env, TSX_DISABLE_CACHE: '1', VALLEY_WINDMILL: override ? String(windmill) : 'null' } });
      child.on('error', reject);
      child.on('exit', code => code === 0 ? resolve() : reject(Error('Simulation failed ' + [stage, id, n, group, code].join(' '))));
    });
  }
}
await Promise.all(Array.from({ length: jobs }, worker));
for (const finalize of merges)
  finalize();
