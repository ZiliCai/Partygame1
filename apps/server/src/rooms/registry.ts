import {
  GAME_CATALOG,
  STORY_ENGINES,
  type GameType,
  type GameEngine,
  ludoEngine,
  gemsEngine,
  valleyEngine,
  talismanEngine,
  fengshengEngine,
  luckyboxEngine,
  railwayEngine,
  sixthEngine,
  isleEngine,
  avalonEngine,
  lastcardEngine,
  citadelsEngine,
  arknovaEngine,
  greedEngine,
  codenamesEngine,
  monopolyEngine,
  mosaicEngine,
  duelEngine,
  foundryEngine,
  driftEngine,
  gomokuEngine,
  xiangqiEngine,
  holdemEngine,
  dengyanEngine,
  drawEngine,
  doudizhuEngine,
  guandanEngine,
} from '@partygame/shared';

export const ENGINES: Record<GameType, GameEngine<any, any, any, any>> = {
  ...STORY_ENGINES,
  ludo: ludoEngine,
  gems: gemsEngine,
  valley: valleyEngine,
  talisman: talismanEngine,
  fengsheng: fengshengEngine,
  luckybox: luckyboxEngine,
  railway: railwayEngine,
  sixth: sixthEngine,
  isle: isleEngine,
  avalon: avalonEngine,
  lastcard: lastcardEngine,
  citadels: citadelsEngine,
  arknova: arknovaEngine,
  greed: greedEngine,
  codenames: codenamesEngine,
  monopoly: monopolyEngine,
  mosaic: mosaicEngine,
  duel: duelEngine,
  foundry: foundryEngine,
  drift: driftEngine,
  gomoku: gomokuEngine,
  xiangqi: xiangqiEngine,
  holdem: holdemEngine,
  dengyan: dengyanEngine,
  draw: drawEngine,
  doudizhu: doudizhuEngine,
  guandan: guandanEngine,
};

/** Seat range for a game, from the catalog. */
export function seatLimits(gameType: GameType): { min: number; max: number } {
  const g = GAME_CATALOG.find((x) => x.id === gameType);
  return { min: Math.max(1, g?.minPlayers ?? 2), max: g?.maxPlayers ?? 4 };
}

/** Big tables (风声 9, 幸运盒子 12) open with 4 seats; the host adds more as needed. */
export function defaultSeats(gameType: GameType): number {
  const { min, max } = seatLimits(gameType);
  return Math.min(max, Math.max(min, 4));
}
