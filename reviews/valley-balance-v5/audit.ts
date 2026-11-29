import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync, unlinkSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { stageSeeds, mix, fromFile } from './sim.js';
const base = new URL('./results/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('./experiments.json', import.meta.url), 'utf8'));
const prior = JSON.parse(readFileSync(new URL('../valley-balance-v4/results/confirm.json', import.meta.url), 'utf8'));
const spread = (a: number[]) => Math.max(...a) - Math.min(...a);
const pct = (v: number, n: number) => v * 100 / n;
function p95(buckets: Record<string, number>) {
  const total = Object.values(buckets).reduce((s, n) => s + n, 0);
  let below = 0;
  for (const [k, v] of Object.entries(buckets).sort((a, b) => Number(a[0]) - Number(b[0]))) {
    below += v;
    if (below >= Math.ceil(total * .95))
      return Number(k) / 1000;
  }
  throw Error('Missing timings');
}
const files = readdirSync(base);
const selected = process.argv.slice(2).filter(x => !x.startsWith('--'));
for (const stage of (selected.length ? selected : Object.keys(manifest))) {
  const plain = ['align', 'baseline', 'confirm', 'precision'].includes(stage);
  const zip = stage + (plain ? '.json' : '.json.gz'), parts = files.filter(f => f.startsWith(stage + '-') && f.endsWith('.json'));
  const readArchive = (bytes: Buffer) => JSON.parse((plain ? bytes : gunzipSync(bytes)).toString());
  const oldRows = files.includes(zip) ? readArchive(readFileSync(new URL(zip, base))) : [];
  const newRows = parts.map(f => JSON.parse(readFileSync(new URL(f, base), 'utf8')));
  const key = (r: any) => [r.id, r.n, r.group].join('/');
  const rows = Array.from(new Map([...oldRows, ...newRows].map(r => [key(r), r])).values());
  const expect = new Map<string, number>();
  for (const item of manifest[stage])
    for (const n of item.ns)
      for (const [g, count] of Object.entries(item.groups))
        expect.set([item.id, n, g].join('/'), Number(count));
  assert.equal(rows.length, expect.size, stage + ' completeness');
  for (const r of rows) {
    const { n, group, games, counts: c } = r;
    assert.equal(expect.get(key(r)), games);
    assert.equal(c.games, games);
    const definition = manifest[stage].find((a: any) => a.id === r.id && a.ns.includes(n));
    const options = { ...(definition.file ? fromFile(n) : {}), ...definition.options, ...definition.byN?.[n] };
    assert.deepEqual(r.options, options);
    if (group === 'hard' && stage !== 'align') {
      assert.equal(Object.values(c.buildLatency).reduce((a: number, b: any) => a + b, 0), c.policy.hard.rolls);
    }
    assert.equal(r.seed, mix(stageSeeds[stage as keyof typeof stageSeeds] ^ n * 0x34abf ^ ({ normal: 0x046141b2, league: 0x9938ac97, hard: 0x77121d09 } as Record<string, number>)[group]));
    assert.equal(c.turns, c.rounds * n + c.extra + games);
    assert.equal(c.seats.reduce((s: number, v: number) => s + v, 0), games);
    let wins = 0, entries = 0, rolls = 0;
    for (const [policy, p] of Object.entries(c.policy) as [
      string,
      any
    ][]) {
      assert.ok(p.wins <= p.entries && p.two <= p.rolls);
      wins += p.wins;
      entries += p.entries;
      rolls += p.rolls;
      if (group === 'league' || policy === 'hard') {
        const each = group === 'league' ? games / 9 : games / n;
        if (Number.isInteger(each))
          assert.deepEqual(p.seats, Array(n).fill(each));
      }
    }
    assert.equal(wins, games);
    assert.equal(entries, n * games);
    assert.equal(rolls, c.turns - games);
    for (const l of Object.values(c.landmarks) as any[])
      assert.ok(l.seen <= games && l.built <= l.seen && l.won <= l.built);
    for (const e of Object.values(c.events) as any[])
      assert.ok(e.toll <= e.bridgeOthers && e.charms <= e.shrineTurns && e.saved <= e.postTurns && e.pass <= e.granaryTurns);
    if (stage === 'confirm') {
      const decimals = (v: number) => v.toFixed(2);
      if (group === 'normal') {
        assert.ok(games >= 4000);
        const seatGap = pct(spread(c.seats), games), usage = pct(Math.min(...Object.values(c.landmarks).map((l: any) => l.built)), games);
        assert.ok(c.rounds / games <= 18 && (n !== 4 || c.rounds / games >= 15));
        assert.ok(seatGap <= 6 && usage >= 20, 'seat gap / landmark uptake ' + r.id + '/' + n);
        console.log(r.id, n, group, 'rounds', decimals(c.rounds / games), 'seat gap', decimals(seatGap), 'least built %', decimals(usage));
      }
      else if (group === 'league') {
        assert.ok(games >= 8000);
        const rates = (policies: any) => Object.values(policies).map((p: any) => pct(p.wins, p.entries));
        const old = prior.find((v: any) => v.group === group && v.n === n);
        console.log(r.id, n, group, 'route gap', decimals(spread(rates(c.policy))), 'v0.4', decimals(spread(rates(old.policies))));
        assert.ok(spread(rates(c.policy)) <= spread(rates(old.policies)), 'league spread ' + r.id + '/' + n);
        assert.equal(c.policy.single.two, 0);
        assert.ok(c.policy.single.wins > 0 && c.policy.double.wins > 0 && c.policy.double.two > 0);
      }
      else {
        assert.ok(games >= 8000);
        assert.equal(c.policy.hard.entries, games);
        assert.ok(pct(c.policy.hard.wins, games) >= [60, 45, 38][n - 2] && p95(c.latency) < 50, 'hard threshold ' + r.id + '/' + n);
        console.log(r.id, n, group, 'win %', decimals(pct(c.policy.hard.wins, games)), 'all/build p95 ms', p95(c.latency), p95(c.buildLatency));
      }
    }
  }
  if (process.argv.includes('--pack') && parts.length) {
    const raw = Buffer.from(JSON.stringify(rows, null, plain ? 2 : undefined) + '\n');
    const data = plain ? raw : gzipSync(raw, { level: 9 });
    assert.deepEqual(readArchive(data), rows);
    writeFileSync(new URL(zip, base), data);
    for (const f of parts)
      unlinkSync(new URL(f, base));
  }
  console.log(stage, 'verified', rows.length, 'groups');
}
