import type { GameType } from '../types/common.js';
import { GAME_CATALOG } from './catalog.js';

/**
 * Account growth: experience from finished matches, levels, titles and avatar frames that
 * playing unlocks, per-game familiarity, weekly goals and count badges. Rules live here so the
 * server (which awards) and the web app (which draws locks and progress) read the same numbers.
 * Design notes: docs/growth/PLAN.md.
 *
 * Experience only moves the level. It cannot be spent, given away or turned into membership.
 * Reward items (from Lv.20) are capped per kind so they never pile up into a currency.
 */

/** Matches shorter than this give nothing: guards against instant, broken finishes. */
export const XP_MIN_SECONDS = 90;
/** Experience a player gets per counted minute just for finishing. */
export const XP_PER_MINUTE = 4;
/** Extra per counted minute for 1st and 2nd place. */
export const XP_RANK_BONUS: Readonly<Record<number, number>> = { 1: 2, 2: 1 };
/** One human against bots, or a solo game: practice. Its experience is cut and capped per day. */
export const XP_PRACTICE_FACTOR = 0.4;
export const XP_PRACTICE_DAILY_CAP = 40;
/** Three or more humans at the table. */
export const XP_GATHERING_FACTOR = 1.25;
/** Minutes counted for a game that has no catalog duration. */
const DEFAULT_MINUTE_CAP = 40;

export type XpKind = 'practice' | 'pair' | 'gathering';

export function xpKindFor(humans: number): XpKind {
  return humans >= 3 ? 'gathering' : humans === 2 ? 'pair' : 'practice';
}

/** Longest a match of this game counts for: the top of its catalog range ("45–90 分钟" → 90). */
export function xpMinuteCap(gameType: GameType): number {
  const est = GAME_CATALOG.find((g) => g.id === gameType)?.estimatedMinutes ?? '';
  const nums = est.match(/\d+/g);
  return nums ? Number(nums[nums.length - 1]) : DEFAULT_MINUTE_CAP;
}

/** Experience for one human seat before the practice daily cap. */
export function matchXp(gameType: GameType, durationSec: number, rank: number, humans: number): number {
  if (durationSec < XP_MIN_SECONDS) return 0;
  const minutes = Math.min(xpMinuteCap(gameType), durationSec / 60);
  const raw = minutes * (XP_PER_MINUTE + (XP_RANK_BONUS[rank] ?? 0));
  const kind = xpKindFor(humans);
  const factor = kind === 'practice' ? XP_PRACTICE_FACTOR : kind === 'gathering' ? XP_GATHERING_FACTOR : 1;
  return Math.round(raw * factor);
}

// ── Levels ───────────────────────────────────────────────────────────────────────────

/**
 * Levels never stop. Up to Lv.50 each level costs a little more than the last; after that every
 * level costs the same, so the reward items keep coming at a steady pace.
 */
export const CURVE_TOP_LEVEL = 50;
export const XP_PER_LEVEL_AFTER_TOP = 2000;
const EARLY_LEVELS = [0, 0, 30, 80, 150, 250, 400];

/** Total experience needed to reach `level`. */
export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  if (level < EARLY_LEVELS.length) return EARLY_LEVELS[level];
  const l = Math.min(level, CURVE_TOP_LEVEL);
  const curve = 400 + 20 * (l - 6) * (l + 2);
  return curve + Math.max(0, level - CURVE_TOP_LEVEL) * XP_PER_LEVEL_AFTER_TOP;
}

export function levelForXp(xp: number): number {
  const top = xpForLevel(CURVE_TOP_LEVEL);
  if (xp >= top) return CURVE_TOP_LEVEL + Math.floor((xp - top) / XP_PER_LEVEL_AFTER_TOP);
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level++;
  return level;
}

export interface LevelProgress {
  level: number;
  xp: number;
  /** Total experience where this level started. */
  levelStart: number;
  /** Total experience for the next level. */
  nextLevelXp: number;
}

