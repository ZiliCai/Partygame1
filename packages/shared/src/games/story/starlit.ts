import { actorName, best, clamp, finish, log, one, option, range, rankByScore, shuffle, storyEngine } from './engine.js';
import type { StoryState } from './types.js';
import { EPILOGUES } from './endings.js';

const virtues = ['勇毅', '灵巧', '共情'];
const marks = ['太阳', '月牙', '飞羽'];
const origins = [
  ['逐日猎风者', '常年在烈风里修补星帆，勇毅多 2。', 0],
  ['银匠的学徒', '用银线缝过破损的月亮，灵巧多 2。', 1],
  ['候鸟的译者', '听得懂候鸟带来的口信，共情多 2。', 2],
  ['无名旅客', '行囊里有一枚火种，全能力多 1，星火少 1。', 3],
] as const;
const fates = [
  ['点灯人', '至少留下 2 枚太阳印，声望 +6。'],
  ['拾月者', '至少留下 2 枚月牙印，声望 +6。'],
  ['归巢者', '至少留下 2 枚飞羽印，声望 +6。'],
  ['见证者', '三种印记各至少 1 枚，声望 +6。'],
  ['远行者', '在三幕中各成功一次或更多，声望 +5。'],
  ['守火者', '成功至少 3 次且留下 2 星火，声望 +6。'],
];
const acts = ['星野初醒', '驶离故乡', '重铸星河'];
const tales = [
  '黎明来得比往常更晚。村口的铸星炉熄了，你在灰烬里摸到一颗尚有余温的星核。',
  '故乡在船尾变成一颗小小的光点。前方的夜海上，一座以记忆为燃料的城市正等你靠岸。',
  '旧星群一颗接一颗地落下。你终于明白，最后一颗星的模样，要从你走过的路上取下来。',
];
type Episode = [string, string, string];
const episodes: Episode[][][] = [
  [
    [['穿过火雨', '为村口的学舍撑起星帆', '村里的孩子给星帆画满了名字'], ['唤醒山神', '踏进群峰间最深的裂隙', '沉睡的山峰抬起了头'], ['追赶黎明', '从山顶追回跑丢的日轮', '晨光重新爬上烟囱']],
    [['锻造银翼', '用废旧的钟摆打造飞行器', '你的银翼载着第一封家书升空'], ['补好星盘', '让指针不再指向昨天', '人们找到了通向明天的路'], ['截住时沙', '把漏下的时光收进瓶子', '你听见了瓶子里的潮汐']],
    [['唱给星鹿', '让受惊的星鹿走出松林', '星鹿赠你一截光做的鹿角'], ['海边的信', '替不识字的水手写下思念', '港口第一次收到了回信'], ['迷路的云', '领走散的云团回家', '村里下起了久违的小雨']],
  ],
  [
    [['夜海逆流', '为搁浅的船队拉起锚索', '船队升起你的旗帜'], ['风眼之舞', '单人横渡没有海水的漩涡', '浪尖结出一座虹桥'], ['登天梯', '踏上没有尽头的石阶', '你在云端敲响了迎客钟']],
    [['无声钟楼', '给钟摆装上记得歌声的心', '全城的钟在同一刻唱起歌'], ['织梦工坊', '编织一张能兜住梦的网', '没有一个梦再落入深海'], ['换星市集', '从赝品中挑出真正的星砂', '黑市开始流通你的秤砣']],
    [['鲸背舞会', '让两支反目的船队同桌', '鲸群为停战举起水花'], ['故乡口音', '认出码头上失忆的旅人', '一声乳名唤回了整座故乡'], ['月下的约', '替一对旅人传递失约的原因', '码头亮了整夜的灯']],
  ],
  [
    [['扶正天轴', '抵住最后一阵倾斜的风', '北方重新有了方向'], ['太阳熔炉', '带着星核越过热浪', '你捧出了一轮新的太阳'], ['追星的船', '把船开到星河尽头', '星帆上有了万家灯火']],
    [['画出明天', '用月光划出新星轨道', '今后百年都有了日历'], ['镶嵌天幕', '将破碎星屑一粒粒拼合', '夜空多了一条灿烂的河'], ['无尽发条', '给旧日轮装上最后一枚齿轮', '黎明终于如期到来']],
    [['为星取名', '让每个村落献出一个字', '新星拥有了世界上最长的名字'], ['归还记忆', '让夜城把借来的往事还给人们', '每家窗口都响起了笑声'], ['告别星鹿', '松开星帆上的最后一根缰绳', '天边多了一座奔跑的星座']],
  ],
];
interface Trial { title: string; task: string; outcome: string; skill: number; mark: number; dc: number; fame: number }
type OpenTrial = Omit<Trial, 'outcome'>;
interface Artisan {
  origin: number; fate: number; skills: number[]; fire: number; marks: number[]; fame: number; acts: number[];
  story: string[]; die: number; result: string;
}
interface Forge { people: Artisan[]; chapters: Trial[][]; goal: number }
export interface StarlitBoard {
  people: Omit<Artisan, 'fate'>[]; fate: { name: string; text: string; id: number } | null;
  trials: OpenTrial[]; virtues: string[]; marks: string[]; origins: string[]; act: number; goal: number;
}
const wins = (p: Pick<Artisan, 'marks'>) => p.marks.reduce((a, b) => a + b, 0);
function destiny(p: Artisan) {
  if (p.fate < 3) return p.marks[p.fate] >= 2 ? 6 : 0;
  if (p.fate === 3) return p.marks.every(Boolean) ? 6 : 0;
  if (p.fate === 4) return p.acts.every(Boolean) ? 5 : 0;
  return wins(p) >= 3 && p.fire >= 2 ? 6 : 0;
}
function conclude(s: StoryState<Forge>) {
  const d = s.data;
  const scores = rankByScore(d.people.map((p) => ({
    score: p.fame + destiny(p) + Math.min(...p.marks) * 3, major: wins(p), minor: destiny(p),
  })), d.goal);
  const lead = scores.findIndex((x) => x.win);
  const last = d.people[Math.max(0, lead)];
  const sign = last.marks.indexOf(Math.max(...last.marks));
  const { ember, sun, moon, wing } = EPILOGUES.starlit;
  finish(s, lead < 0 ? ember[0] : [sun, moon, wing][sign][0],
    lead < 0 ? '星核还差一点温度。你把它小心埋进炉灰，等下一个远行的人来接手。' :
    '新星升空时，人们把' + actorName(s, lead) + '的名字写在星图上。传记最后写着「' + last.story.at(-1) + '」。',
    d.people.map((p, i) => actorName(s, i) + ' · ' + origins[p.origin][0] + ' → ' + fates[p.fate][0] + '，星命 +' + destiny(p) + '，成套 +' + Math.min(...p.marks) * 3),
    scores);
}

