import { STORY_LIBRARY, storyMap, type GameType } from '@partygame/shared';

interface GameCoverArtProps {
  gameId: GameType;
  isAvailable: boolean;
}

/** Cover illustrations (generated with codex, see apps/web/public/assets). */
const COVERS: Record<GameType, { src: string; alt: string; position?: string }> = {
  ...storyMap((id) => ({ src: '/assets/' + id + '/cover.webp', alt: STORY_LIBRARY[id].alt })),
  ludo: { src: '/assets/cover-ludo.jpg', alt: '飞行棋封面：四色玩具飞机飞过棋盘' },
  valley: { src: '/assets/valley/cover.jpg', alt: '骰子街封面：山坡上的风车、石拱桥和小镇' },
  talisman: { src: '/assets/talisman/cover.jpg', alt: '出包魔法师封面：三个小道童坐在桌后，符架面朝外' },
  fengsheng: { src: '/assets/fengsheng/cover.jpg', alt: '风声封面：雨夜的电报局里，译电员和报馆校对员守着台灯下的电报' },
  railway: { src: '/assets/railway/cover.jpg', alt: '车票之旅封面：青绿色列车沿高架桥穿过山谷' },
  isle: { src: '/assets/isle/cover.jpg', alt: '卡坦岛封面：蓝绿海面环绕着六边形田块拼成的小岛，小路连着村舍和城镇' },
  avalon: { src: '/assets/avalon/cover.jpg', alt: '阿瓦隆封面：烛光与彩窗映照的石厅圆桌，桌上摆着蓝金圣杯与交错长剑' },
  lastcard: { src: '/assets/lastcard/cover.jpg', alt: 'UNO 封面：木桌上几只手往牌堆上甩彩色数字牌，一张绿色的 7 正飞在半空' },
  citadels: { src: '/assets/citadels/cover.jpg', alt: '富饶之城封面：依山傍海的中世纪城邦全景，宫殿、教堂、集市、要塞与秘塔错落分布' },
  arknova: { src: '/assets/arknova/cover.jpg', alt: '方舟动物园封面：阳光照耀下的生态保育动物园，六角栖息区、玻璃百鸟温室、长颈鹿、火烈鸟与树荫红熊猫' },
  greed: { src: '/assets/greed/cover.jpg', alt: '印加宝藏封面：火把映照的远古石窟拱门深处，散落着青碧宝石与鎏金圣物' },
  codenames: { src: '/assets/codenames/cover.jpg', alt: '行动代号封面：暖灯木桌上散落着机密档案词卡、红蓝蜡封徽章与黄铜放大镜' },
  sixth: { src: '/assets/sixth/cover.jpg', alt: '谁是牛头王封面：木桌上四列数字牌，一只手正把第六张牌放到冒着热气的那一列末尾' },
  luckybox: { src: '/assets/luckybox/cover.jpg', alt: '超级幸运盒子封面：敞开的礼品盒里排着格子卡，星星、月亮和闪电飞出来' },
  gems: { src: '/assets/gems/cover-gems.jpg', alt: '璀璨宝石封面：工作台上的五色宝石与金箔' },
  monopoly: { src: '/assets/cover-estate.jpg', alt: '大富翁封面：玩具小镇与骰子' },
  mosaic: { src: '/assets/mosaic/cover.jpg', alt: '花砖物语封面：暖阳木桌上的五色浮雕琉璃砖与粗陶分砖盘' },
  duel: { src: '/assets/duel/cover.jpg', alt: '七大奇迹：对决封面：暖阳木桌上的双城浮雕、军势铜轨与彩绘建筑牌阵' },
  drift: { src: '/assets/drift/cover.jpg', alt: '雾海孤舟封面：月光下的雾海上，五位乘客挤在小木艇里，有人划桨有人回望，远处灯塔的光照进海雾' },
  foundry: { src: '/assets/foundry/cover.jpg', alt: '工业革命：伯明翰封面：夕阳映照下的维多利亚红砖工业城、运河煤驳与蒸汽铁桥' },
  gomoku: { src: '/assets/gomoku/cover.jpg', alt: '五子棋封面：夏日早晨的竹席上，五颗黑子在棋盘中央连成一线，对面的小女孩举起双手欢呼' },
  xiangqi: { src: '/assets/xiangqi/cover.jpg', alt: '中国象棋封面：秋天梧桐树下的街边，两位老人坐在石桌旁下象棋，邻居们围着看' },
  holdem: { src: '/assets/holdem/cover.jpg', alt: '德州扑克封面：吊灯下的绿呢牌桌，戴墨镜的玩家面无表情地推出一大堆筹码，对面两人吓得往后仰' },
  dengyan: { src: '/assets/dengyan/cover.jpg', alt: '干瞪眼封面：台灯下的客厅，捏着一手牌的玩家瞪大眼睛干着急，对面的人捂嘴偷笑，小猫从茶几边探头' },
  doudizhu: { src: '/assets/doudizhu/cover.jpg', alt: '斗地主封面：夕阳下的胡同小院，戴瓜皮帽的地主捧着三张底牌得意地笑，两个农民互相使眼色' },
  guandan: { src: '/assets/guandan/cover.jpg', alt: '掼蛋封面：公园凉亭的石桌边，一人把牌掼在桌上，同时和对面的搭档击掌' },
  draw: { src: '/assets/draw/cover.jpg', alt: '你画我猜封面：客厅里有人在白板上画一只歪歪扭扭的小猫，沙发上的一家人抢着举手猜' },
};

/** Source and alt text of a game's cover, for layouts that draw it themselves. */
export const coverOf = (gameId: GameType) => COVERS[gameId];

/** A game's cover picture, filling its (sized) parent. */
export function GameCoverArt({ gameId, isAvailable }: GameCoverArtProps) {
  const cover = COVERS[gameId];
  return (
    <img
      decoding="async" loading="lazy"
      src={cover.src}
      alt={cover.alt}
      draggable={false}
      className={`absolute inset-0 h-full w-full object-cover ${isAvailable ? '' : 'saturate-[0.55] opacity-80'}`}
      style={{ objectPosition: cover.position ?? 'center' }}
    />
  );
}
