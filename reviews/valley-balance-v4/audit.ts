import assert from 'node:assert/strict';
import { writeFileSync, readFileSync, readdirSync, renameSync, unlinkSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { resultDir, archivePath, archived } from './archive.js';
const stages = ['align', 'baseline', 'screen', 'refine', 'calibrate', 'confirm', 'precision'];
const selected = process.argv.slice(2).filter(x => !x.startsWith('--'));
const pack = process.argv.includes('--pack');
const index = JSON.parse(readFileSync(new URL('./experiments.json', import.meta.url), 'utf8'));
const spec = JSON.parse(readFileSync(new URL('./v04.json', import.meta.url), 'utf8'));
const old = JSON.parse(gunzipSync(readFileSync(new URL('../valley-balance-v3/results/verify.json.gz', import.meta.url))).toString());
const span = (x: number[]) => Math.max(...x) - Math.min(...x);
for (const stage of selected.length ? selected : stages) {
  assert.ok(stages.includes(stage));
  const rows = new Map<string, any>(archived(stage).map((d: any) => [[d.n, d.group, d.id].join('-'), d]));
  const files = readdirSync(resultDir).filter(f => f.startsWith(stage + '-') && f.endsWith('.json') && !f.includes('_part'));
  for (const f of files) {
    const row = JSON.parse(readFileSync(new URL(f, resultDir), 'utf8'));
    const key = f.slice(stage.length + 1, -5);
    row.id = key.slice([row.n, row.group, ''].join('-').length);
    rows.set(key, row);
  }
  const list = [...rows.entries()].sort(([a], [b]) => a.localeCompare(b, 'en')).map(([, v]) => v);
  if (index[stage]) {
    assert.equal(list.length, index[stage].length);
    for (const [n, group, count, id, options] of index[stage]) {
      const row = rows.get([n, group, id].join('-'));
      assert.equal(row?.games, count);
      if (options && typeof options === 'object') assert.deepEqual(row.options, options);
    }
  }
  assert.ok(list.length);
  for (const d of list) {
    const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
    const policies = Object.values(d.policies) as {
      entries: number;
      wins: number;
      rolls: number;
      doubles: number;
    }[];
    assert.ok(d.actions > 0);
    assert.equal(sum(d.positions), d.games);
    assert.equal(sum(policies.map(p => p.wins)), d.games);
    assert.equal(sum(policies.map(p => p.entries)), d.games * d.n);
    assert.equal(sum(policies.map(p => p.rolls)), d.turnCount - d.games);
    assert.equal(d.turnCount, d.rounds * d.n + d.extra + d.games);
    assert.ok(d.millGames <= d.owners && d.owners <= d.millGames * d.n);
    if (d.group === 'league')
      for (const p of policies)
        assert.equal(p.entries, d.games * d.n / 9);
    if (stage !== 'confirm' && stage !== 'precision')
      continue;
    const n = d.n;
    assert.deepEqual(d.options.coins, spec.startCoins[n]);
    assert.equal(d.options.target, spec.targetFame[n]);
    assert.equal(d.options.windmill, spec.windmill[n]);
    for (const [kind, building] of Object.entries(spec.buildings) as [string, {copies:number, payout:number, duelCost:number, cost:number}][]) {
      assert.equal(d.options.copies[kind], building.copies);
      assert.equal(d.options.payouts[kind], building.payout);
      assert.equal(d.options.prices[kind], n === 2 ? building.duelCost : building.cost);
    }
    for (const [id, landmark] of Object.entries(spec.landmarks) as [string, {cost:number}][])
      assert.equal(d.options.landmarkPrices[id], landmark.cost);
    if (d.group === 'normal') {
      assert.ok(d.games >= 4000);
      const spread = 100 * span(d.positions) / d.games, mean = d.rounds / d.games;
      console.log(n, 'ordinary', mean.toFixed(3), spread.toFixed(3));
      assert.ok(spread <= 6 && mean <= 18 && (n < 4 || mean >= 15));
    }
    else if (d.group === 'league') {
      assert.ok(d.games >= 8000);
      const ref = old.find((r: any) => r.n === n && r.variant === 'v03' && r.group === 'league');
      const previous = span(Object.keys(d.policies).map(k => 100 * ref.routes[k].wins / ref.routes[k].entries));
      const actual = span(policies.map(p => 100 * p.wins / p.entries));
      console.log(n, 'route spread', actual.toFixed(3), 'v0.3', previous.toFixed(3));
      assert.ok(actual <= previous && d.policies.single.wins > 0 && d.policies.double.wins > 0);
      assert.equal(d.policies.single.doubles, 0);
      assert.ok(d.policies.double.doubles > 0);
    }
    else {
      assert.ok(d.games >= 8000 && d.timing.all.decisions > 0 && d.timing.all.p95ms < 50);
      const win = 100 * d.policies.hard.wins / d.games;
      console.log(n, 'hard', win.toFixed(3), 'p95', d.timing.all.p95ms);
      assert.ok(win >= { 2: 60, 3: 45, 4: 38 }[n as 2 | 3 | 4]);
    }
  }
  if (pack) {
    const file = archivePath(stage), tmp = new URL(file.href + '.tmp');
    const content = JSON.stringify(list, null, file.href.endsWith('.gz') ? 0 : 2) + '\n';
    writeFileSync(tmp, file.href.endsWith('.gz') ? gzipSync(content) : content);
    renameSync(tmp, file);
    assert.equal(archived(stage).length, list.length);
    for (const f of files)
      unlinkSync(new URL(f, resultDir));
  }
  console.log(stage, list.length, 'groups', list.reduce((s, d) => s + d.games, 0), 'games');
}
