import { actorName, best, clamp, finish, log, one, option, range, storyEngine } from './engine.js';

const reefs = [
  ['钟楼', '敲响铜钟', 3], ['鲸落', '全队警戒 −1', 1], ['灯巢', '充电 2 格', 1],
  ['船坞', '与钟楼连线 +2', 2], ['书库', '清除前次冷却', 2], ['浮标', '补充 1 格电', 2],
] as const;
const lore = [
  '失联的船队把坐标留在沉城的六座遗址里。黑暗中，有什么正跟着声呐的节拍呼吸。',
  '钟声穿过一英里的水，潜艇舷窗上结出细小的盐花。水下没有风，旗帜却在动。',
  '一只瓷碗从街角漂过，里面还盛着半碗没有散去的光。',
  '有人把城里的每一个门牌都翻了过来。那些数字拼起来，恰好是求救频率。',
  '电台里传来一句低语。「它不想吃掉你。它在替我们守门。」',
  '浮标依次熄灭。沉城的屋顶像一群鱼，慢慢退回深渊。',
  '最后一道潮光。海面上的灯正在绕圈寻找你们，别再让信号中断。',
];
interface Diver { charge: number; cooldown: number[]; score: number; hits: number }
interface Dive {
  ray: number; power: number; signal: number; target: number; alarm: number; ceiling: number; tide: number;
  divers: Diver[]; ping: number[]; limit: number; last: number[]; hit: number[];
}
export interface UndertowBoard {
  ray: number; power: number; signal: number; target: number; alarm: number; ceiling: number; tide: number;
  reefs: { label: string; gift: string; yield: number }[]; trails: number[][]; charge: number | null;
  ping: number[]; limit: number; last: number[]; hit: number[];
}
const targets = (key: string) => {
  const i = Number(key[0]);
  return key.endsWith('arc') ? [i, i + 3] : [i];
};
const site = (i: number) => reefs[i][0];
export const undertowEngine = storyEngine<Dive, UndertowBoard>({
  id: 'undertow', min: 2, max: 7, firstPhase: 'tide',
  beginner: (d, i) => i !== d.ray,
  start(n, challenge, rng) {
    return {
      ray: one(range(n), rng), power: 1, signal: 0, target: [0, 0, 11, 22, 33, 43, 52, 62][n],
      alarm: 0, ceiling: 3 + (n - 1) * 2, tide: one(range(6), rng),
      divers: range(n).map(() => ({ charge: 1, cooldown: [], score: 0, hits: 0 })),
      ping: [], limit: challenge ? 6 : 7, last: [], hit: [],
    };
  },
  options(s, i) {
    const d = s.data, p = d.divers[i];
    if (i === d.ray) {
      const scan = range(6).map((l) => option(l + ':ping', site(l), '扫中一艇就加 2 警戒，蓄 1 声能。', '单点追踪'));
      if (d.power >= 2) scan.push(...range(3).map((l) => option(l + ':arc', site(l) + '＋' + site(l + 3), '耗 2 声能，扫描两处相对遗址。', '双点回波')));
      return scan;
    }
    return reefs.flatMap(([name, bonus, gain], l) => {
      if (p.cooldown.includes(l)) return [];
      const amount = gain + Number(l === d.tide);
      const opts = [option(l + ':dive', '采集', '信号 +' + amount + '，' + bonus + '。被扫中则失效。', name)];
      if (p.charge > 0) opts.push(option(l + ':hush', '静航', '耗电 1，躲开声呐。信号 +' + Math.max(0, amount - 1) + '，保留地点效果。', name));
      return opts;
    });
  },
  scene(s, i) {
    const { ray, power, signal, target, alarm, ceiling, tide, divers, ping, limit, last, hit } = s.data;
    return {
      heading: '潮汐 ' + s.round + ' / ' + limit + ' · ' + site(tide) + ' 泛光',
      excerpt: lore[s.round - 1],
      prompt: i === ray ? '你是巨鳐，选声呐落点。看潜艇最近去过哪里，这两处不能再去。'
        : '点遗址选采集或静航，避开巨鳐。潮光区额外加 1 信号。',
      body: {
        ray, power, signal, target, alarm, ceiling, tide, ping, limit, last, hit,
        reefs: reefs.map(([label, gift, gain]) => ({ label, gift, yield: gain })),
        trails: divers.map((p) => p.cooldown),
        charge: i !== null && i !== ray ? divers[i].charge : null,
      },
    };
  },
  resolve(s, picks, rng) {
    const d = s.data;
    const arc = picks[d.ray].endsWith('arc');
    d.ping = targets(picks[d.ray]);
    d.power = arc ? d.power - 2 : Math.min(2, d.power + 1);
    d.last = picks.map((k, i) => i === d.ray ? -1 : Number(k[0]));
    d.hit = [];
    const landed = new Set<number>();
    let raised = 0, collected = 0;
    picks.forEach((k, i) => {
      if (i === d.ray) return;
      const p = d.divers[i], l = d.last[i], hush = k.endsWith('hush');
      p.cooldown = [l, ...p.cooldown].slice(0, 2);
      if (hush) p.charge--;
      if (d.ping.includes(l)) {
        if (!hush) {
          d.hit.push(i);
          raised += 2;
          d.divers[d.ray].hits++;
          return;
        }
        p.hits++;
      }
      const gain = Math.max(0, reefs[l][2] + Number(l === d.tide) - Number(hush));
      if (l === 2 || l === 5) p.charge = Math.min(2, p.charge + (l === 2 ? 2 : 1));
      if (l === 4) p.cooldown = [4];
      p.score += gain;
      collected += gain;
      landed.add(l);
    });
    const combo = landed.has(0) && landed.has(3) ? 2 : 0;
    d.alarm = Math.max(0, d.alarm + raised - Number(landed.has(1)));
    d.divers[d.ray].score += raised;
    d.signal += collected + combo;
    log(s, '声呐扫过' + d.ping.map(site).join('、') + (d.hit.length ? '，截住' + d.hit.map((i) => actorName(s, i)).join('、') : '，扑空了')
      + '。信号 +' + (collected + combo) + (combo ? '（钟楼连线）' : '') + (landed.has(1) ? '，鲸落消警' : ''));
    const rescue = d.signal >= d.target && d.alarm < d.ceiling;
    if (rescue || d.alarm >= d.ceiling || s.round === d.limit) {
      finish(s, rescue ? '听见海面' : '第七座遗址',
        rescue ? '探照灯在水面写下坐标。巨鳐转了个身，背上那座沉城的灯，第一次连成了回家的路。'
          : (d.alarm >= d.ceiling ? '警戒响彻沉城。' : '潮光消失了。') + '巨鳐合起双翼，潜艇沉入它守护的梦。下次潜航，有人会在地图上多画一处遗址。',
        ['巨鳐 · ' + actorName(s, d.ray), '信号 ' + d.signal + ' / ' + d.target + ' · 警戒 ' + d.alarm + ' / ' + d.ceiling],
        d.divers.map((p, i) => ({ win: rescue !== (i === d.ray), score: p.score, major: i === d.ray ? 0 : p.score, minor: p.hits })));
    } else {
      s.round++;
      d.tide = one(range(6).filter((l) => l !== d.tide), rng);
    }
  },
  bot(v, level, rng) {
    const b = v.body, hard = level === 'hard';
    const utility = (l: number) => b.reefs[l].yield + Number(l === b.tide) + Number(l === 1 && b.alarm + 2 >= b.ceiling) * 2;
    if (b.ray === v.me) {
      return best(v.choices, (c) => targets(c.key).reduce((w, l) => {
        const chance = b.trails.filter((a, i) => i !== b.ray && !a.includes(l)).length;
        return w + (hard ? chance : 1) * Math.pow(utility(l), hard ? 2 : 1);
      }, 0) + rng() * (hard ? 5 : 4), rng).key;
    }
    return best(v.choices, (c) => {
      const l = Number(c.key[0]), hush = c.key.endsWith('hush');
      const crowded = b.trails.filter((a, i) => i !== b.ray && !a.includes(l)).length;
      let risk = (utility(l) - 2) * 0.7 + (b.power === 2 ? 0.6 : 0);
      if (hard) risk += clamp(crowded / v.players.length - 0.5, -0.5, 0.5) + (b.alarm + 2 >= b.ceiling ? 1 : 0);
      const battery = hard && b.charge === 0 && (l === 2 || l === 5) && v.round !== b.limit ? 0.9 : 0;
      return utility(l) + battery - (hush ? 1 : risk) + rng() * (hard ? 0.9 : 1.8);
    }, rng).key;
  },
});
