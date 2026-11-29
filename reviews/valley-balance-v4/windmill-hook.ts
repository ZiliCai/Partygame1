// Optional price experiment. tsx has already loaded its resolver; only the in-memory data module changes.
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { readFileSync } from 'node:fs';
const url = new URL('../../packages/shared/src/games/valley/data.ts', import.meta.url).href;
const option = JSON.parse(process.env.VALLEY_WINDMILL ?? 'null');
if (option !== null) {
  if (!Number.isSafeInteger(option) || option < 1)
    throw Error('Invalid windmill price');
  registerHooks({ load(spec, context, next) {
      if (spec.split('?')[0] !== url)
        return next(spec, context);
      const orig = readFileSync(new URL(url), 'utf8'), expr = 'return playerCount === 2 ? 1 : 2;';
      if (orig.split(expr).length !== 2)
        throw Error('Unexpected windmill formula');
      return { format: 'module', shortCircuit: true, source: stripTypeScriptTypes(orig.replace(expr, 'return ' + option + ';')) };
    } });
}
