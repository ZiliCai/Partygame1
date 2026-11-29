// Loaded only in worker processes that test a proposed change to the shipped valuations.
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { readFileSync } from 'node:fs';
const dir = new URL('../../packages/shared/src/games/valley/', import.meta.url);
const edits = new Map([
  [new URL('engine.ts', dir).href, ['normal', "if (has(p, 'post')) ev += 0.45;", "if (has(p, 'granary')) ev += 0.5;"]],
  [new URL('hardBot.ts', dir).href, ['hard', "if (p.landmarks.includes('post')) chosen += .45;", "if (p.landmarks.includes('granary')) chosen += .5;"]],
  [new URL('routeBot.ts', dir).href, ['route', "if (id === 'post') return 0.45;", "if (id === 'granary') return 0.5;"]],
]);
registerHooks({ load(spec, context, next) {
    const url = spec.split('?')[0], edit = edits.get(url);
    if (!edit)
      return next(spec, context);
    let src = readFileSync(new URL(url), 'utf8');
    for (const [index, key] of ['post', 'granary'].entries()) {
      const line = edit[1 + index];
      if (src.split(line).length !== 2)
        throw Error('Missing unique valuation ' + line);
      src = src.replace(line, line.replace(/0?\.\d+;$/, 'globalThis.__valleyReview.' + edit[0] + '.' + key + ';'));
    }
    return { format: 'module', shortCircuit: true, source: stripTypeScriptTypes(src) };
  } });
