import type { GameType } from '../types/common.js';
import { GAME_CATEGORIES, GAME_CATEGORY, type GameCatalogEntry } from './catalog.js';

/** Other names people search for: English titles, regional translations, and the names this site used before. */
const ALSO_KNOWN_AS: Partial<Record<GameType, string[]>> = {
  gems: ['Splendor', '宝石工坊'],
  valley: ['Machi Koro', '山谷集市'],
  talisman: ['Abracada What', '糊涂符师'],
  fengsheng: ['暗电'],
  luckybox: ['Super Mega Lucky Box', '超级巨型幸运盒子', '幸运九宫'],
  railway: ['Ticket to Ride', '铁路环游', '神州铁路'],
  sixth: ['6 nimmt', 'Take 6', '第六张'],
  isle: ['Catan', '卡坦', '丰饶岛'],
  avalon: ['Avalon', '抵抗组织', '圆桌暗影'],
  lastcard: ['优诺', '喊一张'],
  citadels: ['Citadels', '王冠城邦'],
  arknova: ['Ark Nova', '自然方舟'],
  greed: ['Incan Gold', 'Diamant', '贪心秘境'],
  codenames: ['Codenames', '机密代号', '暗语行动'],
  monopoly: ['Monopoly', '地产大亨', '强手棋', '地产强手'],
  mosaic: ['Azul', '琉璃拼砖'],
  duel: ['7 Wonders Duel', '双城对弈'],
  foundry: ['Brass Birmingham', '煤铁纪元'],
  gomoku: ['Gomoku', '连珠'],
  xiangqi: ['Xiangqi', '象棋'],
  holdem: ["Texas Hold'em", '德扑'],
  ludo: ['Ludo'],
};

/**
 * Games with their own story and rules, and the published game whose theme they come closest to.
 * They keep their own names; the published title only helps people find them.
 */
export const SIMILAR_GAME: Partial<Record<GameType, string>> = {
  drift: '救生艇',
  skylift: '布里斯托尔 1350',
  gallery: '犯罪现场',
  pilgrim: '卡牌探险 · 拉萨',
  undertow: '异星求生',
  express: '柯尔特快车',
  starlit: '冒险召唤',
  duet: '爱情迷雾',
  beacon: '死亡寒冬',
  archive: '不速之客',
  rewind: '惨剧轮回',
};

/** Case, spaces and punctuation never matter: 「7wonders duel」 finds 《七大奇迹：对决》. */
const plain = (text: string) => text.toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');

const says = (text: string | undefined, query: string) => !!text && plain(text).includes(query);

/** True when only the similar game's title matched, so the result needs a word of explanation. */
export function foundBySimilar(game: GameCatalogEntry, query: string): boolean {
  const q = plain(query);
  return !!q && !ownWords(game, q) && says(SIMILAR_GAME[game.id], q);
}

function ownWords(game: GameCatalogEntry, q: string): boolean {
  const shelf = GAME_CATEGORIES.find((c) => c.id === GAME_CATEGORY[game.id])?.name;
  return [game.name, game.subtitle, shelf, ...(ALSO_KNOWN_AS[game.id] ?? [])].some((t) => says(t, q));
}

/** Search by name, English title, former name, subtitle, shelf, or the published game it resembles. */
export function matchesGame(game: GameCatalogEntry, query: string): boolean {
  const q = plain(query);
  return !q || ownWords(game, q) || says(SIMILAR_GAME[game.id], q);
}
