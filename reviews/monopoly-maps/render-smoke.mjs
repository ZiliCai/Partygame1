import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyMonopoly, createMonopoly, projectMonopoly } from '../../packages/shared/dist/index.js';

const web = fileURLToPath(new URL('../../apps/web/', import.meta.url));
const requireWeb = createRequire(join(web, 'package.json'));
const { build } = createRequire(requireWeb.resolve('vite/package.json'))('esbuild');
const output = mkdtempSync(join(tmpdir(), 'monopoly-render-'));
try {
  const bundle = join(output, 'render.cjs');
  await build({
    stdin: { resolveDir: web, contents: `
      import { createElement } from 'react';
      import { renderToStaticMarkup } from 'react-dom/server';
      import { MonoGameView } from './src/components/monopoly/MonoGameView';
      import { MonoSettings } from './src/components/monopoly/MonoSettings';
      export const render = view => renderToStaticMarkup(createElement(MonoGameView, { view, room: {}, mySeatIndex: 1 }));
      export const settings = config => renderToStaticMarkup(createElement(MonoSettings, { config }));
    ` },
    jsx: 'automatic', loader: { '.css': 'empty' }, define: { 'process.env.NODE_ENV': '"production"' },
    banner: { js: "const localStorage = { getItem() { return '1' } };" },
    bundle: true, platform: 'node', format: 'cjs', outfile: bundle,
  });
  const { render, settings } = requireWeb(bundle);
  for (const mapId of ['classic40', 'quick28']) {
    const seats = [0, 1].map(i => ({ seatIndex: i, userId: String(i), nickname: '很长的测试昵称' + i,
      avatarId: 'a01', isBot: false, isHost: i === 0, connected: true, ready: true }));
    let s = createMonopoly(seats, { mapId, freeParkingPot: true });
    const lobby = settings(s.config);
    assert(lobby.includes('2–4 人') && lobby.includes('进阶') && lobby.includes('启用街心花园奖池'));
    assert(lobby.includes('速战 · ' + s.maxRounds + ' 回合'));
    s.players[0].pos = 1;
    s.players[1].cash = 15;
    s.phase = 'buy';
    s = applyMonopoly(s, 0, { type: 'decline_buy' });
    const html = render(projectMonopoly(s, 1));
    assert.equal((html.match(/class="mono-tile cursor-pointer/g) ?? []).length, s.tiles.length);
    for (const text of ['地产拍卖', '现金不够', '轮到你出价', '花园奖池', '跟随棋子', '很长的测试昵称1']) assert(html.includes(text), text);
    assert.equal(html.includes('银行剩余'), mapId === 'classic40');
    console.log(mapId + ' lobby, board and auction markup OK');
  }
} finally {
  rmSync(output, { recursive: true, force: true });
}