export function levelProgress(xp: number): LevelProgress {
  const level = levelForXp(xp);
  return { level, xp, levelStart: xpForLevel(level), nextLevelXp: xpForLevel(level + 1) };
}

// ── Reward items ─────────────────────────────────────────────────────────────────────

/**
 * Item cards. Two early trial cards (ITEM_GIFT_LEVELS), then one per level-up from ITEM_FROM_LEVEL.
 * They are for fun at the table and never change who wins. Membership rule 7 forbids anything that
 * can be hoarded, given or traded, so each kind is held at most ITEM_MAX_HOLD at a time; a level-up
 * while every kind is full gives nothing.
 *
 * The prank cards (champagne, pot, pennant, tomato) are friendly mischief aimed at a seat: a short
 * flight at the top of the screen and a small mark beside that player's name until the next match.
 */
export type PrankItemId = 'champagne' | 'pot' | 'pennant' | 'tomato';
export type GrowthItemId = 'treat' | 'confetti' | PrankItemId;

export interface GrowthItemDef {
  id: GrowthItemId;
  name: string;
  /** When it can be used, a few words for the details card. */
  when: string;
  /** What it does and how to use it. */
  hint: string;
}

/** Display order, and the order ties are broken in when a level-up picks a card. */
export const GROWTH_ITEMS: readonly GrowthItemDef[] = [
  { id: 'treat', name: '请客卡', when: '开局前 · 房主', hint: '房主开局前在等待房间用：这一局每位真人多拿 20% 经验（不算进周榜）。至少 2 位真人才生效，打完才扣卡。' },
  { id: 'confetti', name: '结算彩带', when: '对局结束后', hint: '对局结束后点顶上的「整活」：全桌一起看到一阵彩带。' },
  { id: 'champagne', name: '开香槟', when: '对局中', hint: '对局中点一位玩家，也可以点自己：瓶塞「啵」地弹出来，提前庆祝。名字旁留一个瓶塞到下一局；被点的人可以免费塞回去。' },
  { id: 'pot', name: '甩锅', when: '对局中、结束后', hint: '点一位桌友：一口锅扣到对方名字上，留到下一局。对方可以免费把锅甩回来。一个人同一局只挂得下一口锅。' },
  { id: 'pennant', name: '送锦旗', when: '对局结束后', hint: '对局结束后点任意一人，从「建议严查」「重在参与」「全靠同行」「下把一定」里挑一句，全桌看到一面锦旗，名字旁留一面小旗到下一局。' },
  { id: 'tomato', name: '扔番茄', when: '对局中、结束后', hint: '点一位桌友：番茄飞过去溅开，名字旁留一个红点到下一局，对方可以免费扔回来。另外每局每人能免费扔 1 次，免费的不留红点。' },
];

export const PRANK_ITEMS: readonly PrankItemId[] = ['champagne', 'pot', 'pennant', 'tomato'];

export function isPrankItem(id: unknown): id is PrankItemId {
  return typeof id === 'string' && (PRANK_ITEMS as readonly string[]).includes(id);
}

/** Lines a pennant can carry. Fixed, so nobody can write something hurtful on it. */
export const PENNANT_LINES: ReadonlyArray<{ id: string; text: string }> = [
  { id: 'check', text: '建议严查' },
  { id: 'join', text: '重在参与' },
  { id: 'peers', text: '全靠同行' },
  { id: 'next', text: '下把一定' },
];

export const ITEM_FROM_LEVEL = 20;
export const ITEM_MAX_HOLD = 3;
/** One trial card each on the way up, so newer players get to try them before Lv.20. */
export const ITEM_GIFT_LEVELS: Readonly<Record<number, GrowthItemId>> = { 5: 'champagne', 10: 'pot' };
/** Extra share of match experience each human gets when the host treats. */
export const TREAT_BONUS = 0.2;

