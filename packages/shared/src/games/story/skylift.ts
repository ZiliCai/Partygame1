import { actorName, best, clamp, finish, log, one, option, range, shuffle, storyEngine } from './engine.js';
import type { Random, StoryState } from './types.js';

const names = ['朱雀', '青梧', '金乌'];
const nights = [
  '天城的最后一根缆绳断了。两艘船把灯种送到彼岸，整座城就能在云上重新生根。',
  '风里传来了熟人的声音。可你明明记得，那人留在了城里。',
  '沿岸的风铃忽然都不响了。有人把掌心的雾痕藏进袖子。',
  '云鲸托着城门从船下游过。门上还贴着去年元夜的红纸。',
  '雾里浮出一排旧码头。每盏灯下都站着一模一样的你。',
  '接引人的火把已经能看清了。别让最后一点星火在水汽里打湿。',
  '东方泛白。等第一声晨钟响起，渡口就会连着夜色一起消失。',
];
interface Crew {
  mist: number; shade: boolean; boost: boolean; lane: number; watch: string; pushed: number; guarded: number;
}
interface Fleet {
  crew: Crew[]; distance: number[]; speed: number[]; seals: number; limit: number; goal: number;
  wind: number; fog: number; traitors: boolean;
}
export interface SkyliftBoard {
  lanes: { name: string; travel: number; last: number; riders: number[] }[];
  wind: number; fog: number; seals: number; goal: number; limit: number; traitors: boolean;
  mine: Crew | null;
}
function weather(d: Fleet, rng: Random) {
  const free = range(3).filter((l) => d.distance[l] < d.goal);
  d.wind = one(free, rng);
  d.fog = one(free.filter((l) => l !== d.wind), rng);
}
function lanes(s: StoryState<Fleet>) {
  const d = s.data;
  return names.map((name, l) => ({
    name, travel: d.distance[l], last: d.speed[l],
    riders: range(d.crew.length).filter((i) => d.crew[i].lane === l),
  }));
}
export const skyliftEngine = storyEngine<Fleet, SkyliftBoard>({
  id: 'skylift', min: 1, max: 9, firstPhase: 'cross',
  beginner: (d, i) => !d.crew[i].shade,
  start(n, challenge, rng) {
    const shades = shuffle(range(n), rng).slice(0, n < 4 ? 0 : n >= 7 ? 2 : 1);
    const d: Fleet = {
      crew: range(n).map((i) => ({
        mist: shades.includes(i) ? 3 : one([0, 1], rng), shade: shades.includes(i), boost: true,
        lane: -1, watch: '', pushed: 0, guarded: 0,
      })),
      distance: [0, 0, 0], speed: [0, 0, 0], seals: 0, limit: challenge ? 6 : 7,
      goal: [0, 12, 16, 20, 16, 18, 20, 17, 18, 19][n] - Number(challenge && n < 4), wind: 0, fog: 1, traitors: n >= 4,
    };
    weather(d, rng);
    return d;
  },
  options(s, i) {
    const d = s.data, p = d.crew[i];
    return names.flatMap((name, l) => {
      if (d.distance[l] >= d.goal) return [];
      const guard = option(l + ':guard', '守灯', '挡住同船的雾与熄灯，查出船上雾灵数。自身雾痕减一。', name);
      if (!d.traitors && p.mist >= 3) return [guard];
      const list = [option(l + ':row', '鼓风', '航速 +2。每艘船单夜最多走 5 里。', name), guard];
      if (p.boost) list.push(option(l + ':boost', '放焰', '航速 +4。每人整局仅有一支焰火。', name));
      if (p.shade) list.push(option(l + ':dim', '熄灯', '无人守灯时航速 −3，给同船所有人添一道雾痕。', name));
      return list;
    });
  },
  scene(s, i) {
    const { wind, fog, seals, limit, goal, traitors, crew } = s.data;
    const mine = i === null ? null : crew[i];
    return {
      heading: '第 ' + s.round + ' / ' + limit + ' 夜 · ' + names[wind] + ' 借风',
      excerpt: nights[s.round - 1],
      prompt: mine?.shade ? '你是雾灵。混上快船，让抵岸的船少于两艘。'
        : mine && !traitors && mine.mist >= 3 ? '雾痕已满，这一夜要先选船守灯。'
        : '点船再选行动。两艘抵岸就赢，雾区最好有人守灯。',
      body: { lanes: lanes(s), wind, fog, seals, goal, limit, traitors, mine },
    };
  },
  resolve(s, picks, rng) {
    const d = s.data;
    const moves = picks.map((k) => k.split(':')[1]);
    d.crew.forEach((p, i) => {
      p.lane = Number(picks[i][0]);
      if (moves[i] === 'boost') p.boost = false;
    });
    const summary: string[] = [];
    for (const [l, boat] of lanes(s).entries()) {
      if (boat.travel >= d.goal) { d.speed[l] = 0; continue; }
      const riders = boat.riders;
      const ward = riders.some((i) => moves[i] === 'guard');
      const dim = ward ? 0 : riders.filter((i) => moves[i] === 'dim').length;
      let speed = Number(riders.length > 0) + Number(l === d.wind) - dim * 3;
      for (const i of riders) {
        const p = d.crew[i];
        const add = moves[i] === 'row' ? 2 : moves[i] === 'boost' ? 4 : 0;
        speed += add;
        p.pushed += add;
        if (moves[i] === 'guard') p.guarded++;
        if (!p.shade) {
          p.mist = clamp(p.mist + (ward ? 0 : Number(d.fog === l) + dim) - Number(moves[i] === 'guard'), 0, 3);
          if (p.mist === 3 && d.traitors) {
            p.shade = true;
            p.watch = '第 ' + s.round + ' 夜 · 你已化为雾灵，胜负目标改变了。';
          }
        }
      }
      for (const i of riders.filter((j) => moves[j] === 'guard')) {
        d.crew[i].watch = '第 ' + s.round + ' 夜 · ' + boat.name + '号有 ' + riders.filter((j) => d.crew[j].shade).length + ' 位雾灵，含自己。';
      }
      d.speed[l] = Math.min(clamp(speed, 0, 5), d.goal - boat.travel);
      d.distance[l] += d.speed[l];
      const arrived = d.distance[l] === d.goal;
      if (arrived) d.seals++;
      summary.push(boat.name + ' +' + d.speed[l] + (arrived ? ' 抵岸' : '') + (ward ? ' 有守灯' : ''));
    }
    log(s, '第 ' + s.round + ' 夜 · ' + summary.join('，'));
    if (d.seals >= 2 || s.round >= d.limit) {
      const light = d.seals >= 2;
      finish(s, light ? '天上又有了人家' : '遗落在云里的城',
        light ? '两枚灯种在河岸间牵起了桥。第一个过桥的孩子，提着一盏画满小船的纸灯。'
          : '晨钟落下，渡船化作一团白雾。只有山脚的人还记得，天上曾有过一座会发光的城。',
        d.crew.map((p, i) => actorName(s, i) + ' · ' + (p.shade ? '雾灵' : '引灯人') + ' · 雾痕 ' + p.mist),
        d.crew.map((p) => ({ win: p.shade !== light, score: p.shade !== light ? 10 : 0, major: p.pushed, minor: p.guarded })));
    } else { s.round++; weather(d, rng); }
  },
  bot(v, level, rng) {
    const b = v.body, p = b.mine!;
    const order = range(3).filter((l) => b.lanes[l].travel < b.goal)
      .sort((a, c) => b.lanes[c].travel - b.lanes[a].travel || Number(c === b.wind) - Number(a === b.wind));
    const target = order[(v.me! + v.round) % (2 - b.seals)];
    return best(v.choices, (o) => {
      const l = Number(o.key[0]), act = o.key.split(':')[1], lane = b.lanes[l];
      const left = b.goal - lane.travel, danger = l === b.fog && p.mist >= 2;
      let utility = lane.travel * 0.27 + Number(l === b.wind);
      if (p.shade) return utility + (act === 'dim' ? 6 + Number(l === b.fog) : 0) + rng() * 2;
      if (level === 'hard') utility += l === target ? 4 : 0;
      if (act === 'guard') utility += danger || (b.traitors && lane.riders.length >= 2 && !p.watch) ? 5 : -1;
      else if (act === 'boost') utility += left >= 5 ? 3 : 0;
      else utility += danger ? -3 : 2;
      return utility + rng() * (level === 'hard' ? 0.8 : 2.5);
    }, rng).key;
  },
});
