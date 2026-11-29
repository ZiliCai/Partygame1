import { existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
type Counter = { entries: number, wins: number, rolls?: number, twoDice?: number };
export type RecordRow = {
  stage: string, variant: string, n: number, group: string, seed: number, games: number, completed: number,
  rounds: number, roundsSquared: number, winsByPosition: number[], windmillOwners: number, windmillGames: number,
  rolls: number, twoDice: number, copies: number, highCopies: number, exhaustedOnly: number,
  lateWithLow: number, lateLowKinds: number, lateBuildWindows: number,
  routes: Record<string, Counter>, buildings: Record<string, { copies: number, gamesBought: number }>,
  timing?: { node:string, platform:string, arch:string, all: { decisions: number, p95ms: number, maxMs: number }, phases: Record<string, { decisions: number, p95ms: number, maxMs: number }> },
};
export const dir = fileURLToPath(new URL('./results/', import.meta.url));
export const key = (d: RecordRow) => [d.stage, d.variant, d.n, d.group].join('-');
export function records(stage: string) {
  const archive = dir + stage + '.json.gz';
  const saved: RecordRow[] = existsSync(archive) ? JSON.parse(gunzipSync(readFileSync(archive)).toString()) : [];
  const merged = new Map(saved.map(d => [key(d), d]));
  for (const f of readdirSync(dir).filter(f => f.startsWith(stage + '-') && f.endsWith('.json'))) {
    const record = JSON.parse(readFileSync(dir + f, 'utf8')) as RecordRow;
    merged.set(key(record), record);
  }
  return [...merged.values()].sort((a, b) => key(a).localeCompare(key(b), 'en'));
}
export function archive(stage: string, rows: RecordRow[]) {
  const file = dir + stage + '.json.gz';
  writeFileSync(file + '.tmp', gzipSync(JSON.stringify(rows) + '\n'));
  renameSync(file + '.tmp', file);
}