export const starlitEngine = storyEngine<Forge, StarlitBoard>({
  id: 'starlit', min: 1, max: 4, firstPhase: 'origin',
  start(n, challenge, rng) {
    const chapters: Trial[][] = [];
    for (const [act, chapter] of episodes.entries()) {
      const deck = chapter.map((stack) => shuffle(stack, rng));
      for (const j of [0, 1]) {
        const icons = shuffle(range(3), rng), levels = shuffle([0, 1, 2], rng);
        chapters.push(deck.map((a, skill) => {
          const [title, task, outcome] = a[j];
          return { title, task, outcome, skill, mark: icons[skill], dc: 5 + act + levels[skill] + Number(challenge), fame: 3 + levels[skill] + act };
        }));
      }
    }
    return {
      chapters, goal: 27, people: range(n).map(() => ({
        origin: -1, fate: one(range(fates.length), rng), skills: [1, 1, 1], fire: 3, fame: 0,
        marks: [0, 0, 0], acts: [0, 0, 0], story: [], die: 0, result: '',
      })),
    };
  },
  options(s, i) {
    if (s.phase === 'origin') return origins.map(([name, hint], o) => option(String(o), name, hint));
    const p = s.data.people[i];
    return s.data.chapters[s.round - 1].flatMap((t) => range(Math.min(2, p.fire) + 1).map((fire) => {
      const need = t.dc - p.skills[t.skill] - fire;
      const odds = Math.round(clamp(7 - need, 0, 6) / 6 * 100);
      const outlook = odds ? '单独挑战 ' + odds + '% 成功，成功 +' + t.fame + ' 声望。'
        : s.players.length > 1 && need === 7 ? '需要同伴和骰出 6，成功 +' + t.fame + ' 声望。'
        : '必然受挫，但能练习能力并补充星火。';
      return option(t.skill + ':' + fire, fire ? '投 ' + fire + ' 星火' : '留住星火', outlook, t.title);
    }));
  },
  scene(s, i) {
    const d = s.data, act = Math.floor((s.round - 1) / 2);
    const id = i !== null ? d.people[i].fate : -1;
    return {
      heading: s.phase === 'origin' ? '序 · 星火的来处' : '第 ' + (act + 1) + ' 幕 · ' + acts[act] + ' ' + ((s.round - 1) % 2 + 1) + ' / 2',
      art: s.phase === 'origin' ? undefined : 'act' + (act + 1),
      excerpt: tales[act],
      prompt: s.phase === 'origin' ? '先看私密星命，再选出身。出身决定起始能力。' :
        '选试炼再投星火。能力＋星火＋六面骰达到门槛就成功，同路加一。',
      body: {
        people: d.people.map(({ fate: _, ...p }) => p), goal: d.goal,
        fate: id < 0 ? null : { id, name: fates[id][0], text: fates[id][1] },
        trials: s.phase === 'origin' ? [] : d.chapters[s.round - 1].map(({ outcome: _, ...t }) => t),
        virtues, marks, origins: origins.map(([name]) => name), act,
      },
    };
  },
  resolve(s, picks, rng) {
    const d = s.data;
    if (s.phase === 'origin') {
      d.people.forEach((p, i) => {
        p.origin = Number(picks[i]);
        if (p.origin === 3) { p.skills.fill(2); p.fire--; }
        else p.skills[p.origin] += 2;
        p.story.push('从' + origins[p.origin][0] + '启程');
      });
      s.phase = 'trial';
      log(s, d.people.map((p, i) => actorName(s, i) + ' · ' + origins[p.origin][0]).join('，'));
      return;
    }
    const trials = d.chapters[s.round - 1];
    d.people.forEach((p, i) => {
      const [id, fire] = picks[i].split(':').map(Number);
      const t = trials[id];
      const team = Number(picks.filter((k) => Number(k[0]) === id).length > 1);
      p.die = 1 + Math.floor(rng() * 6);
      const total = p.die + team + p.skills[id] + fire;
      const success = total >= t.dc;
      p.fire = Math.min(4, p.fire - fire + (success ? 1 : 2));
      p.skills[id]++;
      const reward = success ? t.fame : 0;
      p.fame += reward;
      if (success) { p.marks[t.mark]++; p.acts[Math.floor((s.round - 1) / 2)]++; }
      p.story.push(success ? t.outcome : '在「' + t.title + '」受挫，却学会了' + virtues[id]);
      p.result = t.title + ' · 骰 ' + p.die + (team ? ' 同行+1' : '') + ' · ' + total + '/' + t.dc + (success ? ' 成功 +' + reward : ' 受挫');
      log(s, actorName(s, i) + ' · ' + p.result);
    });
    if (s.round === 6) conclude(s); else s.round++;
  },
  bot(v, level, rng) {
    const b = v.body, p = b.people[v.me!], fate = b.fate!.id;
    if (v.phase === 'origin') return level === 'hard' ? one(['0', '1', '2'], rng) : one(v.choices, rng).key;
    return best(v.choices, (c) => {
      const [id, fire] = c.key.split(':').map(Number), t = b.trials[id];
      const prob = clamp(7 + p.skills[id] + fire - t.dc, 0, 6) / 6;
      if (level !== 'hard') return prob * t.fame - fire * (v.round === 6 ? 0 : 0.4) + rng() * 2;
      // Estimate company without reading anyone's sealed answers. Training is permanent.
      const together = 1 - (2 / 3) ** (v.players.length - 1);
      const withHelp = clamp(8 + p.skills[id] + fire - t.dc, 0, 6) / 6;
      const chance = prob + together * (withHelp - prob);
      const value = (won: boolean) => {
        const next = { ...p, fate, marks: [...p.marks], acts: [...p.acts], fire: Math.min(4, p.fire - fire + (won ? 1 : 2)) };
        if (won) { next.marks[t.mark]++; next.acts[b.act]++; }
        const sets = Math.min(...next.marks);
        let total = (won ? t.fame : 0) + sets * 3 + destiny(next);
        if (v.round === 6) return total;
        if (fate < 3 && next.marks[fate] === 1) total += 2;
        if (fate === 3 && !sets) total += next.marks.filter(Boolean).length;
        if (fate === 4 && !next.acts.slice(0, b.act + 1).includes(0)) total += 1.6;
        if (fate === 5 && wins(next) >= 3 && next.fire < 2) total += 3;
        total += Math.min(2, next.fire) * 0.55 + Math.max(0, next.fire - 2) * 0.22;
        return total;
      };
      return chance * value(true) + (1 - chance) * value(false) + rng() * 0.12;
    }, rng).key;
  },
});
