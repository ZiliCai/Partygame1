import { useMemo } from 'react';
import {
  ArrowLeft, ArrowRight, ArrowUpDown, Backpack, Bell, Binoculars, BookHeart, BookOpen, Clock3,
  CloudFog, Coins, Compass, Feather, Fish, Flame, Footprints, Gauge, Hand, Heart, HeartPulse, History,
  House, Image, Lamp, Landmark, Lightbulb, LockKeyhole, Mail, Map, MapPin, Moon, Music, NotebookPen,
  Package, Radio, Scan, ScrollText, Search, Sparkles, Star, Sun, Ticket, TriangleAlert, UserRound,
  Wallet, Waves, Wind, Zap, type LucideIcon,
} from 'lucide-react';
import { ARCHIVE_FIELDS, ARCHIVE_OPTIONS, isStoryGame, type GameType, type StoryId, type StoryView } from '@partygame/shared';
import { keepWords } from '../../lib/keepWords';
import { makeLogMarker } from '../LogText';
import { RuleText, type RuleTerm } from '../RuleText';
import { galleryTerms } from './GalleryTraits';

const inks = {
  amber: ['#f9ebc7', '#754006'],
  blue: ['#e0edf8', '#194d77'],
  pine: ['#dcefe4', '#15543e'],
  plum: ['#ede5f7', '#5a3982'],
  rust: ['#fbe1d9', '#92301e'],
  paper: ['#eee6d8', '#59412b'],
  ink: ['#493828', '#fff1cf'],
} as const;

function term(match: RuleTerm['match'], tint: keyof typeof inks, Icon?: LucideIcon): RuleTerm {
  const [bg, fg] = inks[tint];
  return { match, bg, fg, icon: Icon && <Icon aria-hidden="true" strokeWidth={2.1} /> };
}

