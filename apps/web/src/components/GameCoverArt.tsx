import type { GameType } from '@partygame/shared';

interface GameCoverArtProps {
  gameId: GameType;
  isAvailable: boolean;
}

/** Cover illustrations (generated with codex, see apps/web/public/assets). */
const COVERS: Record<GameType, { src: string; alt: string; position?: string }> = {
  ludo: { src: '/assets/cover-ludo.jpg', alt: '飞行棋封面：四色玩具飞机飞过棋盘' },
  valley: { src: '/assets/valley/cover.jpg', alt: '山谷集市封面：山坡上的风车、石拱桥和小镇' },
  talisman: { src: '/assets/talisman/cover.jpg', alt: '糊涂符师封面：三个小道童坐在桌后，符架面朝外' },
  fengsheng: { src: '/assets/fengsheng/cover.jpg', alt: '暗电封面：雨夜的电报局里，译电员和报馆校对员守着台灯下的电报' },
  railway: { src: '/assets/railway/cover.jpg', alt: '神州铁路封面：青绿色列车沿高架桥穿过山谷' },
  isle: { src: '/assets/isle/cover.jpg', alt: '丰饶岛封面：蓝绿海面环绕着六边形田块拼成的小岛，小路连着村舍和城镇' },
  avalon: { src: '/assets/avalon/cover.jpg', alt: '圆桌暗影封面：烛光与彩窗映照的石厅圆桌，桌上摆着蓝金圣杯与交错长剑' },
  lastcard: { src: '/assets/lastcard/cover.jpg', alt: '喊一张封面：木桌上几只手往牌堆上甩彩色数字牌，一张绿色的 7 正飞在半空' },
  citadels: { src: '/assets/citadels/cover.jpg', alt: '王冠城邦封面：依山傍海的中世纪城邦全景，宫殿、教堂、集市、要塞与秘塔错落分布' },
  arknova: { src: '/assets/arknova/cover.jpg', alt: '自然方舟封面：阳光照耀下的生态保育动物园，六角栖息区、玻璃百鸟温室、长颈鹿、火烈鸟与树荫红熊猫' },
  greed: { src: '/assets/greed/cover.jpg', alt: '贪心秘境封面：火把映照的远古石窟拱门深处，散落着青碧宝石与鎏金圣物' },
  codenames: { src: '/assets/codenames/cover.jpg', alt: '暗语行动封面：暖灯木桌上散落着机密档案词卡、红蓝蜡封徽章与黄铜放大镜' },
  sixth: { src: '/assets/sixth/cover.jpg', alt: '第六张封面：木桌上四列数字牌，一只手正把第六张牌放到冒着热气的那一列末尾' },
  luckybox: { src: '/assets/luckybox/cover.jpg', alt: '幸运九宫封面：敞开的礼品盒里排着格子卡，星星、月亮和闪电飞出来' },
  gems: { src: '/assets/gems/cover-gems.jpg', alt: '宝石工坊封面：工作台上的五色宝石与金箔' },
  monopoly: { src: '/assets/cover-estate.jpg', alt: '地产强手封面：玩具小镇与骰子' },
  mosaic: { src: '/assets/mosaic/cover.jpg', alt: '琉璃拼砖封面：暖阳木桌上的五色浮雕琉璃砖与粗陶分砖盘' },
  duel: { src: '/assets/duel/cover.jpg', alt: '双城对弈封面：暖阳木桌上的双城浮雕、军势铜轨与彩绘建筑牌阵' },
  drift: { src: '/assets/drift/cover.jpg', alt: '雾海孤舟封面：月光下的雾海上，五位乘客挤在小木艇里，有人划桨有人回望，远处灯塔的光照进海雾' },
  foundry: { src: '/assets/foundry/cover.jpg', alt: '煤铁纪元封面：夕阳映照下的维多利亚红砖工业城、运河煤驳与蒸汽铁桥' },
  gomoku: { src: '/assets/gomoku/cover.jpg', alt: '五子棋封面：写着「五子棋」的海报，五颗黑子连成一线像流星一样冲出棋盘，一颗白子在后面慌张地追' },
  xiangqi: { src: '/assets/xiangqi/cover.jpg', alt: '中国象棋封面：写着「中国象棋」的海报，长出小手小脚的红帅和黑将隔着楚河汉界叉腰对瞪' },
  holdem: { src: '/assets/holdem/cover.jpg', alt: '德州扑克封面：写着「德州扑克」的海报，一个戴墨镜、面无表情的卡通人把一大堆筹码往前一推' },
  dengyan: { src: '/assets/dengyan/cover.jpg', alt: '干瞪眼封面：写着「干瞪眼」的海报，大眼睛的卡通小人捏着一手牌干着急，旁边两张王牌在偷笑' },
  doudizhu: { src: '/assets/doudizhu/cover.jpg', alt: '斗地主封面：写着「斗地主」的海报，戴瓜皮帽的胖地主捧着牌得意洋洋，两边两个农民互相使眼色' },
  guandan: { src: '/assets/guandan/cover.jpg', alt: '掼蛋封面：写着「掼蛋」的海报，一颗印着红桃的大鸡蛋掼在桌上裂开飞出一张牌，两边两对搭档在击掌' },
  draw: { src: '/assets/draw/cover.jpg', alt: '你画我猜封面：写着「你画我猜」的海报，戴贝雷帽的小画手举着一张歪歪扭扭的小猫画，旁边三个小朋友抢着举手猜' },
};

/** Source and alt text of a game's cover, for layouts that draw it themselves. */
export const coverOf = (gameId: GameType) => COVERS[gameId];

/** A game's cover picture, filling its (sized) parent. */
export function GameCoverArt({ gameId, isAvailable }: GameCoverArtProps) {
  const cover = COVERS[gameId];
  return (
    <img
      src={cover.src}
      alt={cover.alt}
      draggable={false}
      className={`absolute inset-0 h-full w-full object-cover ${isAvailable ? '' : 'saturate-[0.55] opacity-80'}`}
      style={{ objectPosition: cover.position ?? 'center' }}
    />
  );
}
