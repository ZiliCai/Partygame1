// Insert counters into an in-memory copy. All decisions and random draws still run in the shared engine.
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import type * as engine from '../../packages/shared/src/games/railway/engine.js';

const url = new URL('../../packages/shared/src/games/railway/engine.ts', import.meta.url);
let source = readFileSync(url, 'utf8');
function tap(anchor: string, replacement: string) {
  if (source.split(anchor).length !== 2) throw Error('Engine observation point changed: ' + anchor);
  source = source.replace(anchor, replacement);
}
tap('return s.deck.pop();', 'if (s.deck.length === 1) events.empty++; return s.deck.pop();');
tap('if (!s.deck.length) s.deck = shuffle', 'if (!s.deck.length && s.discard.length) events.recycle++; if (!s.deck.length) s.deck = shuffle');
tap('for (let redraw = 0;', 'events.refills++; for (let redraw = 0;');
tap('s.discard.push(...s.market.splice(0));', 'events.sweeps++; s.discard.push(...s.market.splice(0));');
source += '\nexport const events = { empty: 0, recycle: 0, refills: 0, sweeps: 0 };';
const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext } }).outputText.replace(/from '([.][^']+)[.]js'/g,
  (_, path: string) => "from '" + new URL(path + '.ts', url).href + "'");
export const observed: typeof engine & { events: Record<'empty'|'recycle'|'refills'|'sweeps', number> } =
  await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
