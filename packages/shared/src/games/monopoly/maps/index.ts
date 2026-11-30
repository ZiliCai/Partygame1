import type { MonoMapDef } from '../types.js';
import { quick28 } from './quick28.js';
import { nanjing } from './nanjing.js';
import { greece } from './greece.js';
import { classic40 } from './classic40.js';
import { london } from './london.js';

export { monoReach, monoPassTolls, validateMonoMap } from './routes.js';
/** Maps offered in the lobby. */
export const MONO_MAPS: readonly MonoMapDef[] = [nanjing, greece, london];
/** No longer offered, but kept so games saved on them still restore. */
const RETIRED_MAPS: readonly MonoMapDef[] = [classic40, quick28];

export function monoGetMap(id: unknown): MonoMapDef {
  return MONO_MAPS.find(map => map.id === id) ?? RETIRED_MAPS.find(map => map.id === id) ?? MONO_MAPS[0];
}

/** True for maps players can still pick when opening a room. */
export function monoMapSelectable(id: unknown): boolean {
  return MONO_MAPS.some(map => map.id === id);
}
