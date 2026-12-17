import { actorName, best, clamp, finish, log, one, option, storyEngine } from './engine.js';
import type { StoryState } from './types.js';
import { EPILOGUES } from './endings.js';

const wishes = [
  ['归处', '结局时店资至少 5，最后选留下或两地生活。'],
  ['远方', '自己的梦想至少 5，最后选远行或两地生活。'],
  ['听懂', '亲密至少 8，至少答对一次对方的回忆。'],
  ['同行', '两人的梦想都至少 3，最后选同一条路。'],
];
type Reply = [string, string, number, number, number, number];
interface Moment { name: string; text: string; replies: Reply[]; echo: string }
const moments: Record<string, Moment> = {
  keys: {
    name: '两把钥匙',
    text: '房东把茶馆钥匙推过桌面。「小阁楼你们自己看着办。」窗外有一列慢车经过，两个人都想起第一次在车上遇见的那天。',
    replies: [
      ['布置客房', '留张床，错过末班车的人也有个家。', 1, -1, 0, 0],
      ['添一张工作台', '我想重新画画了，哪怕每天只画一张。', 0, -1, 2, 0],
      ['多摆几张茶桌', '攒够一年的租金，我们就能放心了。', -1, 2, 0, 0],
    ],
    echo: '开张时，你在阁楼的地板下藏了第一张合照。',
  },
  cat: {
    name: '不走的客人',
    text: '住进阁楼的第一位客人是一只三花猫。它打翻了柜台上最贵的一套茶杯，转头就睡在碎瓷片旁边。',
    replies: [
      ['一起收养', '它连做错事都那么理直气壮，像你。', 1, -1, 0, 1],
      ['画一套猫杯', '不如让它来赔这一套。', 0, 1, 1, 0],
      ['贴寻主启事', '如果你走丢了，我也会急着找你的。', 1, 0, 0, 0],
    ], echo: '窗台从此多了一只装牛奶的碟子。',
  },
  show: {
    name: '贴着红点的画',
    text: '常客想买墙上的那幅画。画的是茶馆装修前的样子，空空的房间里，两个人拿油漆在地上画了一扇门。',
    replies: [
      ['留下原画', '第一次一起做成的事，我舍不得卖。', 1, 0, 0, 0],
      ['办小小画展', '我来挂画，你把想说的话写在旁边。', 0, -1, 1, 1],
      ['卖画交房租', '明年这个时候，我们再画一张。', -1, 2, 1, 0],
    ], echo: '客人买走了一张明信片，又在背后写了句祝福。',
  },
  letter: {
    name: '跨海的邀请',
    text: '外地的艺术节寄来一张双人邀请函。活动的那一周刚好是茶馆最忙的日子。晚饭凉了，你们还没动筷子。',
    replies: [
      ['关店一起去', '店门落锁，也算给自己放一回假。', 1, -2, 1, 1],
      ['分头准备', '这一次我想试试一个人出远门。', -1, 0, 2, 0],
      ['接下团购', '你安心准备吧，店里我来。', 0, 2, 0, 1],
    ], echo: '那张邀请函被折成一只纸船，停在两盏灯中间。',
  },
  rain: {
    name: '漏雨的星期日',
    text: '夜雨从天花板一路滴进茶罐。你们端着盆接水，终于把最近谁更辛苦这件事讲出了口。',
    replies: [
      ['说一声辛苦了', '我好像很久没认真问你累不累。', 2, -1, 0, 0],
      ['修好屋顶', '递我一把伞，咱们先把眼前的事做好。', 0, 1, 1, 0],
      ['出去透透气', '我得有一会儿，能只听见自己的声音。', -1, 0, 2, 0],
    ], echo: '第二天，两个水盆里各漂着一朵栀子花。',
  },
  paper: {
    name: '纸船回港',
    text: '艺术节的照片登上了周末报。有人问，你们是不是很早就知道自己要过什么样的日子。',
    replies: [
      ['讲起初见', '我只记得那天你把车票夹进了诗集。', 1, 0, 0, 1],
      ['投出下一份申请', '明年想把茶馆开进展厅里。', 0, -1, 2, 0],
      ['趁热推出新茶', '这杯就叫作纸船吧。', 0, 2, 0, 0],
    ], echo: '剪报被贴在橱窗里，路过的人都放慢了脚步。',
  },
  quiet: {
    name: '提前打烊',
    text: '艺术节最后一天。你们看着远方寄来的照片，轮流猜哪一盏灯下原本该站着自己。',
    replies: [
      ['去桥上散步', '得去看看城里新亮的灯了。', 1, 0, 1, 0],
      ['替对方报名', '下次在那儿的人，一定有你。', 0, -1, 0, 2],
      ['为客人续杯', '听听旅人的故事，今晚就算去过。', 0, 2, 0, 0],
    ], echo: '一位刚下火车的客人给你们带回了两张票根。',
  },
  rent: {
    name: '新租约',
    text: '房东希望一次签三年。柜台下压着几个月来的账本，最后一页却全是你们随手画的远方。',
    replies: [
      ['签一年的短约', '先把明年的今天留给彼此。', 1, -1, 0, 0],
      ['试着周末营业', '有些事今年再不做，就又要等一年。', 0, 0, 1, 1],
      ['争取三年折扣', '愿意和你一起把老地方留下来。', -1, 3, 0, 0],
    ], echo: '你们把租约折好，等最后一趟电车驶过。',
  },
  terminal: {
    name: '末班电车',
    text: '站台上，车门开了两次。你们约好数到三，一起说出明年的打算。留在这里，去远方，还是留两把钥匙，轮流回来？',
    replies: [
      ['留下', '明早我还想在这里给你泡茶。', 0, 1, 0, 0],
      ['远行', '想和你一起看看地图之外的地方。', 0, -1, 1, 0],
      ['两地生活', '灯留一盏，我会坐最早的车回来。', 0, -2, 0, 1],
    ], echo: '电车铃响了。两只手终于从口袋里伸出来。',
  },
};
interface Answer { page: string; replies: number[] }
interface Couple {
  wishes: number[]; bond: number; funds: number; dreams: number[]; memories: number[];
  days: Answer[]; recall: number; letter: string;
}
export interface DuetBoard {
  bond: number; funds: number; dreams: number[]; memories: number[]; letter: string;
  wish: { id: number; name: string; goal: string } | null;
  history: { name: string; lines: string[] }[]; recall: number; last: boolean;
}
function page(d: Couple) {
  const open = d.days[0]?.replies.includes(0) ? 'cat' : 'show';
  const travel = d.days[2]?.replies.some((r) => r !== 2) ? 'paper' : 'quiet';
  return ['keys', open, 'letter', 'rain', travel, 'rent', 'terminal'][Math.min(d.days.length, 6)];
}
const effect = (r: Reply) => ['亲密', '店资', '梦想', '对方梦想'].flatMap((label, j) => {
  const delta = r[j + 2] as number;
  return delta ? [label + (delta > 0 ? ' +' : ' ') + delta] : [];
}).join(' · ');

