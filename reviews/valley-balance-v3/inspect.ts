import { records } from './records.js';
const groups = new Map<string, Record<string, string>>();
for (const d of ['screen', 'refine', 'confirm', 'tune', 'verify'].flatMap(records)) {
  if (process.argv[2] && d.stage !== process.argv[2]) continue;
  const key = [d.stage, d.variant, d.n].join(' '), o = groups.get(key) ?? {}; groups.set(key, o);
  const pct = (a: number, b: number) => (100 * a / b).toFixed(1);
  if (d.group === 'normal') o.normal = [(d.rounds / d.games).toFixed(2), pct(d.windmillOwners, d.n * d.games), d.winsByPosition.map((x: number) => pct(x, d.games)).join('/'), pct(d.highCopies, d.copies)].join(' ');
  else if (d.group === 'league') {
    const wr = Object.entries(d.routes).filter(([k, v]: any) => k !== 'normal' && v.entries > 0).map(([k, v]: any) => [k, 100 * v.wins / v.entries] as const);
    const v = wr.map(x => x[1]);
    o.league = [(d.rounds / d.games).toFixed(2), (Math.max(...v) - Math.min(...v)).toFixed(1), ...wr.map(([k, p]) => k.slice(0, 3) + ':' + p.toFixed(0))].join(' ');
  } else o[d.group] = pct(d.routes[d.group].wins, d.games);
}
for (const [k, v] of groups) console.log(k, v.normal ?? '', '|', v.league ?? '', '|', Object.entries(v).filter(([k]) => !['normal', 'league'].includes(k)).map(([k, v]) => k + '=' + v).join(' '));
