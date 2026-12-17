export const ARCHIVE_FIELDS = ['拿谱人', '地点', '时刻'];
export const ARCHIVE_OPTIONS = [
  ['调律师', '女高音', '编舞师', '收藏家', '摄影师'],
  ['琴房', '花房', '露台', '衣帽间', '藏书楼'],
  ['23:45', '23:50', '23:55', '00:00'],
];
export const ARCHIVE_FILES = ['门房的口供', '钢琴旁的纸条', '侍者的账本', '失焦的底片', '遗落的录音', '寄错的请柬', '指挥的日记'];
export interface Predicate { field: number; group: number[] }
export interface Testimony {
  a: Predicate;
  b: Predicate | null;
  /** If there is just one clause it is affirmed. Otherwise exactly one or both/neither. */
  same: boolean;
}
export interface Dossier { id: number; details: Testimony[] }
export function agrees(test: Testimony, answer: number[]) {
  const check = (q: Predicate) => q.group.includes(answer[q.field]);
  return test.b === null ? check(test.a) : (check(test.a) === check(test.b)) === test.same;
}
export function clause(q: Predicate) {
  return ['拿谱的是', '发生在', '时间是'][q.field] + q.group.map((v) => ARCHIVE_OPTIONS[q.field][v]).join('或');
}
export function testimony(t: Testimony) {
  return t.b ? clause(t.a) + '，' + clause(t.b) + (t.same ? '。两句同真或同假。' : '。只有一句真。') : clause(t.a) + '。';
}
export const caseName = (a: number[]) => a.map((v, j) => ARCHIVE_OPTIONS[j][v]).join(' · ');
export function enumerateCases() {
  return ARCHIVE_OPTIONS[0].flatMap((_, a) => ARCHIVE_OPTIONS[1].flatMap((__, b) => ARCHIVE_OPTIONS[2].map((___, t) => [a, b, t])));
}
export interface CaseAttempt { answer: number[]; hits: number }
export function countMatches(first: number[], second: number[]) {
  return first.filter((x, j) => x === second[j]).length;
}
export function consistentCases(files: Dossier[], past: CaseAttempt[] = []) {
  const clues = files.flatMap((d) => d.details);
  return enumerateCases().filter((a) => clues.every((t) => agrees(t, a))
    && past.every((p) => countMatches(p.answer, a) === p.hits));
}
