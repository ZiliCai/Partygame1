import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { records, archive, key, type RecordRow } from './records.js';
import { routes } from './model/routeBot.js';
import { BUILDINGS } from './model/data.js';
import { variants } from './variants.js';
const percent = (x: number) => (100 * x).toFixed(1);
const rate = (d: RecordRow, k: string) => d.routes[k].wins / d.routes[k].entries;
const spread = (d: RecordRow) => Math.max(...routes.map(k => rate(d, k))) - Math.min(...routes.map(k => rate(d, k)));
const rows = ['screen', 'refine', 'confirm', 'tune', 'verify'].flatMap(s => records(s));
const map = new Map(rows.map(d => [key(d), d]));
const verify = (n:number,mode:string) => {
  const d=map.get(['verify','v03',n,mode].join('-'));
  assert.ok(d);
  return d;
};
if (rows.some(d=>d.stage==='verify')) {
  for(const [i,n] of [2,3,4].entries()) {
    const normal=verify(n,'normal'), league=verify(n,'league'), hard=verify(n,'recommended');
    assert.equal(normal.games,6048);
    assert.equal(league.games,12096);
    assert.equal(hard.games,6048);
    for(const d of [normal,league]) assert.ok(n===4 ? d.rounds/d.games>=15 && d.rounds/d.games<=18 : d.rounds/d.games<=20);
    assert.ok(spread(league) <= [.2693,.2867,.2779][i] + .0001);
    assert.ok(rate(hard,'recommended') >= [.60,.45,.38][i] && hard.timing!.all.p95ms<50);
    if(n===4) assert.ok(Math.abs(normal.winsByPosition[0]-normal.winsByPosition[3])/normal.games<=.08);
  }
}
const manifest: Record<string, Record<string, Record<string, string[]>>> = {};
const cmp = ['# 候选方案与同种子双排基线', '',
  '每行前值为同阶段、同人数、同阵容的当前正式双排版（base），后值为候选。风车按玩家人次计，首末差取绝对值。九路线差为各自参赛胜率的最大值减最小值。三项比例以百分数或百分点表示。每张表都用同一套九路线。小样本的排名会波动。全部参数见 [候选定义](variants.ts)，原始计数见 [结果目录](results/)。', ''];
for (const d of rows) {
  assert.equal(d.completed, d.games);
  assert.equal(d.winsByPosition.reduce((a, b) => a + b, 0), d.games);
  assert.equal(Object.values(d.routes).reduce((s, r) => s + r.wins, 0), d.games);
  assert.equal(Object.values(d.routes).reduce((s, r) => s + r.entries, 0), d.games * d.n);
  assert.equal(Object.values(d.buildings).reduce((s, r) => s + r.copies, 0), d.copies);
  assert.equal(Object.keys(d.buildings).length, BUILDINGS.length);
  assert.ok(Object.values(d.buildings).every(b => b.gamesBought <= d.games && b.gamesBought <= b.copies));
  assert.ok(d.windmillGames <= d.windmillOwners && d.windmillOwners <= d.windmillGames * d.n);
  assert.ok(d.twoDice <= d.rolls && d.exhaustedOnly <= d.games);
  if (d.group === 'league') for (const k of routes) assert.equal(d.routes[k].entries, d.n * d.games / 9);
  if ((d.stage === 'confirm' || d.stage === 'verify') && !['normal', 'league'].includes(d.group)) assert.equal(d.timing!.all.decisions,
    Object.values(d.timing!.phases).reduce((s, p) => s + p.decisions, 0));
  const counts = ((manifest[d.stage] ??= {})[d.variant] ??= {});
  (counts[d.n] ??= []).push(d.group + '=' + d.games);
}
for (const [stage, label] of [['screen', '初筛'], ['refine', '复筛']]) {
  const normals = rows.filter(d => d.stage === stage && d.group === 'normal');
  if (stage === 'screen') for (const v of Object.keys(variants).filter(v => v !== 'v03')) {
    for (const n of [2, 3, 4]) assert(map.has([stage, v, n, 'normal'].join('-')) && map.has([stage, v, n, 'league'].join('-')));
  }
  cmp.push('## ' + label, '', '| 方案 | 人数 | 普通轮 | 混桌轮 | 普通先末差 pp | 风车人次率 | 九路线差 |', '|---|---:|---:|---:|---:|---:|---:|');
  for (const d of normals) {
    const find = (v: string, g: string) => map.get([stage, v, d.n, g].join('-'))!;
    const l = find(d.variant, 'league'), b = find('base', 'normal'), bl = find('base', 'league');
    const rnd = (x: RecordRow) => (x.rounds / x.games).toFixed(2);
    const seat = (x: RecordRow) => percent(Math.abs(x.winsByPosition[0] - x.winsByPosition.at(-1)!) / x.games);
    const mill = (x: RecordRow) => percent(x.windmillOwners / x.games / x.n);
    cmp.push('| ' + [d.variant, d.n, rnd(b) + ' → ' + rnd(d), rnd(bl) + ' → ' + rnd(l), seat(b) + ' → ' + seat(d), mill(b) + ' → ' + mill(d), percent(spread(bl)) + ' → ' + percent(spread(l))].join(' | ') + ' |');
  }
  cmp.push('');
}
cmp.push('## 高手外战筛选', '', '各行是一席挑战其余全普通，各行动位轮换。前值一律取相同规则、相同阶段的原田酱策略。tune 为首次确认后固定规则的四人策略补测。实验风格定义见 [策略控制](expert.ts)。', '', '| 阶段 | 规则 | 人数 | 策略 | 参赛局 | 对照 | 前值 → 后值 % |', '|---|---|---:|---|---:|---|---:|');
for (const d of rows.filter(x => !['confirm', 'verify'].includes(x.stage) && !['normal', 'league', 'pickle'].includes(x.group))) {
  const b = map.get([d.stage, d.variant, d.n, 'pickle'].join('-'));
  assert.ok(b, 'Missing paired control ' + key(d));
  cmp.push('| ' + [d.stage, d.variant, d.n, d.group, d.games, b.variant, percent(rate(b, 'pickle')) + ' → ' + percent(rate(d, d.group))].join(' | ') + ' |');
}
const contender = (v: string) => map.get(['tune', 'river', '4', v].join('-'))!;
if (contender('recommended')) {
  const reference = contender('tactBroker'), shipped = contender('recommended');
  for (const k of ['rounds', 'twoDice', 'windmillOwners', 'exhaustedOnly', 'winsByPosition', 'buildings'] as const) assert.deepEqual(shipped[k], reference[k]);
  assert.deepEqual(shipped.routes.recommended, reference.routes.tactBroker);
}
writeFileSync(new URL('./candidates.md', import.meta.url), cmp.join('\n') + '\n');
writeFileSync(new URL('./experiments.json', import.meta.url), JSON.stringify(manifest, null, 2) + '\n');
for (const stage of ['screen', 'refine', 'confirm', 'tune', 'verify']) archive(stage, rows.filter(d => d.stage === stage));
console.log(JSON.stringify({ records: rows.length, games: rows.reduce((s, d) => s + d.games, 0), ruleSets: Object.keys(variants).length - 1 }));
