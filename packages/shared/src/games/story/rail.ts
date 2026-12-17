import type { StoryChoice } from './types.js';

export const RAIL_CARS = ['车头', '餐车', '花房', '卧铺', '车尾'];
export const RAIL_MOVES = [
  { key: 'L', label: '向左', hint: '车内 1 格，车顶 2 格' },
  { key: 'R', label: '向右', hint: '车内 1 格，车顶 2 格' },
  { key: 'U', label: '翻窗', hint: '切换车内与车顶' },
  { key: 'P', label: '收发', hint: '空手取件，到站投递' },
  { key: 'S', label: '截件', hint: '空手拿同层对手的件' },
] as const;
export const RAIL_WEATHER = [
  { name: '山谷东风', text: '车顶邮差向左滑一格。' },
  { name: '大桥西风', text: '车顶邮差向右滑一格。' },
  { name: '隧道来袭', text: '车顶邮差全部回到车内。' },
  { name: '紧急刹车', text: '车内邮差向左滑一格。' },
  { name: '换班哨响', text: '余下动作按相反顺序执行。' },
  { name: '花市开张', text: '花房加开邮局，本轮投到花房多得 2 分。' },
];
export interface Parcel { to: number; value: number }
export interface Courier { car: number; roof: boolean; bag: Parcel | null; score: number; sent: number; bonuses: number }
export interface Train { riders: Courier[]; stock: Parcel[][] }
export interface Frame extends Train { label: string; notes: string[] }
export interface ExpressBoard extends Train {
  weather: number; priority: number; beats: number; contract: number | null; replay: Frame[]; limit: number;
}
export function railMoves(beats: number): StoryChoice[] {
  let paths: string[] = [''];
  for (let b = 0; b < beats; b++) paths = paths.flatMap((p) => RAIL_MOVES.map((m) => p + m.key));
  return paths.map((key) => ({
    key, label: [...key].map((k) => RAIL_MOVES.find((m) => m.key === k)!.label).join(' → '),
    hint: '依次执行，首拍后触发站台事件。',
  }));
}
const shift = (p: Courier, move: number) => { p.car = Math.max(0, Math.min(4, p.car + move)); };
export function wind(train: Train, weather: number) {
  for (const p of train.riders) {
    if (p.roof && weather < 2) shift(p, weather === 0 ? -1 : 1);
    if (weather === 2) p.roof = false;
    if (weather === 3 && !p.roof) shift(p, -1);
  }
}
export function executeRail(
  t: Train, i: number, k: string, contract: number, weather: number, name: (i: number) => string = () => '对手',
) {
  const p = t.riders[i];
  if (k === 'L' || k === 'R') {
    shift(p, (k === 'L' ? -1 : 1) * (p.roof ? 2 : 1));
    return '到' + RAIL_CARS[p.car];
  }
  if (k === 'U') {
    p.roof = !p.roof;
    return p.roof ? '上车顶' : '翻回车内';
  }
  if (k === 'S') {
    if (p.bag) return '已有包裹，无法截件';
    const victim = t.riders.find((q) => q !== p && q.car === p.car && q.roof === p.roof && q.bag);
    if (!victim) return '截了个空';
    p.bag = victim.bag;
    victim.bag = null;
    return '截到' + name(t.riders.indexOf(victim)) + '的包裹';
  }
  if (p.roof) return '车顶不能收发';
  if (!p.bag) {
    p.bag = t.stock[p.car].shift() ?? null;
    return p.bag ? '领到往' + RAIL_CARS[p.bag.to] + '的件' : '这里无件可取';
  }
  if (p.bag.to !== p.car) return '还没到' + RAIL_CARS[p.bag.to];
  const bonus = Number(p.car === contract);
  const gain = p.bag.value + bonus * 2 + (p.car === 2 && weather === 5 ? 2 : 0);
  p.score += gain;
  p.sent++;
  p.bonuses += bonus;
  p.bag = null;
  return '投递 +' + gain + ' 分';
}
/** What the station event did to each courier, for the log, the replay and the rehearsal. */
export function windMoves(before: Train, after: Train, name: (i: number) => string) {
  return after.riders.flatMap((p, i) => {
    const q = before.riders[i];
    if (q.roof && !p.roof) return [name(i) + '被赶回车内'];
    if (q.car !== p.car) return [name(i) + '滑到' + RAIL_CARS[p.car]];
    return [];
  });
}
/**
 * Personal rehearsal ignores opponents' unsubmitted moves. `notes` holds one result per beat;
 * `steps` also says where the station event moved you, between the first and second beat.
 */
export function rehearseRail(b: ExpressBoard, i: number, plan: string, name: (i: number) => string = () => '对手') {
  const t = structuredClone({ stock: b.stock, riders: b.riders });
  const steps: string[] = [];
  const notes = [...plan].map((k, j) => {
    const note = executeRail(t, i, k, b.contract!, b.weather, name);
    steps.push(note);
    if (j === 0) {
      const me = structuredClone(t.riders[i]);
      wind(t, b.weather);
      const now = t.riders[i];
      if (me.roof && !now.roof) steps.push(RAIL_WEATHER[b.weather].name + '，被赶回车内');
      else if (me.car !== now.car) steps.push(RAIL_WEATHER[b.weather].name + '，滑到' + RAIL_CARS[now.car]);
    }
    return note;
  });
  return { rider: t.riders[i], notes, steps };
}