export type GrowthItems = Partial<Record<GrowthItemId, number>>;

/** Card painting and small icon for an item (apps/web/public/assets/growth/items). */
export function itemArt(id: string, kind: 'card' | 'icon'): string {
  return kind === 'card' ? `/assets/growth/items/${id}-card.webp` : `/assets/growth/items/${id}.webp`;
}

export function getGrowthItem(id: string | null | undefined): GrowthItemDef | undefined {
  return id ? GROWTH_ITEMS.find((i) => i.id === id) : undefined;
}

/** Whether reaching `level` gives a card at all (before checking what the player holds). */
export function levelGivesItem(level: number): boolean {
  return level >= ITEM_FROM_LEVEL || level in ITEM_GIFT_LEVELS;
}

/** How many levels in (from, to] give a card. */
export function itemLevelsBetween(from: number, to: number): number {
  let n = 0;
  for (let l = from + 1; l <= to; l++) if (levelGivesItem(l)) n++;
  return n;
}

/**
 * The card reaching `level` gives. Trial levels give their fixed card unless it is full. From
 * ITEM_FROM_LEVEL: the kind the player holds fewest of; ties go round GROWTH_ITEMS starting at
 * (level − ITEM_FROM_LEVEL) so every kind comes up in turn. Null when nothing is due or all are full.
 */
export function levelUpItem(level: number, held: GrowthItems): GrowthItemId | null {
  const gift = ITEM_GIFT_LEVELS[level];
  if (level < ITEM_FROM_LEVEL) return gift && (held[gift] ?? 0) < ITEM_MAX_HOLD ? gift : null;
  const open = GROWTH_ITEMS.filter((i) => (held[i.id] ?? 0) < ITEM_MAX_HOLD);
  if (open.length === 0) return null;
  const least = Math.min(...open.map((i) => held[i.id] ?? 0));
  const n = GROWTH_ITEMS.length;
  const start = (level - ITEM_FROM_LEVEL) % n;
  for (let k = 0; k < n; k++) {
    const it = GROWTH_ITEMS[(start + k) % n];
    if ((held[it.id] ?? 0) === least) return it.id;
  }
  return null;
}

// ── Titles and frames ────────────────────────────────────────────────────────────────

export interface GrowthTitle {
  id: string;
  name: string;
  level: number;
}

export const GROWTH_TITLES: readonly GrowthTitle[] = [
  { id: 't2', name: '入座', level: 2 },
  { id: 't5', name: '常客', level: 5 },
  { id: 't8', name: '牌搭子', level: 8 },
  { id: 't12', name: '夜猫子', level: 12 },
  { id: 't18', name: '主桌', level: 18 },
  { id: 't25', name: '老桌友', level: 25 },
  { id: 't35', name: '镇桌', level: 35 },
  { id: 't50', name: '开桌的人', level: 50 },
];

export interface GrowthFrame {
  id: string;
  name: string;
  level: number;
  /** Ring colour; a second colour draws a double ring. */
  color: string;
  color2?: string;
}

/** Plain rings only, so they never compete with the members' table themes. */
export const GROWTH_FRAMES: readonly GrowthFrame[] = [
  { id: 'f3', name: '细铜', level: 3, color: '#B87333' },
  { id: 'f10', name: '暖金', level: 10, color: '#D97706' },
  { id: 'f20', name: '松针', level: 20, color: '#3F6B4A' },
  { id: 'f30', name: '灯火', level: 30, color: '#E7A23A' },
  { id: 'f40', name: '赤线', level: 40, color: '#C2410C' },
  { id: 'f50', name: '双金', level: 50, color: '#D97706', color2: '#2C241D' },
];

export function getGrowthTitle(id: string | null | undefined): GrowthTitle | undefined {
  return id ? GROWTH_TITLES.find((t) => t.id === id) : undefined;
}

export function getGrowthFrame(id: string | null | undefined): GrowthFrame | undefined {
  return id ? GROWTH_FRAMES.find((f) => f.id === id) : undefined;
}

