import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
export const resultDir = new URL('./results/', import.meta.url);
export function archivePath(stage: string) {
  const compressed = stage === 'screen' || stage === 'refine' || stage === 'calibrate';
  return new URL(stage + (compressed ? '.json.gz' : '.json'), resultDir);
}
export function archived(stage: string) {
  const path = archivePath(stage);
  if (!existsSync(path))
    return [];
  const bytes = readFileSync(path);
  return JSON.parse((path.href.endsWith('.gz') ? gunzipSync(bytes) : bytes).toString());
}
