import { storyMap, type GameType, type RoomState } from '@partygame/shared';
import { Suspense } from 'react';
import { lazyPage } from '../../lib/lazyPage';
export type RuleProps = { room: RoomState; isHost: boolean; update: (config: unknown) => void };
const StoryRules = lazyPage(() => import('../story/StoryRules'), 'StoryRules');
const settings: Record<GameType, React.ComponentType<RuleProps>> = {
  ...storyMap(() => StoryRules),
  arknova: lazyPage(() => import('./ArknovaRules'), 'ArknovaRules'),
  citadels: lazyPage(() => import('./CitadelsRules'), 'CitadelsRules'),
  avalon: lazyPage(() => import('./AvalonRules'), 'AvalonRules'),
  lastcard: lazyPage(() => import('./LastcardRules'), 'LastcardRules'),
  isle: lazyPage(() => import('./SimpleRules'), 'IsleRules'),
  drift: lazyPage(() => import('./DriftRules'), 'DriftRules'),
  gomoku: lazyPage(() => import('./GomokuRules'), 'GomokuRules'),
  xiangqi: lazyPage(() => import('./GomokuRules'), 'GomokuRules'),
  draw: lazyPage(() => import('./SimpleRules'), 'DrawRules'),
  doudizhu: lazyPage(() => import('./SimpleRules'), 'DoudizhuRules'),
  guandan: lazyPage(() => import('./SimpleRules'), 'GuandanRules'),
  dengyan: lazyPage(() => import('./SimpleRules'), 'DengyanRules'),
  holdem: lazyPage(() => import('./SimpleRules'), 'HoldemRules'),
  foundry: lazyPage(() => import('./SimpleRules'), 'FoundryRules'),
  duel: lazyPage(() => import('./DuelRules'), 'DuelRules'),
  mosaic: lazyPage(() => import('./MosaicRules'), 'MosaicRules'),
  monopoly: lazyPage(() => import('./SimpleRules'), 'MonopolyRules'),
  codenames: lazyPage(() => import('./CodenamesRules'), 'CodenamesRules'),
  greed: lazyPage(() => import('./GreedRules'), 'GreedRules'),
  sixth: lazyPage(() => import('./SimpleRules'), 'SixthRules'),
  railway: lazyPage(() => import('./SimpleRules'), 'RailwayRules'),
  luckybox: lazyPage(() => import('./SimpleRules'), 'LuckyboxRules'),
  fengsheng: lazyPage(() => import('./SimpleRules'), 'FengshengRules'),
  talisman: lazyPage(() => import('./SimpleRules'), 'TalismanRules'),
  valley: lazyPage(() => import('./SimpleRules'), 'ValleyRules'),
  gems: lazyPage(() => import('./SimpleRules'), 'GemsRules'),
  ludo: lazyPage(() => import('./LudoRules'), 'LudoRules'),
};
export function HouseRules(p: RuleProps) {
  const Rules = settings[p.room.gameType];
  return (
    <Suspense fallback={<p>正在读取房规…</p>}>
      <Rules {...p} />
    </Suspense>
  );
}
