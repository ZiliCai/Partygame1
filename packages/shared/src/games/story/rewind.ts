import { actorName, best, clamp, finish, log, one, option, range, shuffle, storyEngine } from './engine.js';
import type { StoryState } from './types.js';

const places = ['钟楼', '码头', '剧场', '车站'];
const people = ['邮差', '领航员', '琴师', '修表匠'];
const causes = [
  ['重锤', '任一处压力达到 4', '钟摆需要最后一次重击，才能将城市拨回原位。'],
  ['双响', '至少两处压力达到 3', '两座相距最远的钟，正试图敲出同一声响。'],
  ['涨潮', '四处压力总和达到 8', '每一个人的片刻迟疑，汇在一起就成了逆行的潮水。'],
  ['断弦', '最高与最低压力相差至少 3', '城市的两端绷成一根弦，只差一点就会断开。'],
];
// Each day's event, named in full so a title never reads like a blank to fill in.
const times = ['第一日 · 有人忘名', '第二日 · 倒影消失', '第三日 · 齿轮反转'];
const prose = [
  '清晨七时，报童扔来一份三天后的报纸。有人将忘记自己的名字，所在地点压力达到 2 就会触发。',
  '中午十二时，整座城的钟声少了一下。某座地标的倒影将会消失，压力达到 3 就会触发。',
  '午夜，齿轮已经开始反转。四种回拨条件中只有一种是真的。三天共触发两次，时间就会重置。',
];
const categories = [people, places, causes.map((c) => c[0])];
const effects = [
  ['人群中有个声音喊不出自己的名字。', '每个人都还记得自己是谁。'],
  ['有一处倒影从运河里消失了。', '水面上，四处灯火依旧清晰。'],
  ['钟盘裂开，逆行的齿轮开始咬合。', '最后一枚齿轮卡住了。'],
];
export function loopTrigger(day: number, key: number, p: number[], itinerary: number[]) {
  if (day === 0) return p[itinerary[key]] >= 2;
  if (day === 1) return p[key] >= 3;
  return [Math.max(...p) >= 4, p.filter((x) => x >= 3).length >= 2,
    p.reduce((x, y) => x + y, 0) >= 8, Math.max(...p) - Math.min(...p) >= 3][key];
}
interface Memory {
  loop: number; day: number; hit: boolean; pressure: number[]; text: string; inquiries: string[];
}
interface Clock {
  keeper: number; key: number[]; route: number[]; pressure: number[]; day: number; loop: number; limit: number;
  possible: number[][]; charged: boolean; wax: boolean[]; research: boolean[]; hits: number;
  trace: Memory[]; works: number[]; marks: number[];
}
export interface RewindBoard {
  keeper: number; key: number[] | null; route: number[]; pressure: number[]; day: number; loop: number; limit: number;
  possible: number[][]; charged: boolean; wax: boolean[]; research: boolean[]; hits: number; trace: Memory[];
  places: string[]; people: string[]; causes: string[][]; strength: number;
}
const chain = (arr: number[]) => arr.map((n, i) => categories[i][n]).join(' → ');
function power(n: number) { return n + 1; }
function addClock(pressure: number[], action: string, strength: number) {
  const delta = pressure.map(() => 0);
  const [key, a, b] = action.split(':');
  if (key === 'echo') { delta[Number(a)] = Math.floor(strength / 2); delta[Number(b)] = Math.ceil(strength / 2); }
  else delta[Number(a)] = strength + Number(key === 'rush');
  return delta;
}
function result(s: StoryState<Clock>, stopped: boolean, guess?: number[]) {
  const d = s.data;
  finish(s, stopped ? (guess ? '迟到的第四天' : '钟声之后') : '永远的星期三',
    (stopped ? '报童第一次送来了明天的新闻。你把三天的记录折成纸燕，放进拂晓的风里。' : '一切如旧。守钟人又一次等到了那位永远不会老去的客人。') + causes[d.key[2]][2],
    ['真实因果 · ' + chain(d.key), ...(guess ? ['追时人的判断 · ' + chain(guess)] : []),
      '守钟人 · ' + actorName(s, d.keeper), '经历 ' + d.loop + ' 轮，' + d.trace.length + ' 天'],
    d.works.map((count, i) => ({ win: stopped !== (i === d.keeper), score: count + d.marks[i] * 2, major: count, minor: d.marks[i] })));
}
export const rewindEngine = storyEngine<Clock, RewindBoard>({
  id: 'rewind', min: 2, max: 4, firstPhase: 'day',
  beginner: (d, i) => i !== d.keeper,
  start(n, challenge, rng) {
    return {
      keeper: one(range(n), rng), key: range(3).map(() => one(range(4), rng)), route: shuffle(range(4), rng),
      pressure: [2, 2, 2, 2], day: 0, loop: 1, limit: challenge ? 2 : 3, possible: range(3).map(() => range(4)),
      charged: true, wax: range(n).map(() => true), research: range(n).map(() => true), hits: 0,
      trace: [], works: range(n).map(() => 0), marks: range(n).map(() => 0),
    };
  },
  actors: (s) => range(s.players.length).filter((i) => s.phase !== 'truth' || i !== s.data.keeper),
  options(s, i) {
    const d = s.data, k = power(s.players.length);
    if (s.phase === 'truth') {
      const [a, b, c] = d.possible;
      return a.flatMap((u) => b.flatMap((l) => c.map((m) =>
        option([u, l, m].join(':'), causes[m][0], causes[m][1], people[u], places[l]))));
    }
    if (i === d.keeper) {
      const actions = places.map((p, j) => option('push:' + j, p, '给' + p + '增加 ' + k + ' 压力。', '拨针'));
      if (d.charged) actions.push(...places.map((p, j) => option('rush:' + j, p, '压力 +' + (k + 1) + '，每次循环限一次。', '逆拨')));
      for (const a of range(4)) {
        for (const b of range(4).filter((j) => j > a)) {
          actions.push(option('echo:' + a + ':' + b, places[a] + '＋' + places[b], places[a] + ' +' + Math.floor(k / 2) + '，' + places[b] + ' +' + Math.ceil(k / 2), '共振'));
        }
      }
      return actions;
    }
    const actions = places.map((p, j) => option('ease:' + j, p, '在' + p + '降低 ' + (s.players.length === 2 ? 2 : 1) + ' 压力。', '安抚'));
    if (d.wax[i]) actions.push(...places.map((p, j) => option('seal:' + j, p, '封住今天的增量，压力再减 1。每次循环限一次。', '封锁')));
    if (d.research[i]) actions.push(...d.possible[d.day].map((j) =>
      option('ask:' + j, categories[d.day][j], '验证是否为真，答案永久保留。每次循环限一次。', '调查')));
    return actions;
  },
  scene(s, i) {
    const { keeper, key, route, pressure, day, loop, limit, possible, charged, wax, research, hits, trace } = s.data;
    const truth = s.phase === 'truth';
    return {
      heading: truth ? '终局 · 还原因果' : '第 ' + loop + ' / ' + limit + ' 轮 · ' + times[day].split(' · ')[0],
      excerpt: truth ? '最后一次回拨之前，拼出完整的因果链。每一项都按多数票决定，平票从守钟人下家起顺位决定。' : prose[day],
      prompt: truth ? (i === keeper ? '等待追时人最后一次还原。' : '依次确定人物、地标和条件。三项全对才能赢。')
        : i === keeper ? '推动至少两天的事件。你的剧本只对自己可见。'
        : '阻止至少两天的事件，或收集线索留到终局还原。',
      body: { keeper, key: i === keeper ? key : null, route, pressure, day, loop, limit, possible, charged, wax, research, hits, trace,
        places, people, causes, strength: power(s.players.length) },
    };
  },

  resolve(s, picks) {
    const d = s.data, n = picks.length;
    if (s.phase === 'truth') {
      const decisions = range(n - 1).map((k) => picks[(k + d.keeper + 1) % n].split(':').map(Number));
      const guess = range(3).map((stage) => {
        const votes = decisions.map((a) => a[stage]);
        return votes.map((v) => ({ v, score: votes.filter((x) => x === v).length })).sort((a, b) => b.score - a.score)[0].v;
      });
      result(s, guess.every((x, j) => x === d.key[j]), guess);
      return;
    }
    const day = d.day, secret = d.key[day], clock = picks[d.keeper];
    const delta = addClock(d.pressure, clock, power(n));
    const reduce = range(4).map(() => 0);
    if (clock.startsWith('rush:')) d.charged = false;
    const inquiries: string[] = [];
    for (const [i, a] of picks.entries()) {
      const [move, id] = a.split(':'), j = Number(id);
      d.works[i]++;
      if (move === 'ease') reduce[j] += n === 2 ? 2 : 1;
      if (move === 'seal') {
        delta[j] = 0;
        reduce[j]++;
        d.wax[i] = false;
      }
      if (move === 'ask') {
        d.research[i] = false;
        d.possible[day] = d.possible[day].filter((x) => (x === j) === (secret === j));
        inquiries.push(categories[day][j] + (secret === j ? '已证实' : '已排除'));
      }
    }
    d.pressure = d.pressure.map((x, j) => clamp(x + delta[j] - reduce[j], 0, 6));
    const hit = loopTrigger(day, secret, d.pressure, d.route);
    d.possible[day] = d.possible[day].filter((k) => loopTrigger(day, k, d.pressure, d.route) === hit);
    if (hit) d.hits++;
    d.marks = d.marks.map((x, i) => x + Number(hit === (i === d.keeper)));
    const text = effects[day][hit ? 0 : 1];
    d.trace.push({ loop: d.loop, day, hit, pressure: d.pressure.slice(), text, inquiries });
    log(s, '循环 ' + d.loop + ' · ' + times[day] + ' · ' + text + inquiries.join('，'));
    if (day < 2) { d.day++; s.round++; return; }
    if (d.hits < 2) return result(s, true);
    if (d.loop >= d.limit) {
      s.phase = 'truth';
      log(s, '第三次钟响。追时人有最后一次还原真相的机会。');
      return;
    }
    d.loop++;
    d.day = 0;
    d.pressure.fill(2);
    d.hits = 0;
    d.charged = true;
    d.wax.fill(true);
    d.research.fill(true);
    s.round++;
    log(s, '报纸又落回门前。保留记忆，地标压力恢复为 2。');
  },
  bot(v, level, rng) {
    const b = v.body, me = v.me!, hard = level === 'hard';
    if (v.phase === 'truth') return one(v.choices, rng).key;
    const possible = b.possible[b.day];
    if (b.keeper === me) {
      const secret = b.key![b.day];
      return best(v.choices, (c) => {
        const delta = addClock(b.pressure, c.key, b.strength);
        const p = b.pressure.map((x, j) => clamp(x + delta[j], 0, 6));
        const fires = loopTrigger(b.day, secret, p, b.route);
        const plausible = possible.filter((a) => loopTrigger(b.day, a, p, b.route) === fires).length;
        const strength = b.day === 0 ? p[b.route[secret]] : b.day === 1 ? p[secret] : Math.max(...p);
        let utility = (fires ? 5 : 0) + strength * 0.6;
        if (hard) {
          utility += plausible * 1.1;
          if (b.day < 2 && c.key.startsWith('rush:')) utility -= 0.55;
          if (!b.day) utility += p[b.key![1]] * 0.8;
        }
        return utility + rng() * (hard ? 0.9 : 4);
      }, rng).key;
    }
    const assignment = (me + v.players.length - b.keeper - 1 + b.loop) % possible.length;
    const suspect = possible[assignment];
    return best(v.choices, (c) => {
      const [op, id] = c.key.split(':'), j = Number(id);
      if (op === 'ask') return (possible.length > 1 ? 1.6 + Number(j === suspect) : -1) + rng();
      const aim = b.day === 0 ? b.route[suspect] : b.day === 1 ? suspect : b.pressure.indexOf(Math.max(...b.pressure));
      const useful = b.day === 2 || possible.some((x) => (b.day === 1 ? x : b.route[x]) === j);
      return Number(useful) + (hard && aim === j ? 1.6 : 0) + Number(op === 'seal' && b.day > 0) +
        b.pressure[j] * 0.35 + rng() * (hard ? 1 : 3.6);
    }, rng).key;
  },
});
