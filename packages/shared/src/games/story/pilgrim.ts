import { actorName, best, finish, log, one, option, range, storyEngine } from './engine.js';
import type { StoryState } from './types.js';
import { EPILOGUES } from './endings.js';

type Route = {
  label: string; next: string; cost: number; hours: number; item?: string; need?: string[]; before?: number;
};
interface Page { title: string; text: string; routes: Route[] }
/** Scenes share eight chapter pictures by place; the opening letter uses the cover. */
const SCENE_ART: Record<string, string> = {
  river: 'river', deer: 'river', house: 'village', choir: 'village', ridge: 'cable', cable: 'cable',
  mill: 'mill', relay: 'mill', tunnel: 'tunnel', chimney: 'tunnel', radio: 'windpass', camp: 'windpass', pass: 'windpass',
  freight: 'underground', garden: 'underground', platform: 'underground', night: 'underground',
  studio: 'studio', sort: 'studio', family: 'studio', pillow: 'studio', tower: 'studio',
};
const way = (label: string, next: string, cost = 1, hours = 1, item?: string, need?: string[], before?: number): Route =>
  ({ label, next, cost, hours, item, need, before });
const book: Record<string, Page> = {
  gate: {
    title: '十七年前的挂号信',
    text: '雪线邮局拆除前，你从柜子背后摸到一封信。寄件人是失踪的老邮差，收件处只写着「白鹿站，明天还醒着的人」。白鹿站早已不在地图上。',
    routes: [
      way('循着冻河上的蹄印走', 'river', 1, 1, '蹄印图'),
      way('登山前去问老邮差的女儿', 'house', 0, 2, '半张照片'),
      way('借邮局的双筒镜走高线', 'ridge', 2, 1, '望远镜'),
    ],
  },
  river: {
    title: '冰层下面有光',
    text: '一串铜铃卡在冰缝里，白色牦牛低头去舔。河对岸，一只跛脚的幼鹿正试着踏上冰面。河心已经出现了水声。',
    routes: [way('卸下行李驮小鹿过河', 'deer', 2, 2, '鹿的信任'), way('捞出铜铃，退上河堤', 'mill', 1, 1, '铜铃')],
  },
  house: {
    title: '相纸上被撕去的人',
    text: '阿锦把仅剩的半张照片交给你。画面上，父亲对着一台没有插电的话筒唱歌。「十七年了，我连他的声音也记不得了。」',
    routes: [way('请阿锦一起上路', 'choir', 1, 2, '阿锦同行'), way('借走桌上的老收音机', 'mill', 1, 1, '收音机')],
  },
  ridge: {
    title: '倒着飘的烟',
    text: '镜头里露出一段废弃索道。车厢里有人挥舞红布。山背后，烟囱把白烟一口口吸回地底。',
    routes: [way('放下绳梯去接人', 'cable', 1, 2, '老站长'), way('记下烟囱的位置再下山', 'tunnel', 2, 1, '烟囱坐标')],
  },
  deer: {
    title: '白鹿的冬粮',
    text: '鹿妈妈把额头轻轻贴在你手上。鹿群踏开的积雪下，几十只防水邮袋整整齐齐，每一只都装着一小袋种子。',
    routes: [way('取一袋耐寒麦种', 'rest', -2, 1, '麦种'), way('抄下邮袋上的村名', 'rest', 0, 2, '村名册')],
  },
  mill: {
    title: '磨坊里的一秒',
    text: '水轮结着冰，磨盘却每隔一分钟转一下。一个声音断断续续地数着拍子。墙上画着一只巨大的耳朵。',
    routes: [way('录下那段节拍', 'rest', 1, 1, '四声暗号'), way('磨一壶热青稞糊', 'rest', -3, 2, '热食'),
      way('把收音机贴在墙上', 'relay', 0, 1, undefined, ['收音机']),
      way('用铜铃回应那四声敲击', 'relay', 0, 1, undefined, ['铜铃'])],
  },
  relay: {
    title: '磨坊的另一只耳朵',
    text: '墙后响起一阵笑声。一个孩子正趴在山腹的管道旁，唤你「山下的邮差」。她说这是她第一次听见回音里有人。管道很快又会冻上，她还能答一个问题。',
    routes: [way('问她车站怎样开门', 'pass', 0, 1, '四声暗号'),
      way('请她把爷爷常唱的歌哼一遍', 'pass', 0, 1, '校歌'),
      way('请她念出门牌上的名字', 'pass', 0, 1, '村名册')],
  },
  choir: {
    title: '最后一排合唱席',
    text: '阿锦领你穿过一间漏雪的教室。黑板上写着「山里的冬天长，叫醒春天要一齐开口」。最后一排课桌里有一把钥匙。',
    routes: [way('把钥匙带走', 'rest', 0, 1, '黄铜钥匙'), way('听阿锦唱完旧校歌', 'rest', -1, 2, '校歌')],
  },
  cable: {
    title: '末班缆车',
    text: '老站长挪出一张小凳子。「大家都以为白鹿站被雪埋了。谁也没有去找地下的站台。」车底的储物箱还没上锁。',
    routes: [way('让站长画一张换乘图', 'rest', 0, 2, '换乘图'), way('取走备用蓄电池', 'rest', 1, 1, '蓄电池')],
  },
  tunnel: {
    title: '暖风隧道',
    text: '隧道尽头，温热的水珠从天花板上滴下来。旧铁路分成两支，一支通往钟楼，一支钻进了山里。',
    routes: [way('拆下路牌背面的钥匙', 'rest', 1, 1, '黄铜钥匙'), way('沿铁轨收集落果', 'rest', -3, 2, '山梨'),
      way('循烟囱坐标寻找检修梯', 'chimney', 0, 1, undefined, ['烟囱坐标'])],
  },
  chimney: {
    title: '升上山顶的呼吸',
    text: '烟囱里没有炉火。几百户人家的炊烟在这里换成了暖风。梯子最下面一级拴着红线，另一头通向一间刚熄灯的机房。',
    routes: [way('把机房里最后一格电存进电池', 'garden', 0, 1, '蓄电池'),
      way('从值班簿上抄下呼号', 'studio', 0, 1, '电台呼号')],
  },
  radio: {
    title: '风暴前的预报',
    text: '突降的雾里，一台无人看管的电台在报平安。它念出了一串你从没听过的村名，最后一个名字是白鹿。',
    routes: [way('抄写电台的呼号', 'pass', 0, 1, '电台呼号'), way('沿背风坡休息补给', 'pass', -3, 2, '毛毯')],
  },
  camp: {
    title: '雪地里的生日宴',
    text: '一队修路人在风口点燃蜡烛。今天是白鹿站的生日。每个人面前都摆着两只碗，一只留给没回来的人。',
    routes: [way('借碗热汤暖手', 'pass', -3, 2, '毛毯'), way('帮忙修好发报机', 'pass', 1, 1, '电台呼号')],
  },
  pass: {
    title: '没有站牌的站台',
    text: '积雪下的木板发出空响。你踩了一下，地底竟有人回敲四下。夜色正盖过山脊，信封上的隐形墨水逐渐显出三个字「日出前」。',
    routes: [
      way('沿通风井滑下去', 'garden', 2, 1), way('坐巡山车绕过去', 'platform', 0, 3),
      way('用暗号叫来升降梯', 'studio', 0, 1, '回声筒', ['四声暗号']),
      way('从暗门下到播音室', 'studio', 0, 1, '回声筒', ['黄铜钥匙']),
      way('请老站长带路', 'studio', 0, 1, '回声筒', ['老站长']),
      way('让白鹿带你穿过雪洞', 'garden', 0, 1, '回声筒', ['鹿的信任']),
      way('照换乘图搭上行李车', 'freight', 0, 1, undefined, ['换乘图']),
    ],
  },
  freight: {
    title: '没有人认领的行李',
    text: '车厢里挂着一排小书包。十七年前撤离时，孩子们把家里的门牌缝在了书包内侧，等着第二天领回去上学。车尾还亮着一盏邮务灯。',
    routes: [way('把门牌按村庄誊在同一张纸上', 'sort', 0, 2, '村名册'),
      way('把灯下的最后一张票收好', 'sort', 0, 1, '车票')],
  },
  garden: {
    title: '山腹里的春天',
    text: '灯泡下竟长着一片小麦。守田人说，十七年前大雪封山，邮差带着最后一车人来到这里，用地热养活了一座村庄。等待投递的信有整整一屋子。',
    routes: [way('替大家扛一袋家书', 'sort', 1, 2, '家书'), way('顺水渠赶往机房', 'sort', 0, 1, '水渠图'),
      way('播下失传的耐寒麦种', 'sort', 0, 1, '新芽', ['麦种'])],
  },
  platform: {
    title: '列车不再开往山外',
    text: '车门打开，几十位老人隔着玻璃望着你。站台的公告栏上贴着十七年前的撤离令，签名正是老邮差。',
    routes: [way('请他们写下自己的去向', 'sort', -2, 2, '村名册'), way('赶上最后一辆电瓶车', 'sort', 0, 1, '车票')],
  },
  studio: {
    title: '话筒一直开着',
    text: '老邮差的声音从喇叭里流出来。「山下的孩子，等到白鹿的信，记得回信。」那是一盘日夜循环的磁带，旁边压着照片的另一半。',
    routes: [way('保存那卷录音带', 'sort', 1, 1, '父亲的声音'), way('把照片重新拼好', 'sort', 0, 1, '全家福', ['半张照片']), way('把备用口粮装进行囊', 'sort', -2, 2, '热食')],
  },
  sort: {
    title: '明天还醒着的人',
    text: '分拣室里，白发的老邮差伏在桌上睡着了。信封背面有一行小字。「收信的是替我走完最后一程的人。请把这里的消息带给山外。」',
    routes: [way('把信放到老人枕下', 'pillow', 0, 0), way('接过邮袋，去唤醒电台', 'tower', 1, 1, '邮差徽章'),
      way('请阿锦轻轻叫一声爸爸', 'family', 0, 1, undefined, ['阿锦同行']),
      way('用备用电池接通桌上的话筒', 'tower', 0, 0, '邮差徽章', ['蓄电池']),
      way('沿水渠抄近道去电台', 'tower', 0, 1, '邮差徽章', ['水渠图']),
      way('拿车票去找夜班司机', 'night', 0, 1, undefined, ['车票'])],
  },
  night: {
    title: '一张票能坐多少人',
    text: '司机转过身，把剪票钳交到你手里。车票背面印着一行细字「持信人及其同伴」。从车头到车尾，一双双眼睛亮了起来。',
    routes: [way('打开所有车门，请大家上车', '@home', 0, 2),
      way('按图上的旧站名逐站送信', '@road', 0, 1, undefined, ['换乘图']),
      way('把老邮差接到车载电台前', '@voices', 0, 1, undefined, ['校歌'], 13)],
  },
  family: {
    title: '被补上的那半张照片',
    text: '老人睁眼，伸手比了一下女儿的身高。「高了这么多啊。」阿锦搀着父亲走进播音室。话筒上结的霜开始融化。',
    routes: [way('按下红色的播音键', '@voices', 0, 1, undefined, ['全家福'], 13),
      way('让父女先唱一首歌', '@voices', 0, 1, undefined, ['校歌'], 13),
      way('带他们一起回山下', '@home', 0, 1)],
  },
  pillow: {
    title: '第十七个冬天的最后一班岗',
    text: '老人没睁眼，却握住了你搭在床边的手。一群孩子扒着门框，等一个能带路的人。',
    routes: [way('陪老人等天亮', '@watch', 0, 1), way('领孩子们走回山外', '@home', 1, 2),
      way('替村庄开通新邮路', '@road', 0, 1, undefined, ['村名册'])],
  },
  tower: {
    title: '天亮之前的一个频率',
    text: '功率表只够发出一次长讯。山外需要知道这里还有人，山里的人却更想听听家乡的声音。你听见话筒另一端有人在等。',
    routes: [
      way('报出白鹿站还在的消息', '@dawn', 0, 1, undefined, [], 13),
      way('把一袋家书念给山外', '@road', 0, 1, undefined, ['家书']),
      way('让父亲的留言穿过群山', '@voices', 0, 1, undefined, ['父亲的声音', '电台呼号'], 13),
      way('把春天的种子送去各村', '@spring', 0, 1, undefined, ['新芽']),
      way('背起信件走回人间', '@home', 0, 2),
    ],
  },
};
const finales = {
  voices: ['最先传回来的，是一声走调的「爸」。紧接着，几百个声音争先恐后，唱完那首断了十七年的歌。白鹿站再一次亮在地图上。', 5],
  spring: ['第一封回信里只有三粒种子。又一年，整条山脊都泛着青色。风一吹，像有很多人弯腰向你道谢。', 5],
  road: ['这一次，你带回来的是一整座村庄的地址。下一趟上山时，邮袋沉得连牦牛也要歇两回。', 4],
  dawn: ['清晨五点，山下的值班员在报纸空白处记下一行字。「收到。白鹿，欢迎回来。」', 4],
  home: ['你错过了晨间广播，却赶上了山脚的集市。人们排成长队，轮流从你手中取回亲人的消息。', 3],
  watch: ['天亮时，邮差的手终于松开。邮站多了一位守夜人，山下却还在等待第一封回信。', 1],
  lost: ['最后一点口粮分给了牦牛。你在雪线前折返，把信重新压在柜台上。这一次，你在信封上写下了自己的名字。', 0],
} as const;
interface Trek { page: string; supplies: number; hours: number; items: string[]; path: string[]; lead: number; agreed: number[]; weather: string }
export interface PilgrimBoard {
  supplies: number; hours: number; items: string[]; path: string[]; lead: number; locked: string[];
}
function block(d: Trek, r: Route) {
  const needs = r.need?.filter((item) => !d.items.includes(item));
  if (needs?.length) return '缺少' + needs.join('、');
  if (r.before && d.hours + r.hours > r.before) return '错过日出';
  return '';
}
const allowed = (d: Trek) => book[d.page].routes.filter((r) => !block(d, r));
function desc(r: Route) {
  const supply = r.cost === 0 ? '不耗粮' : '口粮 ' + (r.cost < 0 ? '+' : '−') + Math.abs(r.cost);
  return [supply, r.hours + ' 小时', r.item && '得' + r.item].filter(Boolean).join(' · ');
}
function ending(s: StoryState<Trek>, id: keyof typeof finales) {
  const [text, stars] = finales[id], d = s.data;
  const [title] = EPILOGUES.pilgrim[id];
  finish(s, title, text, ['走过 ' + d.path.join(' → '), '行囊 · ' + (d.items.join('、') || '一封信')],
    d.agreed.map((a) => ({ win: stars >= 3, score: stars * 10 + Math.max(0, d.supplies), major: stars, minor: a })));
}
export const pilgrimEngine = storyEngine<Trek, PilgrimBoard>({
  id: 'pilgrim', min: 1, max: 6, firstPhase: 'journey', randomMoveRate: 0,
  start: (n, challenge, rng) => ({
    page: 'gate', supplies: challenge ? 5 : 8, hours: 0, items: [], path: [], lead: Math.floor(rng() * n),
    agreed: range(n).map(() => 0), weather: one(['camp', 'radio'], rng),
  }),
  options(s) {
    return allowed(s.data).map((r, i) => option(String(i), r.label, desc(r) + (r.cost > s.data.supplies ? ' · 将被迫折返' : '')));
  },
  scene(s) {
    const { page, supplies, hours, items, path, lead } = s.data, p = book[page];
    return {
      heading: p.title, excerpt: p.text,
      art: SCENE_ART[page],
      prompt: s.players.length === 1 ? '选下一段路。口粮不能低于零，日出在第 13 小时末。' : '一起投票选路，平票从领队起顺位裁决。少于零份口粮就得折返。',
      body: { supplies, hours, items, path, lead, locked: p.routes.filter((r) => block(s.data, r)).map((r) => r.label + ' · ' + block(s.data, r)) },
    };
  },
  resolve(s, picks) {
    const d = s.data, n = picks.length, choices = allowed(d);
    const counts = choices.map((_, i) => picks.filter((key) => key === String(i)).length);
    const deciding = range(n).map((i) => (i + d.lead) % n).find((i) => counts[Number(picks[i])] === Math.max(...counts))!;
    const idx = Number(picks[deciding]), r = choices[idx];
    d.supplies -= r.cost;
    d.hours += r.hours;
    d.path.push(book[d.page].title);
    picks.forEach((key, i) => { if (key === String(idx)) d.agreed[i]++; });
    log(s, book[d.page].title + ' · ' + r.label + ' · ' + (n > 1 ? counts[idx] + ' 票，领队 ' + actorName(s, d.lead) + ' · ' : '') + desc(r));
    if (d.supplies < 0) return ending(s, 'lost');
    if (r.item && !d.items.includes(r.item)) d.items.push(r.item);
    if (r.next[0] === '@') return ending(s, r.next.slice(1) as keyof typeof finales);
    d.page = r.next === 'rest' ? d.weather : r.next;
    d.lead = (d.lead + 1) % n;
    s.round++;
  },
  bot(v, level, rng) {
    return best(v.choices, (c) => {
      const cost = Number(c.hint.match(/口粮 −(\d+)/)?.[1] ?? 0);
      if (cost > v.body.supplies) return -100;
      if (level === 'easy') return rng();
      let priority = Number(c.hint.includes('口粮 +') && v.body.supplies <= 2) * 6;
      if (level === 'hard') {
        priority += Number(/家书|播音|暗号|电台|父亲|麦种|同行|女儿|照片|回山下|邮路|白鹿站/.test(c.label)) * 3;
        priority -= Number(c.hint.match(/(\d+) 小时/)?.[1] ?? 0) * 0.5;
      }
      return priority + rng() * 3;
    }, rng).key;
  },
});
