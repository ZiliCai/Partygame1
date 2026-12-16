import { actorName, best, clamp, finish, log, one, option, range, shuffle, storyEngine } from './engine.js';
import type { StoryState } from './types.js';

const supplies = ['粮食', '灯油', '塔身', '士气'];
const jobs = ['冰钓', '采油', '加固', '照料'];
const vows = ['炊事员', '点灯人', '守塔工', '报务员'];
type Delta = [number, number, number, number];
type Plan = [string, Delta];
interface Crisis { name: string; text: string; plans: [Plan, Plan] }
const storms: Crisis[] = [
  {
    name: '没有回音的求救',
    text: '海面上闪了三下短光。有人想借灯塔找回家的方向，也可能只是被浪卷起的冰。',
    plans: [['照亮整片海湾', [0, -3, 0, 1]], ['留一半光给自己', [0, 0, 0, -2]]],
  },
  {
    name: '最后一箱橘子',
    text: '窗外已经四十天没有日出。有人在舱底找到一箱橘子，每个人都记得去年剥开它的味道。',
    plans: [['今晚一起分', [0, 0, -2, 2]], ['留下换零件', [-2, 0, 2, -1]]],
  },
  {
    name: '敲窗的海鸟',
    text: '成群的海鸟围着灯盘打转。羽毛在通风管里越积越厚，大家得决定怎么把它们引走。',
    plans: [['在背风处撒粮', [-2, 0, 0, 1]], ['关停暖气检修', [0, 0, -2, -1]]],
  },
  {
    name: '穿过冰缝的脚印',
    text: '脚印从补给站一直通往冰缝，最末一枚朝着灯塔。无线电接通后只传来一声狗叫。',
    plans: [['出动雪橇', [-1, -2, 0, 2]], ['天亮再找', [0, 0, 0, -2]]],
  },
  {
    name: '灯室结霜',
    text: '值班表上多了一行字。「我把指针拨快了。这样天亮就能来得早一点。」玻璃外壳被冻住了。',
    plans: [['围炉化冰', [0, -2, 0, 0]], ['轮班手摇灯架', [0, 0, -1, -1]]],
  },
  {
    name: '旧船长的礼物',
    text: '退役的拖船漂到了岸边，船舱里堆着干粮。拆掉龙骨能修好灯架，却要在海上多留一夜。',
    plans: [['只取走干粮', [3, 0, -3, 0]], ['拆下整根龙骨', [-2, -1, 2, 0]]],
  },
  {
    name: '无人值守的广播',
    text: '一首合唱曲从旧频道里传来。唱到第二段时，供电的皮带开始打滑。谁都不想按下停止键。',
    plans: [['开备用发电机', [0, -3, 0, 2]], ['切回气象频道', [0, 0, 0, -1]]],
  },
  {
    name: '白夜中的裂痕',
    text: '灯塔地基发出沉闷的响声。裂痕下方是储油窖，上方是最后一间能看见极光的宿舍。',
    plans: [['先搬油桶', [0, 1, -3, 0]], ['先保住宿舍', [0, -3, 1, 0]]],
  },
  {
    name: '漂来的小屋',
    text: '浮冰上有座完整的木屋，餐桌旁甚至还挂着一顶小帽子。要把它当作家，还是当作材料？',
    plans: [['接进避风港', [-2, -1, 0, 1]], ['取材修缮', [0, 0, 2, -2]]],
  },
  {
    name: '与船队说好的时间',
    text: '日历被风吹走了一页。今天本该是破冰船回信的日子。海平面上，除了雪什么也没有。',
    plans: [['点灯继续等', [0, -2, 0, 0]], ['沿岸搜索补给', [1, 0, -1, -2]]],
  },
];
const deltaText = (delta: Delta) => supplies.flatMap((name, j) => delta[j] ? [name + (delta[j] > 0 ? ' +' : ' ') + delta[j]] : []).join(' · ');
interface Keeper { vow: number; work: number[]; leaks: number; clear: boolean }
interface Winter {
  crew: Keeper[]; crises: Crisis[]; stores: number[]; caps: number[]; use: number[]; captain: number;
  trail: number[][]; checked: number[]; shift: number; trace: number[]; report: string;
}
export interface BeaconBoard {
  stores: number[]; caps: number[]; use: number[]; names: string[]; jobs: string[];
  captain: number; trail: number[][]; cleared: number[]; exposed: number | null;
  shift: number; crisis: Crisis; report: string; trace: number[];
  vow: { id: number; name: string; progress: number; leaks: number; isolated: boolean } | null;
}
function tally(s: StoryState<Winter>, keys: string[]) {
  const order = range(keys.length).map((j) => keys[(j + s.data.captain) % keys.length]);
  return order.map((k) => ({ key: k, votes: keys.filter((x) => x === k).length })).sort((a, b) => b.votes - a.votes)[0];
}
function live(d: Winter) {
  return d.stores[2] > 0 && d.stores[3] > 0;
}
function endNight(s: StoryState<Winter>) {
  const d = s.data;
  if (!live(d) || s.round >= 6) {
    const saved = live(d);
    const title = saved ? '破冰船上的汽笛' : d.stores[2] <= 0 ? '海平面上的最后一道光' : '没有人再去换班';
    const text = saved ? '第七个清晨，汽笛划破了极夜。第一位下船的水手摘下帽子说，昨晚所有人都看见了灯。'
      : '撤离令在午夜生效。雪地只留下一道长长的橇痕。很多年后，海图上这里仍标着一颗星。';
    finish(s, title, text, d.crew.map((p, i) => actorName(s, i) + ' · ' + (p.vow === 4 ? '离岸者，暗耗 ' + p.leaks + ' 次' :
      vows[p.vow] + '，履约 ' + p.work[p.vow] + ' / 3 次')),
      d.crew.map((p) => {
        const progress = p.vow === 4 ? p.leaks : p.work[p.vow];
        const win = p.vow === 4 ? !saved : saved && progress >= 3;
        const aid = p.work.reduce((n, x) => n + x, 0);
        return { win, score: (win ? 10 : 0) + progress, major: aid, minor: progress };
      }));
    return;
  }
  s.round++;
  s.phase = 'shift';
  d.captain = (d.captain + 1) % d.crew.length;
  d.trace = [];
  d.shift = 1;
}
export const beaconEngine = storyEngine<Winter, BeaconBoard>({
  id: 'beacon', min: 2, max: 5, firstPhase: 'shift',
  beginner: (d, i) => d.crew[i].vow !== 4,
  start(n, challenge, rng) {
    const hidden = n >= 3 && rng() < 0.75 ? one(range(n), rng) : -1;
    const initialBonus = (n === 2 ? -1 : n === 3 ? 1 : 0) - Number(challenge);
    const promises = shuffle([0, 1, 2, 3, one(range(4), rng)], rng);
    return {
      crew: range(n).map((i) => ({ vow: hidden === i ? 4 : promises[i], work: [0, 0, 0, 0], leaks: 0, clear: false })),
      crises: shuffle(storms, rng).slice(0, 6), stores: [n + 2, 4, 5, 5].map((x) => x + initialBonus),
      use: [n, Math.ceil(n / 2) + 1, Math.ceil(n / 2), n >= 4 ? 2 : 1], caps: [n * 2 + 3, 9, 10, 10],
      captain: one(range(n), rng), trail: [], checked: [], shift: 1, trace: [], report: '',
    };
  },
  options(s, i) {
    const d = s.data, p = d.crew[i];
    if (s.phase === 'crisis') return d.crises[s.round - 1].plans.map(([name, delta], j) => option(String(j), name, deltaText(delta)));
    if (s.phase === 'audit') return [
      option('pass', '暂不查验', '不够半数以上同意就不查。'),
      ...d.crew.flatMap((_, j) => j === i || d.checked.includes(j) ? [] : [
        option(String(j), '查 ' + (j + 1) + ' 号', actorName(s, j) + ' · 查错士气 −1，查中封锁暗耗。'),
      ]),
    ];
    const actions = jobs.map((name, j) => option(String(j), name, supplies[j] + ' +2，同班重复的人各 +1。' + (p.vow === j ? '履约 +1。' : '')));
    if (p.vow === 4 && !p.clear && p.leaks < 3) actions.push(
      option('4', '藏起粮箱', '粮食 −2，会留下两人的脚印。'), option('5', '放空油桶', '灯油 −2，会留下两人的脚印。'));
    return actions;
  },

  scene(s, i) {
    const d = s.data, p = i !== null ? d.crew[i] : null;
    const crisis = d.crises[s.round - 1], audit = s.phase === 'audit', vote = s.phase === 'crisis';
    return {
      heading: '极夜 ' + s.round + ' / 6 · ' + (audit ? '查验日' : vote ? '议事' : '第 ' + d.shift + ' 班'),
      excerpt: crisis.name + ' · ' + crisis.text,
      prompt: audit ? '过半数同意才公开身份。比对脚印，查错会损失 1 士气。'
        : vote ? '先处理危机，再扣除每夜消耗。票数相同时听值班长的。'
        : '两班后表决。留够粮油，每短 1 份就损失 2 士气或塔身。',
      body: {
        stores: d.stores, use: d.use, caps: d.caps, names: supplies, jobs, captain: d.captain, trail: d.trail,
        cleared: d.checked.filter((j) => d.crew[j].vow !== 4), exposed: d.checked.find((j) => d.crew[j].vow === 4) ?? null,
        shift: d.shift, crisis, report: d.report, trace: d.trace,
        vow: p ? { id: p.vow, name: vows[p.vow] ?? '离岸者', progress: p.work[p.vow] ?? p.leaks, leaks: p.leaks, isolated: p.clear } : null,
      },
    };
  },
  resolve(s, picks, rng) {
    const d = s.data;
    if (s.phase === 'shift') {
      const delta: Delta = [0, 0, 0, 0];
      picks.forEach((k, i) => {
        const a = Number(k), p = d.crew[i];
        if (a < 4) {
          delta[a] += picks.indexOf(k) === i ? 2 : 1;
          p.work[a]++;
        } else {
          p.leaks++;
          delta[a - 4] -= 2;
          const pair = [i, one(range(picks.length).filter((j) => j !== i), rng)].sort((x, y) => x - y);
          d.trail.push(pair);
          log(s, supplies[a - 4] + '少了两份。仓门有 ' + pair.map((j) => j + 1).join(' 和 ') + ' 号的脚印。');
        }
      });
      d.trace = delta;
      d.stores = d.stores.map((x, j) => Math.min(d.caps[j], x + delta[j]));
      log(s, '第 ' + d.shift + ' 班 · ' + (deltaText(delta) || '物资未变'));
      if (d.shift === 1) d.shift++; else s.phase = 'crisis';
      return;
    }
    const { key, votes } = tally(s, picks);
    if (s.phase === 'audit') {
      if (key !== 'pass' && votes * 2 > picks.length) {
        const j = Number(key), p = d.crew[j];
        p.clear = true;
        d.checked.push(j);
        if (p.vow !== 4) d.stores[3]--;
        log(s, '查验 ' + actorName(s, j) + (p.vow === 4 ? ' · 的确是离岸者，已交回仓库钥匙。' : ' · 守塔人无辜，士气 −1。'));
      } else log(s, '没有形成过半数，暂缓查验。');
      endNight(s);
      return;
    }
    const [name, delta] = d.crises[s.round - 1].plans[Number(key)];
    const updated = d.stores.map((x, j) => x + delta[j] - d.use[j]);
    const hungry = Math.max(0, -updated[0]), cold = Math.max(0, -updated[1]);
    updated[3] -= hungry * 2;
    updated[2] -= cold * 2;
    d.stores = updated.map((x, j) => clamp(x, 0, d.caps[j]));
    d.report = '第 ' + s.round + ' 夜 · ' + name + '（' + votes + ' 票）' + (hungry ? '，缺粮损 ' + hungry * 2 + ' 士气' : '')
      + (cold ? '，缺油损 ' + cold * 2 + ' 塔身' : '') + (!hungry && !cold ? '，粮油充足' : '');
    log(s, d.report);
    if (live(d) && [2, 4].includes(s.round) && picks.length >= 3 && !d.crew.some((p) => p.clear && p.vow === 4)) {
      s.phase = 'audit';
    } else endNight(s);
  },
  bot(v, level, rng) {
    const b = v.body, w = b.vow!, traitor = w.id === 4, hard = level === 'hard';
    if (v.phase === 'audit') {
      if (!b.trail.length) return 'pass';
      return best(v.choices, (c) => c.key === 'pass' ? 0.4 : b.trail.filter((a) => a.includes(Number(c.key))).length + rng() * 0.3, rng).key;
    }
    if (v.phase === 'crisis') {
      return best(v.choices, (c) => {
        const stock = b.stores.map((x, j) => x + b.crisis.plans[Number(c.key)][1][j] - b.use[j]);
        const value = stock.reduce((sum, x, j) => sum + Math.min(x, 3) + Math.min(0, x - Number(j >= 2)) * 3, 0);
        return (traitor ? -value : value) + rng() * (hard ? 0.2 : 3);
      }, rng).key;
    }
    return best(v.choices, (c) => {
      const j = Number(c.key);
      if (j >= 4) return (b.stores[j - 4] <= b.use[j - 4] + 1 || v.round >= 4 ? 5 : 0) + rng();
      const reserve = b.stores[j] - b.use[j] - Number(j >= 2);
      if (traitor) return reserve * 0.5 + rng();
      const assigned = (v.me! + v.round + b.shift) % 4;
      const oath = w.id === j && w.progress < 3 ? (v.round >= 5 ? 5 : 1.8) : 0;
      const cost = hard ? Math.min(...b.crisis.plans.map((a) => -a[1][j])) : 0;
      return -reserve + oath + cost + (assigned === j ? 1.6 : 0) + rng() * (hard ? 1.8 : 4);
    }, rng).key;
  },
});
