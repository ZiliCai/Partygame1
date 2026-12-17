import { actorName, best, finish, log, one, option, range, shuffle, storyEngine } from './engine.js';
import { ARCHIVE_FILES, ARCHIVE_OPTIONS, caseName, consistentCases, countMatches, enumerateCases } from './evidence.js';
import type { CaseAttempt, Dossier, Predicate, Testimony } from './evidence.js';
import type { Random, StoryState } from './types.js';

const motives = [
  '琴键里夹着一张字条。调律师把缺页改成了四小节休止，想让观众听见老琴最后的余音。',
  '女高音把谱页折成了一只纸鹤。那一晚本该是搭档的首演，留白的位置始终没有人能替。',
  '编舞师在谱页背面画了一列脚印。那是首演时因停电而没能跳完的最后一支舞。',
  '收藏家打开皮箱，里面是二十年前的草稿。最后一页的笔迹，果然与故人的手稿完全吻合。',
  '摄影师把谱页放回冲洗盘。逆光下，藏在纸里的作曲者署名终于浮现。',
];
/** Eight binary tests uniquely label the 5 x 5 x 4 cases. A public anchor and
 * seven cross-field relations form a connected tree. No solution is sent to the clients. */
export function makeDossiers(answer: number[], rng: Random): Dossier[] {
  const axes = ARCHIVE_OPTIONS.map((values, field) => {
    const order = shuffle(range(values.length), rng);
    const masks = field === 2 ? [[0, 1], [0, 2]] : [[0, 1, 2], [0, 3, 4], [1, 3]];
    return shuffle(masks.map((m) => ({ field, group: m.map((j) => order[j]).sort() })), rng);
  });
  const root = one([0, 1, 2], rng);
  const anchor = axes[root].pop()!;
  const ok = (p: Predicate) => p.group.includes(answer[p.field]);
  const affirmed = ok(anchor) ? anchor : {
    field: root, group: range(ARCHIVE_OPTIONS[root].length).filter((x) => !anchor.group.includes(x)),
  };
  const known = [affirmed];
  const links: Testimony[] = [];
  while (known.length < 8) {
    const field = one(range(3).filter((j) => axes[j].length && known.some((p) => p.field !== j)), rng);
    const a = one(known.filter((p) => p.field !== field), rng);
    const b = axes[field].pop()!;
    links.push({ a, b, same: ok(a) === ok(b) });
    known.push(b);
  }
  const notes = shuffle(links, rng);
  const files: Dossier[] = [{ id: 0, details: [{ a: affirmed, b: null, same: true }] }];
  for (const j of range(6)) files.push({ id: j + 1, details: [notes[j]] });
  files[1 + Math.floor(6 * rng())].details.push(notes[6]);
  return files;
}
interface Investigation {
  caseId: number;
  answer: number[]; files: Dossier[]; owned: number[][]; mistakes: number[]; reports: string[]; limit: number;
  cooling: boolean[]; past: string[][];
}
export interface ArchiveBoard {
  caseId: number;
  sources: number[][]; files: Dossier[]; report: string; cooling: boolean; limit: number;
  past: CaseAttempt[]; outlines: { size: number; fields: number[] }[];
}
function exchanges(owned: number[][], i: number, j: number) {
  return owned[j].filter((id) => !owned[i].includes(id)).sort((a, b) => a - b);
}
const guess = (key: string) => key.split(':').slice(1).map(Number);
function matches(d: Investigation, key: string) {
  return countMatches(d.answer, guess(key));
}
function closeCase(s: StoryState<Investigation>, keys: string[]) {
  const d = s.data, points = keys.map((k) => k.startsWith('solve:') ? matches(d, k) : 0);
  const detectives = points.flatMap((x, i) => x === 3 ? [actorName(s, i)] : []);
  finish(s, detectives.length ? '最后一页的签名' : '无声的返场',
    (detectives.length ? detectives.join('、') + '找回了乐谱。' : '天快亮时，一封匿名信送到了前台。') + motives[d.answer[0]],
    ['真相 · ' + caseName(d.answer), ...keys.map((key, i) => actorName(s, i) + ' · ' + (key.startsWith('solve:') ? caseName(guess(key)) : '还在调查'))],
    points.map((x, i) => ({ win: x === 3, score: x === 3 ? 20 + d.limit - s.round : x * 4, major: d.owned[i].length, minor: x })));
}
export const archiveEngine = storyEngine<Investigation, ArchiveBoard>({
  id: 'archive', min: 1, max: 8, firstPhase: 'research', randomMoveRate: 0,
  start(n, challenge, rng) {
    const answer = ARCHIVE_OPTIONS.map((a) => one(range(a.length), rng));
    const files = makeDossiers(answer, rng);
    return {
      caseId: Math.floor(rng() * 1e12), answer, files, owned: range(n).map(() => challenge ? [0, 1 + one(range(6), rng)] : [0]), reports: range(n).map(() => ''),
      mistakes: range(n).map(() => 0), limit: challenge ? 6 : 8, cooling: range(n).map(() => false), past: range(n).map(() => []),
    };
  },
  options(s, i) {
    const d = s.data, last = s.round === d.limit, frozen = d.cooling[i] && !last;
    const opts = last ? [] : d.files.flatMap((file) => d.owned[i].includes(file.id) ? [] : [
      option('file:' + file.id, ARCHIVE_FILES[file.id], '取得 ' + file.details.length + ' 条证词，内容仅自己可见。', '调档'),
    ]);
    if (!last && !frozen) {
      for (const j of range(d.owned.length)) {
        const get = exchanges(d.owned, i, j).slice(0, 2), give = exchanges(d.owned, j, i)[0];
        if (get.length && give !== undefined) opts.push(option('swap:' + j, actorName(s, j), '获得' + get.map((k) => '「' + ARCHIVE_FILES[k] + '」').join('、') + '，分享「' + ARCHIVE_FILES[give] + '」。', '交换'));
      }
    }
    if (frozen && !opts.length) opts.push(option('wait', '重新核对', '整理已有笔录，下轮才能再次作答。', '调档'));
    if (s.round >= 2 && !frozen) {
      for (const a of enumerateCases()) {
        const key = 'solve:' + a.join(':');
        if (!d.past[i].includes(key)) opts.push(option(key, ARCHIVE_OPTIONS[2][a[2]], caseName(a), '结案', ARCHIVE_OPTIONS[0][a[0]], ARCHIVE_OPTIONS[1][a[1]]));
      }
    }
    return opts;
  },
  scene(s, i) {
    const d = s.data;
    return {
      heading: '舞会调查 · ' + s.round + ' / ' + d.limit,
      excerpt: s.round === 1 ? '零点整，钢琴停在一个没有落下的和弦上。琴架上只剩撕痕，五位来宾却都说没碰过这份乐谱。'
        : s.round === d.limit ? '剧院就要开门了。写下拿谱人、地点和时刻，这是最后一次指认机会。'
        : '每份口供都可靠。标着「同真或同假」的两句话可以同时为假，别急着把它们都当成事实。',
      prompt: s.round === d.limit ? '必须提交三项推断。所有人同时揭晓，答对都赢。'
        : i !== null && d.cooling[i] ? '上轮误判，这轮只能调档。末轮不受限。'
        : '选一份档案，或打开推理本核对组合。第二轮起可以提前结案。',
      body: {
        caseId: d.caseId, sources: d.owned.map((ids) => ids.slice().sort()), files: i === null ? [d.files[0]] : d.owned[i].map((j) => d.files[j]),
        report: i === null ? '' : d.reports[i], limit: d.limit, past: i === null ? [] : d.past[i].map((key) => ({ answer: guess(key), hits: matches(d, key) })),
        cooling: i !== null && d.cooling[i],
        outlines: d.files.map((f) => ({ size: f.details.length, fields: [...new Set(f.details.flatMap((t) => t.b ? [t.a.field, t.b.field] : [t.a.field]))] })),
      },
    };
  },

  resolve(s, picks) {
    const d = s.data, prior = d.owned.map((a) => a.slice());
    const add = (i: number, items: number[]) => { d.owned[i] = [...new Set([...d.owned[i], ...items])]; };
    const summaries: string[] = [];
    for (const [i, key] of picks.entries()) {
      const [op, x] = key.split(':');
      d.cooling[i] = false;
      if (op === 'solve') {
        const right = matches(d, key);
        d.reports[i] = '提交的三项中有 ' + right + ' 项正确。';
        d.past[i].push(key);
        if (right !== 3) { d.cooling[i] = true; d.mistakes[i]++; }
        summaries.push(actorName(s, i) + '提交推断');
      } else if (op === 'file') {
        add(i, [Number(x)]);
        d.reports[i] = '已收入「' + ARCHIVE_FILES[Number(x)] + '」。';
        summaries.push(actorName(s, i) + '调阅 ' + x + ' 卷');
      } else if (op === 'swap') {
        const j = Number(x), incoming = exchanges(prior, i, j).slice(0, 2);
        add(i, incoming);
        add(j, exchanges(prior, j, i).slice(0, 1));
        d.reports[i] = '交换收到' + incoming.map((k) => '「' + ARCHIVE_FILES[k] + '」').join('、') + '。';
        summaries.push(actorName(s, i) + '与' + actorName(s, j) + '交换');
      } else d.reports[i] = '重新核对完毕，现在可以再次提交。';
    }
    log(s, '第 ' + s.round + ' 轮 · ' + summaries.join('，'));
    if (s.round === d.limit || picks.some((k) => k.startsWith('solve:') && matches(d, k) === 3)) closeCase(s, picks);
    else s.round++;
  },
  bot(v, level, rng) {
    const b = v.body;
    const candidates = consistentCases(b.files, b.past).map((a) => 'solve:' + a.join(':'));
    const canClose = v.choices.some((c) => c.key.startsWith('solve:'));
    const info = v.choices.filter((c) => !c.key.startsWith('solve:'));
    if (level === 'easy' && info.length && (b.files.length < 5 || candidates.length > 4)) return one(info, rng).key;
    const race = b.sources.some((hand, i) => i !== v.me && hand.length >= 4);
    const threshold = level === 'hard' ? (race ? (b.sources.length > 3 ? 3 : 2) : 1) : level === 'normal' ? 4 : 5;
    if (canClose && (candidates.length <= threshold || !info.length)) return one(candidates, rng);
    const coverage = b.files.flatMap((f) => f.details.flatMap((t) => t.b ? [t.a.field, t.b.field] : [t.a.field]));
    const value = (id: number) => b.outlines[id].size + b.outlines[id].fields.reduce((w, f) => w + 0.5 / (coverage.filter((a) => a === f).length + 1), 0);
    return best(info, (c) => {
      const [op, key] = c.key.split(':');
      if (op === 'wait') return 0;
      const worth = op === 'file' ? value(Number(key)) : exchanges(b.sources, v.me!, Number(key)).slice(0, 2).reduce((w, id) => w + value(id), -0.15);
      return worth + rng() * (level === 'hard' ? 0.14 : 2);
    }, rng).key;
  },
});