// ── Per-game familiarity ─────────────────────────────────────────────────────────────

/** A match with friends counts 1, a practice match ½. */
export const MASTERY_TIERS: ReadonlyArray<{ name: string; at: number }> = [
  { name: '初识', at: 1 },
  { name: '上手', at: 3 },
  { name: '熟客', at: 8 },
  { name: '常客', at: 20 },
];

export interface GameMastery {
  /** Index into MASTERY_TIERS; -1 before the first finished match. */
  tier: number;
  name: string | null;
  points: number;
  /** Points for the next tier; null at the top. */
  next: number | null;
}

export function gameMastery(friendMatches: number, practiceMatches: number): GameMastery {
  const points = friendMatches + practiceMatches / 2;
  let tier = -1;
  MASTERY_TIERS.forEach((t, i) => {
    if (points >= t.at) tier = i;
  });
  return {
    tier,
    name: tier >= 0 ? MASTERY_TIERS[tier].name : null,
    points,
    next: tier + 1 < MASTERY_TIERS.length ? MASTERY_TIERS[tier + 1].at : null,
  };
}

// ── Weekly goals ─────────────────────────────────────────────────────────────────────

export type WeeklyGoalId = 'friend1' | 'games2' | 'long40';

export interface WeeklyGoalDef {
  id: WeeklyGoalId;
  text: string;
  target: number;
}

/** Each pays this much once per week. Only matches with friends (2+ humans) count. */
export const WEEKLY_GOAL_XP = 30;

export const WEEKLY_GOALS: readonly WeeklyGoalDef[] = [
  { id: 'friend1', text: '和朋友打完 1 局', target: 1 },
  { id: 'games2', text: '和朋友玩 2 款不同的游戏', target: 2 },
  { id: 'long40', text: '和朋友打完 1 局 40 分钟以上的游戏', target: 1 },
];

/** Minutes a match must last (capped like experience) to count for the long-match goal. */
export const WEEKLY_LONG_MINUTES = 40;

// ── Badges ───────────────────────────────────────────────────────────────────────────

export type BadgeId =
  | 'first' | 'ten' | 'fifty' | 'hundred'
  | 'firstwin' | 'tenwins' | 'runnerup'
  | 'party' | 'bigtable'
  | 'longnight' | 'marathon' | 'midnight'
  | 'variety' | 'explorer' | 'specialist'
  | 'regular' | 'fourweeks' | 'fullweek'
  | 'host' | 'champion';

/** Rim metal of the badge art; rarer badges sort later on the wall. */
export type BadgeRarity = 'bronze' | 'silver' | 'gold';

export interface BadgeDef {
  id: BadgeId;
  name: string;
  /** How to earn it, shown in the badge details. */
  hint: string;
  target: number;
  rarity: BadgeRarity;
}

export const BADGE_RARITY_NAME: Readonly<Record<BadgeRarity, string>> = { bronze: '铜', silver: '银', gold: '金' };

/** Painted art, one file per badge (apps/web/public/assets/growth/badges). */
export function badgeArt(id: string): string {
  return `/assets/growth/badges/${id}.webp`;
}

