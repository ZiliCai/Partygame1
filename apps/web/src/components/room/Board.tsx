import { storyMap, type GameType } from '@partygame/shared';
import { Suspense } from 'react';
import {
  type RailwayView,
  type SixView,
  type LcView,
  type CitView,
  type ArkView,
  type GreedView,
  type CnView,
  type MonoView,
  type MosaicView,
  type DuelView,
  type FoundryView,
  type DriftView,
  type GomokuView,
  type XqView,
  type HoldemView,
  type DengyanView,
  type DdzView,
  type GdView,
  type DrawView,
  type IsleView,
  type AvView,
  type LbState,
  type FsState,
  type TalismanState,
  type GemsState,
  type LudoState,
  type RoomState,
  type ValleyState,
} from '@partygame/shared';
import { lazyPage } from '../../lib/lazyPage';
const StoryGameView = lazyPage(() => import('../story/StoryGameView'), 'StoryGameView');
const GemsGameView = lazyPage(() => import('../gems/GemsGameView'), 'GemsGameView');
const LudoGameView = lazyPage(() => import('../LudoGameView'), 'LudoGameView');
const ValleyGameView = lazyPage(() => import('../valley/ValleyGameView'), 'ValleyGameView');
const TalismanGameView = lazyPage(() => import('../talisman/TalismanGameView'), 'TalismanGameView');
const FengshengGameView = lazyPage(() => import('../fengsheng/FengshengGameView'), 'FengshengGameView');
const RailwayGameView = lazyPage(() => import('../railway/RailwayGameView'), 'RailwayGameView');
const SixthGameView = lazyPage(() => import('../sixth/SixthGameView'), 'SixthGameView');
const LastcardGameView = lazyPage(() => import('../lastcard/LastcardGameView'), 'LastcardGameView');
const CitadelsGameView = lazyPage(() => import('../citadels/CitadelsGameView'), 'CitadelsGameView');
const ArkNovaGameView = lazyPage(() => import('../arknova/ArkNovaGameView'), 'ArkNovaGameView');
const GreedGameView = lazyPage(() => import('../greed/GreedGameView'), 'GreedGameView');
const CnGameView = lazyPage(() => import('../codenames/CnGameView'), 'CnGameView');
const MonoGameView = lazyPage(() => import('../monopoly/MonoGameView'), 'MonoGameView');
const MosaicGameView = lazyPage(() => import('../mosaic/MosaicGameView'), 'MosaicGameView');
const DuelGameView = lazyPage(() => import('../duel/DuelGameView'), 'DuelGameView');
const FoundryGameView = lazyPage(() => import('../foundry/FoundryGameView'), 'FoundryGameView');
const DriftGameView = lazyPage(() => import('../drift/DriftGameView'), 'DriftGameView');
const GomokuGameView = lazyPage(() => import('../gomoku/GomokuGameView'), 'GomokuGameView');
const XiangqiGameView = lazyPage(() => import('../xiangqi/XiangqiGameView'), 'XiangqiGameView');
const HoldemGameView = lazyPage(() => import('../holdem/HoldemGameView'), 'HoldemGameView');
const DengyanGameView = lazyPage(() => import('../dengyan/DengyanGameView'), 'DengyanGameView');
const DdzGameView = lazyPage(() => import('../doudizhu/DdzGameView'), 'DdzGameView');
const GdGameView = lazyPage(() => import('../guandan/GdGameView'), 'GdGameView');
const DrawGameView = lazyPage(() => import('../draw/DrawGameView'), 'DrawGameView');
const IsleGameView = lazyPage(() => import('../isle/IsleGameView'), 'IsleGameView');
const AvalonGameView = lazyPage(() => import('../avalon/AvalonGameView'), 'AvalonGameView');
const LuckyboxGameView = lazyPage(() => import('../luckybox/LuckyboxGameView'), 'LuckyboxGameView');

type BoardProps = {
  room: RoomState;
  coaching: boolean;
  mySeatIndex: number | null;
  onAction: (action: unknown) => Promise<void>;
  onEmote: (emoteId: string) => void;
  onError: (message: string) => void;
  onRematch: () => void;
  onLeave: () => void;
};

/** The wire format varies by game. Type at the boundary and keep all shared controls common. */
const boards: Record<GameType, (p: BoardProps) => React.ReactElement> = {
  ...storyMap(() => (p: BoardProps) => <StoryGameView {...p} />),
  gems: (p) => <GemsGameView {...p} state={p.room.game as GemsState} />,
  valley: (p) => <ValleyGameView {...p} state={p.room.game as ValleyState} />,
  talisman: (p) => <TalismanGameView {...p} state={p.room.game as TalismanState} />,
  fengsheng: (p) => <FengshengGameView {...p} state={p.room.game as FsState} />,
  railway: (p) => <RailwayGameView {...p} view={p.room.game as RailwayView} result={p.room.result} />,
  arknova: (p) => (
    <ArkNovaGameView
      {...p}
      view={p.room.game as ArkView}
      result={p.room.result}
      isSpectator={p.mySeatIndex === null}
    />
  ),
  citadels: (p) => (
    <CitadelsGameView
      {...p}
      view={p.room.game as CitView}
      result={p.room.result}
      isSpectator={p.mySeatIndex === null}
    />
  ),
  avalon: (p) => (
    <AvalonGameView
      {...p}
      view={p.room.game as AvView}
      result={p.room.result}
      isSpectator={p.mySeatIndex === null}
    />
  ),
  isle: (p) => <IsleGameView {...p} view={p.room.game as IsleView} />,
  lastcard: (p) => <LastcardGameView {...p} view={p.room.game as LcView} />,
  drift: (p) => <DriftGameView {...p} view={p.room.game as DriftView} />,
  gomoku: (p) => <GomokuGameView {...p} view={p.room.game as GomokuView} />,
  xiangqi: (p) => <XiangqiGameView {...p} view={p.room.game as XqView} />,
  holdem: (p) => <HoldemGameView {...p} view={p.room.game as HoldemView} />,
  doudizhu: (p) => <DdzGameView {...p} view={p.room.game as DdzView} />,
  guandan: (p) => <GdGameView {...p} view={p.room.game as GdView} />,
  dengyan: (p) => <DengyanGameView {...p} view={p.room.game as DengyanView} />,
  draw: (p) => <DrawGameView {...p} view={p.room.game as DrawView} />,
  foundry: (p) => <FoundryGameView {...p} view={p.room.game as FoundryView} />,
  duel: (p) => <DuelGameView {...p} view={p.room.game as DuelView} />,
  mosaic: (p) => <MosaicGameView {...p} view={p.room.game as MosaicView} />,
  monopoly: (p) => <MonoGameView {...p} view={p.room.game as MonoView} />,
  codenames: (p) => <CnGameView {...p} view={p.room.game as CnView} />,
  greed: (p) => <GreedGameView {...p} view={p.room.game as GreedView} />,
  sixth: (p) => <SixthGameView {...p} view={p.room.game as SixView} />,
  luckybox: (p) => <LuckyboxGameView {...p} state={p.room.game as LbState} />,
  ludo: (p) => (
    <LudoGameView
      {...p}
      state={p.room.game as LudoState}
      onRoll={() => p.onAction({ type: 'roll' })}
      onMove={(pieceId) => void p.onAction({ type: 'move', pieceId }).catch(() => {})}
    />
  ),
};
export function Board(props: BoardProps) {
  return (
    <Suspense fallback={<p className="on-table self-center mt-10 rounded-full px-4 py-2 text-sm">正在摆桌子…</p>}>
      {boards[props.room.gameType](props)}
    </Suspense>
  );
}
