import { actorName, best, finish, log, one, option, range, shuffle, storyEngine } from './engine.js';

/** The order is part of the picture encoding and the keeper's action keys. */
export const GALLERY_FEATURES = [
  { name: '颜料', values: ['朱砂', '青金'] },
  { name: '纹样', values: ['流云', '花枝'] },
  { name: '底材', values: ['绢本', '纸本'] },
  { name: '落印', values: ['月印', '星印'] },
  { name: '画框', values: ['银框', '木框'] },
] as const;
const captions = ['火树', '蓝调', '春宴', '海棠', '旧梦', '烟雨', '西风', '遗珠'];
const names = ['夜航', '回廊', '初雪', '秘园'];
const title = (a: number) => captions[a % 8] + '·' + names[a >> 3];
const bit = (a: number, f: number) => (a >> f) & 1;
const distance = (a: number, b: number) => GALLERY_FEATURES.reduce((n, _, f) => n + Number(bit(a, f) !== bit(b, f)), 0);
interface Check { id: number; match: number | null }
interface Expose { field: number; value: number; label: string }
interface Gallery {
  keeper: number; thief: number; secret: number;
  walls: number[][]; checks: Check[][]; clues: Expose[]; recent: number[]; scans: number;
}
interface Picture { id: number; owner: number; title: string; traits: string[]; fits: boolean }
export interface GalleryBoard {
  pictures: Picture[]; keeper: number; clues: Expose[]; checks: Check[]; recent: number[]; scans: number;
  role: '修复师' | '取色人' | '鉴藏家' | null;
  secret: number | null;
}
function paint(a: number, owner: number, clues: Expose[]): Picture {
  return { id: a, owner, title: title(a), traits: GALLERY_FEATURES.map((t, f) => t.values[bit(a, f)]),
    fits: clues.every(({ field, value }) => bit(a, field) === value) };
}
function expose(a: number, field: number): Expose {
  const value = bit(a, field);
  const feature = GALLERY_FEATURES[field];
  return { field, value, label: feature.name + ' · ' + feature.values[value] };
}
export const galleryEngine = storyEngine<Gallery, GalleryBoard>({
  id: 'gallery', min: 4, max: 12, firstPhase: 'fade',
  beginner: (d, i) => i !== d.keeper && i !== d.thief,
  start(n, challenge, rng) {
    const [keeper, thief] = shuffle(range(n), rng);
    const pool = shuffle(range(32), rng);
    return {
      keeper, thief, secret: -1, walls: range(n).map((i) => i === keeper ? [] : pool.splice(0, 2)),
      checks: range(n).map(() => []), clues: [], recent: [], scans: (n >= 10 ? 3 : 2) - Number(challenge),
    };
  },
  actors(s) {
    const { keeper, thief } = s.data;
    if (s.phase === 'fade') return [thief];
    return range(s.players.length).filter((i) => s.phase === 'scan' || i !== keeper);
  },
  options(s, i) {
    const d = s.data;
    if (s.phase === 'fade') return d.walls[i].map((a) => option(String(a), title(a), paint(a, i, []).traits.join(' · ')));
    if (i === d.keeper) {
      return range(GALLERY_FEATURES.length).filter((f) => !d.clues.some((x) => x.field === f)).map((f) => {
        const clue = expose(d.secret, f);
        const left = d.walls.flat().filter((a) => paint(a, -1, [...d.clues, clue]).fits).length;
        return option(String(f), clue.label, '公开后有 ' + left + ' 幅画相符。');
      });
    }
    const vote = s.phase === 'vote';
    return d.walls.flatMap((wall, j) => j === i && i !== d.thief ? [] : wall.flatMap((a) => {
      const p = paint(a, j, d.clues);
      if (vote && !p.fits) return [];
      return [option(String(a), p.title, p.traits.join(' · '), (j + 1) + ' 号 · ' + actorName(s, j))];
    }));
  },
  scene(s, i) {
    const { keeper, thief, secret, walls, clues, checks, scans, recent } = s.data;
    const role = i === null ? null : i === keeper ? '修复师' : i === thief ? '取色人' : '鉴藏家';
    return {
      heading: s.phase === 'fade' ? '熄灯前的三秒' : s.phase === 'vote' ? '闭馆 · 最后的指认' : '显影 ' + s.round + ' / ' + scans,
      excerpt: s.phase === 'fade' ? '灯再亮时，孔雀变成了白纸。有人把偷来的颜色藏进了自己的画里。'
        : s.phase === 'vote' ? '画廊的铁门缓缓落下。只有唯一最高票的作品会被开框，平票就让取色人溜走了。'
        : '修复灯只能照亮一种特征。每人点一幅画送检，碰上取色人动过手脚的画，只能看见墨迹。',
      prompt: s.phase === 'fade' ? (i === thief ? '选一幅自己的画藏色。特征越常见，越能混淆视听。' : '取色人正秘密藏色，先熟悉展墙。')
        : s.phase === 'vote' ? (i === keeper ? '只能用显影提示，等鉴藏家们投票。' : i === thief ? '投给另一幅相符的画，制造平票也算赢。' : '对照显影与私检，指认藏色的画。')
        : i === keeper ? '你看见了真迹。选一个特征公开，不能直接透露画名。'
        : i === thief ? '挑一幅画泼墨，阻止本轮对这幅画的私检。' : '点展墙送检，只有你能看到吻合的特征数。',
      body: {
        pictures: walls.flatMap((w, j) => w.map((a) => paint(a, j, clues))), keeper, clues, recent, scans,
        checks: i === null ? [] : checks[i], role,
        secret: (i === keeper || i === thief || s.ending) && secret >= 0 ? secret : null,
      },
    };
  },
  resolve(s, picks) {
    const d = s.data;
    if (s.phase === 'fade') {
      d.secret = Number(picks[d.thief]);
      s.phase = 'scan';
      log(s, '孔雀失去了颜色，修复师点亮了第一盏灯。');
      return;
    }
    if (s.phase === 'scan') {
      const clue = expose(d.secret, Number(picks[d.keeper]));
      d.clues.push(clue);
      const blot = Number(picks[d.thief]);
      d.recent = picks.map((k, i) => i === d.keeper ? -1 : Number(k));
      d.recent.forEach((id, i) => {
        if (i !== d.keeper && i !== d.thief) d.checks[i].push({ id, match: id === blot ? null : 5 - distance(id, d.secret) });
      });
      log(s, '显影 ' + s.round + ' · ' + clue.label + '。' + d.recent.map((a, i) => a < 0 ? '' : (i + 1) + '号查「' + title(a) + '」').filter(Boolean).join('，'));
      if (s.round >= d.scans) s.phase = 'vote';
      else s.round++;
      return;
    }
    const tally = d.walls.flat().map((id) => ({ id, votes: picks.filter((key) => key === String(id)).length }))
      .sort((a, b) => b.votes - a.votes);
    const tie = tally[0].votes === tally[1].votes;
    const caught = !tie && tally[0].id === d.secret;
    const votes = picks.map((k, i) => k ? actorName(s, i) + ' → ' + title(Number(k)) : '').filter(Boolean);
    log(s, votes.join('，'));
    finish(s, caught ? '孔雀重新开屏' : '一只白孔雀',
      '取色人 ' + actorName(s, d.thief) + ' 把颜色藏在「' + title(d.secret) + '」。' +
      (caught ? '玻璃下流出一道蓝光，顺着地板跳回了孔雀的尾羽。' : (tie ? '票数相同，画框没有打开。' : '大家打开了错误的画框。') + '次日清晨，海港出现了一艘孔雀蓝的小船。'),
      tally.filter((t) => t.votes).map((t) => title(t.id) + ' · ' + t.votes + ' 票').concat(votes),
      s.players.map((_, i) => {
        const win = caught !== (i === d.thief);
        const right = Number(picks[i] === String(d.secret));
        return { win, score: (win ? 5 : 0) + right, major: right, minor: d.checks[i].filter((c) => c.match !== null).length };
      }));
  },
  bot(v, level, rng) {
    const b = v.body;
    const candidates = b.pictures.filter((p) => p.fits && p.owner !== v.me &&
      (level !== 'hard' || b.checks.every((c) => c.match === null || 5 - distance(c.id, p.id) === c.match)));
    if (v.phase === 'fade') {
      return best(v.choices, (o) => b.pictures.filter((p) => distance(Number(o.key), p.id) <= 2).length, rng).key;
    }
    if (b.role === '修复师') {
      return best(v.choices, (o) => -b.pictures.filter((p) => p.fits && bit(p.id, Number(o.key)) === bit(b.secret!, Number(o.key))).length + rng() * (level === 'hard' ? 0.5 : 4), rng).key;
    }
    if (b.role === '取色人') {
      if (v.phase === 'scan' && rng() < 0.5) return String(b.secret);
      return best(v.choices, (o) => Number(o.key) === b.secret ? -10 : -distance(Number(o.key), b.secret!) + b.recent.filter((n) => n === Number(o.key)).length, rng).key;
    }
    if (v.phase === 'vote') return String(one(candidates, rng).id);
    return best(v.choices, (o) => {
      const id = Number(o.key);
      const chance = candidates.some((p) => p.id === id) ? 2 : 0;
      const info = new Set(candidates.map((p) => distance(id, p.id))).size;
      return (level === 'hard' ? info + chance * 0.5 : chance) - Number(b.checks.some((c) => c.id === id)) * 2 + rng();
    }, rng).key;
  },
});
