import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, renameSync, unlinkSync } from 'node:fs';
type Duration = {
  decisions: number;
  p95ms: number;
  buckets: Record<string, number>;
};
function pooled(parts: Duration[]) {
  const count = parts.reduce((s, t) => s + t.decisions, 0);
  const buckets = new Map<number, number>();
  for (const t of parts)
    for (const [key, n] of Object.entries(t.buckets)) {
      const us = Number(key);
      buckets.set(us, (buckets.get(us) ?? 0) + n);
    }
  assert.equal(Array.from(buckets.values()).reduce((s, n) => s + n, 0), count);
  let below = 0;
  for (const [us, n] of [...buckets].sort((a, b) => a[0] - b[0])) {
    below += n;
    if (below >= Math.ceil(count * .95))
      return { decisions: count, p95ms: us / 1000 };
  }
  throw Error('No measured decisions');
}
export function merge(suite: string, n: number, group: string, id: string, offsets: number[], games: number) {
  const base = new URL('./results/' + [suite, n, group, id].join('-'), import.meta.url);
  const paths = offsets.map(i => new URL(base.href + '_part' + i + '.json'));
  const rows = paths.map(file => JSON.parse(readFileSync(file, 'utf8')));
  const out = structuredClone(rows[0]);
  let next = 0;
  for (const row of rows) {
    assert.equal(row.firstGame, next);
    assert.equal(row.seed, out.seed);
    assert.deepEqual(row.options, out.options);
    next += row.games;
  }
  assert.equal(next, games);
  for (const k of ['games', 'rounds', 'squared', 'turnCount', 'owners', 'millGames', 'actions', 'soldOut', 'extra']) {
    out[k] = rows.reduce((sum, r) => sum + r[k], 0);
  }
  out.positions = out.positions.map((_: number, i: number) => rows.reduce((sum, r) => sum + r.positions[i], 0));
  for (const [k, values] of Object.entries(out.policies))
    for (const metric of Object.keys(values as object)) {
      out.policies[k][metric] = rows.reduce((sum, r) => sum + r.policies[k][metric], 0);
    }
  if (out.timing) {
    for (const k of ['all', 'build'])
      out.timing[k] = pooled(rows.map(r => r.timing[k]));
  }
  assert.equal(out.positions.reduce((s: number, x: number) => s + x, 0), games);
  if (group === 'league')
    for (const key of Object.keys(out.policies))
      assert.equal(out.policies[key].entries, games * n / 9);
  const tmp = new URL(base.href + '.tmp'), target = new URL(base.href + '.json');
  writeFileSync(tmp, JSON.stringify(out, null, 2) + '\n');
  renameSync(tmp, target);
  for (const file of paths)
    unlinkSync(file);
  console.log('confirmed', n, group, games);
}