/** Badges read the whole history; "friends" means a match with at least 2 humans. */
export const BADGES: readonly BadgeDef[] = [
  { id: 'first', name: '坐下了', hint: '打完第 1 局', target: 1, rarity: 'bronze' },
  { id: 'ten', name: '十局', hint: '打完 10 局', target: 10, rarity: 'bronze' },
  { id: 'fifty', name: '半百', hint: '打完 50 局', target: 50, rarity: 'silver' },
  { id: 'hundred', name: '百局', hint: '打完 100 局', target: 100, rarity: 'gold' },
  { id: 'firstwin', name: '首胜', hint: '和朋友赢下第 1 局', target: 1, rarity: 'bronze' },
  { id: 'tenwins', name: '十胜', hint: '和朋友赢下 10 局', target: 10, rarity: 'silver' },
  { id: 'runnerup', name: '差一点', hint: '和朋友打，拿到 5 次第 2 名', target: 5, rarity: 'silver' },
  { id: 'party', name: '凑桌', hint: '和 3 位以上朋友同桌打完一局', target: 1, rarity: 'bronze' },
  { id: 'bigtable', name: '大桌', hint: '打完一局有 6 位以上真人的游戏', target: 1, rarity: 'gold' },
  { id: 'longnight', name: '长夜', hint: '打完一局 40 分钟以上的游戏', target: 1, rarity: 'bronze' },
  { id: 'marathon', name: '鏖战', hint: '打完一局 90 分钟以上的游戏', target: 1, rarity: 'silver' },
  { id: 'midnight', name: '子夜', hint: '北京时间 0 点到 5 点之间打完一局', target: 1, rarity: 'silver' },
  { id: 'variety', name: '杂食', hint: '玩过 5 款不同的游戏', target: 5, rarity: 'bronze' },
  { id: 'explorer', name: '博览', hint: '玩过 10 款不同的游戏', target: 10, rarity: 'gold' },
  { id: 'specialist', name: '专精', hint: '任意一款游戏的熟练度到「常客」', target: 20, rarity: 'gold' },
  { id: 'regular', name: '这周常来', hint: '同一周和朋友打完 3 局', target: 3, rarity: 'bronze' },
  { id: 'fourweeks', name: '老面孔', hint: '连续 4 周都和朋友打过', target: 4, rarity: 'silver' },
  { id: 'fullweek', name: '全勤周', hint: '一周里 3 个小目标全部完成', target: 3, rarity: 'silver' },
  { id: 'host', name: '东道主', hint: '用掉一张请客卡', target: 1, rarity: 'silver' },
  { id: 'champion', name: '周冠', hint: '某一周结束时，排在本周桌友榜第一', target: 1, rarity: 'gold' },
];

/** Minutes a match must really last for the marathon badge. */
export const MARATHON_MINUTES = 90;
/** Humans at one table for the big-table badge. */
export const BIG_TABLE_HUMANS = 6;

// ── Level stages ─────────────────────────────────────────────────────────────────────

export interface LevelTier {
  id: string;
  name: string;
  /** First level of this stage. */
  from: number;
}

/** Each stage has its own emblem; later stages are made of finer stuff. */
export const LEVEL_TIERS: readonly LevelTier[] = [
  { id: 'wood', name: '木牌', from: 1 },
  { id: 'bronze', name: '青铜', from: 5 },
  { id: 'silver', name: '白银', from: 10 },
  { id: 'gold', name: '赤金', from: 20 },
  { id: 'jade', name: '翠玉', from: 30 },
  { id: 'glaze', name: '琉璃', from: 40 },
  { id: 'star', name: '星辰', from: 50 },
  { id: 'sun', name: '日轮', from: 100 },
];

export function levelTier(level: number): LevelTier {
  let tier = LEVEL_TIERS[0];
  for (const t of LEVEL_TIERS) if (level >= t.from) tier = t;
  return tier;
}

/** Level range of a stage, e.g. "Lv.10–19" or "Lv.100 起". */
export function tierRange(t: LevelTier): string {
  const i = LEVEL_TIERS.indexOf(t);
  const next = LEVEL_TIERS[i + 1];
  return next ? `Lv.${t.from}–${next.from - 1}` : `Lv.${t.from} 起`;
}

// ── Time keys ────────────────────────────────────────────────────────────────────────

/** Monday of the Beijing-time week, as YYYY-MM-DD. */
export function beijingWeekKey(now = Date.now()): string {
  const d = new Date(now + 8 * 3_600_000);
  const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
  return new Date(d.getTime() - dow * 86_400_000).toISOString().slice(0, 10);
}