// Static tables let RuleText reuse its compiled matcher. Keep longer names first and
// keep signed changes on the same line as their resource, even on a small phone.
const terms: Record<StoryId, readonly RuleTerm[]> = {
  gallery: [
    ...galleryTerms,
    term('修复师', 'ink'), term('鉴藏家', 'pine'), term('取色人', 'rust'),
    term('显影', 'pine', Lightbulb), term('私检', 'amber', Search),
    term('泼墨', 'ink'), term('指认', 'rust'),
  ],
  skylift: [
    term('鼓风', 'pine', Wind), term('守灯', 'amber', Lamp), term('放焰', 'rust', Sparkles),
    term('熄灯', 'plum'), term('雾灵', 'plum', CloudFog), term('引灯人', 'ink'),
    term('雾痕', 'blue'), term('灯种', 'amber', Flame), term('借风', 'pine'),
    term(/航速(?: *[+−-]\d+)?/, 'blue', Gauge),
  ],
  pilgrim: [
    term(/口粮(?: *[+−-]\d+)?|不耗粮/, 'amber', Backpack), term(/\d+ *小时/, 'blue', Clock3),
    term('行囊', 'paper', Backpack), term('领队', 'ink'), term('邮星', 'plum', Star),
    term(['蹄印图', '换乘图', '水渠图', '烟囱坐标'], 'pine', Map),
    term(['半张照片', '全家福'], 'pine', Image), term('望远镜', 'blue', Binoculars),
    term('铜铃', 'amber', Bell), term(['收音机', '电台呼号', '回声筒'], 'blue', Radio),
    term(['家书', '邮差徽章'], 'pine', Mail), term('车票', 'amber', Ticket),
    term(['鹿的信任', '阿锦同行', '老站长', '麦种', '村名册', '四声暗号', '热食', '父亲的声音',
      '校歌', '新芽', '山梨', '毛毯', '蓄电池', '黄铜钥匙'], 'pine'),
  ],
  undertow: [
    term(/(?:求救)?信号(?: *[+−-]\d+)?/, 'pine', Radio), term(/警戒(?: *[+−-]\d+)?/, 'rust', TriangleAlert),
    term(/电量|耗电|充电(?: *\d+ *格)?|\d+ *格电/, 'amber', Zap),
    term('铜钟', 'amber', Bell), term(/连线(?: *[+−-]\d+)?/, 'pine'),
    term('声能', 'blue', Waves), term('潮光', 'amber', Sun),
    term('静航', 'plum', Waves), term('采集', 'blue', Radio), term('巨鳐', 'ink'),
    term(['单点追踪', '双点回波'], 'blue', Scan), term('冷却', 'paper'),
  ],
  express: [
    term('向左', 'pine', ArrowLeft), term('向右', 'pine', ArrowRight),
    term('翻窗', 'blue', ArrowUpDown), term('收发', 'amber', Package), term('截件', 'rust', Hand),
    term('车顶', 'blue'), term('车内', 'pine'), term('邮资', 'amber', Coins), term('委托', 'plum'),
  ],
  starlit: [
    term(/星火(?: *[+−-]\d+)?/, 'rust', Flame), term(/声望(?: *[+−-]\d+)?/, 'amber', Star),
    term('星命', 'plum', Sparkles), term('勇毅', 'rust'), term('灵巧', 'blue'), term('共情', 'pine'),
    term(['太阳印', '太阳'], 'amber', Sun), term(['月牙印', '月牙'], 'blue', Moon),
    term(['飞羽印', '飞羽'], 'pine', Feather), term(['印记', '试炼'], 'paper'),
  ],
  duet: [
    term(/亲密(?: *[+−-]\d+)?/, 'rust', Heart), term(/店资(?: *[+−-]\d+)?/, 'amber', Wallet),
    term(/梦想(?: *[+−-]\d+)?/, 'plum', Star), term('心愿', 'ink', Mail),
    term('回忆', 'pine', BookHeart), term('默契', 'pine'),
  ],
  beacon: [
    term(/粮食(?: *[+−-]\d+)?/, 'amber', Fish), term(/灯油(?: *[+−-]\d+)?/, 'blue', Flame),
    term(/塔身(?: *[+−-]\d+)?/, 'pine', House), term(/士气(?: *[+−-]\d+)?/, 'rust', HeartPulse),
    term('守塔人', 'ink'), term('离岸者', 'rust'), term('值班长', 'paper'),
    term('暗耗', 'rust', Footprints), term('查验', 'plum', Search), term('危机', 'amber', TriangleAlert),
  ],
  archive: [
    term(ARCHIVE_FIELDS[0], 'rust', UserRound), term(ARCHIVE_FIELDS[1], 'pine', MapPin),
    term(ARCHIVE_FIELDS[2], 'blue', Clock3),
    term(ARCHIVE_OPTIONS[0], 'rust'), term(ARCHIVE_OPTIONS[1], 'pine'), term(ARCHIVE_OPTIONS[2], 'blue'),
    term('推理本', 'amber', NotebookPen), term('证词', 'paper', ScrollText),
    term('试填', 'pine'), term(['指认', '结案'], 'rust'), term('调阅', 'amber', BookOpen),
    term('乐谱', 'plum', Music),
  ],
  rewind: [
    term('守钟人', 'ink'), term('追时人', 'blue'), term('拨针', 'blue', Clock3),
    term('逆拨', 'rust'), term('共振', 'plum', Waves), term('回拨', 'plum', History),
    term(/压力(?: *[+−-]\d+)?/, 'amber', Gauge), term('封锁', 'ink', LockKeyhole),
    term('调查', 'blue', Search), term('安抚', 'pine'),
    term(['邮差', '领航员', '琴师', '修表匠'], 'blue', UserRound),
    term(['重锤', '双响', '涨潮', '断弦'], 'paper', Compass),
    term(['钟楼', '码头', '剧场', '车站'], 'pine', Landmark),
  ],
};

/** Game words as chips, and Chinese words kept whole across line breaks on a narrow phone. */
export function storyText(id: GameType, raw: string) {
  // Losses are written with a real minus sign everywhere, whichever way the engine spelled them.
  const text = raw.replace(/(^|[\s\u4e00-\u9fff])-(?=\d)/g, '$1−');
  return isStoryGame(id) ? <RuleText text={text} terms={terms[id]} keep /> : keepWords(text);
}

/** Player names and quoted item titles in the public feed keep the site's log styling. */
export function useStoryLog({ id, players }: StoryView) {
  return useMemo(() => {
    const render = (text: string) => storyText(id, text);
    const named = makeLogMarker(players.map(({ nickname }) => ({ name: nickname })), [], render);
    if (id !== 'gallery') return named;
    // A scan announcement opens with the revealed trait, then who checked what. Even a player named
    // 朱砂 must not hide the pigment, so names are only marked after the first full stop.
    const scan = makeLogMarker([], [], render);
    return (text: string) => {
      if (!text.startsWith('显影 ')) return named(text);
      const cut = text.indexOf('。') + 1;
      return cut > 0 ? <>{scan(text.slice(0, cut))}{named(text.slice(cut))}</> : scan(text);
    };
  }, [id, players]);
}