function epilogue(s: StoryState<Couple>, choices: number[]) {
  const d = s.data;
  const match = choices[0] === choices[1];
  const far = choices.includes(1), home = choices.includes(0);
  const together = d.bond >= 6 && !(far && home && d.bond < 9);
  const open = d.funds > 0;
  const endings = EPILOGUES.duet;
  const [title, text] = !together
    ? [endings.apart[0], '第二年清明，两个人在旧站台擦肩。你们默契地笑了笑，把那年没说出口的再见补上。']
    : match && home && open
    ? [endings.reunion[0], '三年后，茶馆的门多了一圈磨损。每一个晚归的人都知道，河边还有两盏灯在等。']
    : match && far
    ? [endings.map[0], '你们带走了两盏灯。下一家茶馆开在海边，再下一家，也许在一列火车上。']
    : !open
    ? [endings.table[0], '租约到期，茶馆只剩下一张桌子。桌子的两端却每天都坐着最想见的人。']
    : far && home
    ? [endings.ticket[0], '第一年用掉了四十张车票。最后一张背面写着「这趟不走了，轮到我陪你出门」。']
    : [endings.keys[0], '远方总有一把钥匙留在你身边。每次推开茶馆的门，唱片都接着上一回的地方往下放。'];
  const success = d.wishes.map((w, i) => [
    d.funds >= 5 && choices[i] !== 1,
    d.dreams[i] >= 5 && choices[i] !== 0,
    d.bond >= 8 && d.memories[i] >= 1,
    Math.min(...d.dreams) >= 3 && match,
  ][w]);
  finish(s, title, text, [
    '亲密 ' + d.bond + ' / 12 · 茶馆' + (open ? '有余款 ' + d.funds : '结清了账本') + (together ? ' · 继续同行' : ' · 各自启程'),
    ...d.wishes.map((w, i) => actorName(s, i) + ' · ' + moments.terminal.replies[choices[i]][0] + ' · 心愿「' + wishes[w][0] + '」' + (success[i] ? '达成' : '未达成')),
  ], d.dreams.map((x, i) => ({ win: together && success[i], score: d.bond + x + d.memories[i], major: d.memories[i], minor: x })));
}
export const duetEngine = storyEngine<Couple, DuetBoard>({
  id: 'duet', min: 2, max: 2, firstPhase: 'wish',
  start: (_, challenge) => ({
    wishes: [], bond: 4, funds: challenge ? 3 : 5, dreams: [0, 0], memories: [0, 0],
    days: [], recall: -1, letter: '',
  }),
  options(s, i) {
    if (s.phase === 'wish') return wishes.map(([name, text], w) => option(String(w), name, text));
    const d = s.data;
    const recall = s.phase === 'recall';
    const m = moments[recall ? d.days[d.recall].page : page(d)];
    return m.replies.map((r, k) => option(String(k), r[0], '「' + r[1] + '」' + (recall ? '' : ' ' + effect(r))));
  },
  scene(s, i) {
    const d = s.data, w = i === null ? -1 : d.wishes[i] ?? -1;
    const m = moments[page(d)], recalling = s.phase === 'recall', wish = s.phase === 'wish';
    return {
      heading: wish ? '序 · 没有说出口的心愿' : recalling ? '回忆 · ' + moments[d.days[d.recall].page].name : '第 ' + s.round + ' 幕 · ' + m.name,
      art: wish ? undefined : recalling ? d.days[d.recall].page : page(d),
      excerpt: wish ? '入夏的第一场雨里，你们盘下了河边的茶馆。两盏灯，一本账，一张没写日期的车票。你最想留住什么？'
        : recalling ? '那天，对方说了哪一句话？各自凭记忆回答。每答对一人，亲密就增加一点。' : m.text,
      prompt: wish ? '给角色选一个秘密心愿。结局既要继续同行，也要达成心愿。'
        : recalling ? '选择对方之前的回答，日记先合上这一页。' : '暗选一句话，两人选同项再加 1 亲密。终局至少要 6 点。',
      body: {
        bond: d.bond, funds: d.funds, dreams: d.dreams, memories: d.memories, letter: recalling ? '' : d.letter,
        wish: w < 0 ? null : { id: w, name: wishes[w][0], goal: wishes[w][1] },
        history: d.days.map(({ page, replies }) => ({
          name: moments[page].name, lines: replies.map((r) => moments[page].replies[r][0]),
        })),
        recall: recalling ? d.recall : -1, last: s.round === 7,
      },
    };
  },
  resolve(s, picks, rng) {
    const d = s.data, chosen = picks.map(Number);
    if (s.phase === 'wish') {
      d.wishes = chosen;
      s.phase = 'conversation';
      log(s, '两张心愿纸条压进了灯座。');
      return;
    }
    if (s.phase === 'recall') {
      const old = d.days[d.recall];
      const correct = chosen.map((k, i) => k === old.replies[1 - i]);
      correct.forEach((yes, i) => { if (yes) { d.memories[i]++; d.bond = Math.min(12, d.bond + 1); } });
      d.letter = '那天，' + old.replies.map((k, i) => actorName(s, i) + '选了「' + moments[old.page].replies[k][0] + '」').join('，')
        + '。' + (correct.every(Boolean) ? '彼此都记得。' : '答对 ' + correct.filter(Boolean).length + ' 人。');
      log(s, d.letter);
      s.phase = 'conversation';
      return;
    }
    const id = page(d), m = moments[id];
    const before = d.bond;
    chosen.forEach((k, i) => {
      const [, , heart, money, dream, other] = m.replies[k];
      d.bond += heart;
      d.funds += money;
      d.dreams[i] += dream;
      d.dreams[1 - i] += other;
    });
    const same = chosen[0] === chosen[1];
    d.bond = clamp(d.bond + Number(same) - Number(d.funds < 0), 0, 12);
    d.funds = clamp(d.funds, 0, 12);
    d.days.push({ page: id, replies: chosen });
    d.letter = m.echo + (same ? ' 不约而同。' : '');
    log(s, m.name + ' · 亲密 ' + before + ' → ' + d.bond + ' · 店资 ' + d.funds);
    if (s.round === 7) return epilogue(s, chosen);
    if (s.round === 3 || s.round === 6) {
      s.phase = 'recall';
      d.recall = one([s.round - 3, s.round - 2], rng);
    }
    s.round++;
  },
  bot(v, level, rng) {
    const b = v.body, i = v.me!, w = b.wish?.id;
    if (v.phase === 'wish') return one(v.choices, rng).key;
    if (v.phase === 'recall') {
      const remembered = b.history[b.recall].lines[1 - i];
      return (level === 'hard' || rng() > 0.4 ? v.choices.find((c) => c.label === remembered)! : one(v.choices, rng)).key;
    }
    return best(v.choices, (c) => {
      const r = Object.values(moments).find((m) => m.name && v.heading.endsWith(m.name))!.replies[Number(c.key)];
      if (b.last) return Number(c.key === (w === 0 ? '0' : w === 1 ? '1' : '2')) * 2 + rng();
      return r[2] * (b.bond < 7 || w === 2 ? 1.5 : 0.35) + r[3] * (b.funds < 3 || (w === 0 && b.funds < 5) ? 1.4 : 0.15)
       + r[4] * (w === 1 ? 1.5 : 0.6) + r[5] * (w === 3 ? 1.5 : 0.4) + rng() * (level === 'hard' ? 0.8 : 2.5);
    }, rng).key;
  },
});
