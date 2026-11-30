import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyMonopoly, createMonopoly, projectMonopoly, monoGetMap, monoReach } from '../../packages/shared/dist/index.js';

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
      export const render = view => renderToStaticMarkup(createElement(MonoGameView, { view, room: {}, mySeatIndex: view.viewer }));
      export const settings = config => renderToStaticMarkup(createElement(MonoSettings, { config }));
    ` },
    jsx: 'automatic', loader: { '.css': 'empty' }, define: { 'process.env.NODE_ENV': '"production"' },
    banner: { js: "const localStorage = { getItem() { return '1' } };" },
    bundle: true, platform: 'node', format: 'cjs', outfile: bundle,
  });
  const { render, settings } = requireWeb(bundle);
  for (const mapId of ['nanjing', 'greece', 'classic40', 'quick28']) {
    const seats = [0, 1].map(i => ({ seatIndex: i, userId: String(i), nickname: '很长的测试昵称' + i,
      avatarId: 'a01', isBot: false, isHost: i === 0, connected: true, ready: true }));
    let s = createMonopoly(seats, { mapId, freeParkingPot: true });
    const lobby = settings(s.config);
    const map = monoGetMap(mapId);
    assert(lobby.includes('2–4 人'));
    for (const label of ['南京', '希腊', '经典环线 · 原版规则']) assert(lobby.includes(label));
    for (const cash of [1000, 1500, 2000, 2500, 3000]) assert(lobby.includes(map.currency + cash));
    assert.equal((lobby.match(/<svg[^>]*viewBox="-0.4 -0.4/g) ?? []).length, 1);
    if (map.shape === 'network') {
      const fork = map.nodes.find(n => n.next.length > 1);
      s.players[0].pos = fork.index;
      s = applyMonopoly(s, 0, { type: 'roll' }, () => 0);
      assert.equal(s.phase, 'route');
      const html = render(projectMonopoly(s, 0));
      const routes = monoReach(map, fork.index, 2);
      for (const r of routes) assert(html.includes('候选落点 · ' + map.nodes[r.to].name));
      for (const region of map.regions) assert(html.includes(region.name));
      assert(html.includes('选一条路走') && !html.includes('mono-center-plaza'));
      assert(!html.includes('$'));
      assert.equal((html.match(/data-candidate="true"/g) ?? []).length, routes.length);
      assert.equal((html.split('class="mono-map-backdrop"')[1].split('</svg>')[0].match(/data-route-edge=/g) ?? []).length, map.nodes.reduce((sum, n) => sum + n.next.length, 0));
    }
    s.players[0].pos = map.nodes.find(n => n.kind === 'property').index;
    s.players[1].cash = 15;
    s.phase = 'buy';
    s = applyMonopoly(s, 0, { type: 'decline_buy' });
    const html = render(projectMonopoly(s, 1));
    assert.equal((html.match(/class="mono-tile cursor-pointer/g) ?? []).length, s.tiles.length);
    for (const text of ['地产拍卖', '现金不够', '轮到你出价', '跟随棋子', '很长的测试昵称1']) assert(html.includes(text), text);
    console.log(mapId + ' lobby, board and action controls OK');
  }
} finally {
  rmSync(output, { recursive: true, force: true });
}
