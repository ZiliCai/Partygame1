import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Coins,
  Copy,
  Eye,
  Leaf,
  Play,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Ticket,
  Trash2,
  UserPlus,
  Volume2,
  VolumeX,
  X,
  Zap,
  Sailboat,
  Heart,
  HeartCrack,
  LifeBuoy,
  MessageCircleQuestion,
  Palette,
  Pencil,
} from 'lucide-react';
import {
  BOT_LEVEL_NAMES,
  RAIL_BOT_DESCRIPTIONS, type RailwayView,
  SIX_BOT_DESCRIPTIONS, type SixView,
  LC_BOT_DESCRIPTIONS, type LcConfig, type LcView,
  CIT_BOT_DESCRIPTIONS, type CitConfig, type CitView,
  ARK_BOT_DESCRIPTIONS, type ArkConfig, type ArkMapPreset, type ArkView,
  GREED_BOT_DESCRIPTIONS, type GreedConfig, type GreedView,
  CN_BOT_DESCRIPTIONS, type CnConfig, type CnView,
  MONO_BOT_DESCRIPTIONS, type MonoConfig, type MonoView,
  MOSAIC_BOT_DESCRIPTIONS, type MosaicConfig, type MosaicView,
  DUEL_BOT_DESCRIPTIONS, type DuelConfig, type DuelView,
  FOUNDRY_BOT_DESCRIPTIONS, type FoundryConfig, type FoundryView,
  DRIFT_BOT_DESCRIPTIONS, type DriftConfig, type DriftView,
  GOMOKU_BOT_DESCRIPTIONS, type GomokuConfig, type GomokuView,
  XQ_BOT_DESCRIPTIONS, type XqConfig, type XqView,
  HOLDEM_BOT_DESCRIPTIONS, type HoldemConfig, type HoldemView,
  DENGYAN_BOT_DESCRIPTIONS, type DengyanConfig, type DengyanView,
  DDZ_BOT_DESCRIPTIONS, type DdzConfig, type DdzView,
  GD_BOT_DESCRIPTIONS, type GdConfig, type GdView,
  type DrawConfig, type DrawView, gameAllowsBots,
  ISLE_BOT_DESCRIPTIONS, type IsleView,
  AV_BOT_DESCRIPTIONS, AV_FACTION_COUNTS, formatAvRoleLineup, resolveAvRoles, type AvConfig, type AvView,
  LB_BOT_LEVEL_DESCRIPTIONS,
  type LbState,
  FS_BOT_LEVEL_DESCRIPTIONS,
  type FsConfig,
  type FsState,
  VALLEY_BOT_LEVEL_DESCRIPTIONS,
  TALISMAN_BOT_LEVEL_DESCRIPTIONS,
  SPELL_IDS,
  type TalismanConfig,
  type TalismanState,
  type BotLevel,
  GAME_CATALOG,
  TABLE_THEMES,
  gameSupportsBotLevels,
  isSupporter,
  GEM_COLORS,
  GEM_META,
  normalizeRoomCode,
  type ConfettiBroadcast,
  type PrankBroadcast,
  type EmoteBroadcast,
  type GemsConfig,
  type GemsState,
  type LudoConfig,
  type LudoState,
  type RoomState,
  type ValleyState,
} from '@partygame/shared';
import { useAuth } from '../context/AuthContext';
import { api, isAuthRejected, setStoredLastRoom } from '../lib/api';
import { emitAck, getSocket, SocketAckError } from '../lib/socket';
import { lazyPage } from '../lib/lazyPage';
import { sound } from '../lib/sound';
import { AddBotButton, BotLevelSheet } from '../components/AddBotButton';
import { AvatarBadge } from '../components/AvatarBadge';
import { LevelTag, TitleTag } from '../components/GrowthBits';
import { EmoteButton, EmoteOverlay } from '../components/EmoteBar';
import { MembershipSheet, type MembershipSheetProps } from '../components/MembershipSheet';
import { InlineGem } from '../components/gems/GemPieces';
import { SpellTile } from '../components/talisman/TalismanPieces';
import { Flame } from '../components/sixth/SixPieces';
import { GemIcon, RelicIcon, TorchIcon } from '../components/greed/GreedPieces';
import { BlueSealIcon, KeyEyeIcon, RedSealIcon } from '../components/codenames/CnPieces';
import { MonoSettings } from '../components/monopoly/MonoSettings';
import { BanknoteIcon, HotelIcon, HouseIcon } from '../components/monopoly/MonoPieces';
import { MosaicTile } from '../components/mosaic/MosaicPieces';
import { ShieldIcon as DuelShieldIcon, VpIcon as DuelVpIcon, WonderCrownIcon } from '../components/duel/DuelPieces';
import { FoundrySettings } from '../components/foundry/FoundrySettings';
import { BeerBarrel, CoalCube, IronCube } from '../components/foundry/FoundryPieces';
import { LcCardFace } from '../components/lastcard/LcCard';
import { StoneIcon } from '../components/gomoku/GomokuBoard';
import { XqPieceIcon } from '../components/xiangqi/XiangqiBoard';
import { ChipIcon as HoldemChipIcon, DealerButton as HoldemDealerBtn } from '../components/holdem/HoldemCards';
import { HoldemSettings } from '../components/holdem/HoldemSettings';
import { DyDeckIcon, DyJokerBadge } from '../components/dengyan/DengyanCards';
import { DengyanSettings } from '../components/dengyan/DengyanSettings';
import { DdzSettings, GdSettings } from '../components/climb/ClimbSettings';
import { DrawSettings } from '../components/draw/DrawSettings';
import { CitCoinIcon, CitCrownIcon } from '../components/citadels/CitPieces';
import { ResIcon } from '../components/isle/IslePieces';
import { TokenCrown, TokenFail, TokenLady, TokenSuccess } from '../components/avalon/AvPieces';
import { MemberMark } from '../components/MemberMark';
import { BonusIcon } from '../components/luckybox/LuckyboxPieces';
import { CATEGORY_STYLE, CoinIcon } from '../components/valley/ValleyPieces';
import { SettlementModal } from '../components/SettlementModal';
import { ConfettiOverlay, TreatBar } from '../components/GrowthItems';
import { rememberGame } from '../lib/recentGames';
import { PrankContext, ShopSheet, ThrowLayer, ThrowTaps, type PrankApi } from '../components/Pranks';
import { AiLevelChip, AiMark } from '../components/AiMark';

// Each game's screen is its own file, downloaded when a game of that kind starts.
const GemsGameView = lazyPage(() => import('../components/gems/GemsGameView'), 'GemsGameView');
const LudoGameView = lazyPage(() => import('../components/LudoGameView'), 'LudoGameView');
const ValleyGameView = lazyPage(() => import('../components/valley/ValleyGameView'), 'ValleyGameView');
const TalismanGameView = lazyPage(() => import('../components/talisman/TalismanGameView'), 'TalismanGameView');
const FengshengGameView = lazyPage(() => import('../components/fengsheng/FengshengGameView'), 'FengshengGameView');
const RailwayGameView = lazyPage(() => import('../components/railway/RailwayGameView'), 'RailwayGameView');
const SixthGameView = lazyPage(() => import('../components/sixth/SixthGameView'), 'SixthGameView');
const LastcardGameView = lazyPage(() => import('../components/lastcard/LastcardGameView'), 'LastcardGameView');
const CitadelsGameView = lazyPage(() => import('../components/citadels/CitadelsGameView'), 'CitadelsGameView');
const ArkNovaGameView = lazyPage(() => import('../components/arknova/ArkNovaGameView'), 'ArkNovaGameView');
const GreedGameView = lazyPage(() => import('../components/greed/GreedGameView'), 'GreedGameView');
const CnGameView = lazyPage(() => import('../components/codenames/CnGameView'), 'CnGameView');
const MonoGameView = lazyPage(() => import('../components/monopoly/MonoGameView'), 'MonoGameView');
const MosaicGameView = lazyPage(() => import('../components/mosaic/MosaicGameView'), 'MosaicGameView');
const DuelGameView = lazyPage(() => import('../components/duel/DuelGameView'), 'DuelGameView');
const FoundryGameView = lazyPage(() => import('../components/foundry/FoundryGameView'), 'FoundryGameView');
const DriftGameView = lazyPage(() => import('../components/drift/DriftGameView'), 'DriftGameView');
const GomokuGameView = lazyPage(() => import('../components/gomoku/GomokuGameView'), 'GomokuGameView');
const XiangqiGameView = lazyPage(() => import('../components/xiangqi/XiangqiGameView'), 'XiangqiGameView');
const HoldemGameView = lazyPage(() => import('../components/holdem/HoldemGameView'), 'HoldemGameView');
const DengyanGameView = lazyPage(() => import('../components/dengyan/DengyanGameView'), 'DengyanGameView');
const DdzGameView = lazyPage(() => import('../components/doudizhu/DdzGameView'), 'DdzGameView');
const GdGameView = lazyPage(() => import('../components/guandan/GdGameView'), 'GdGameView');
const DrawGameView = lazyPage(() => import('../components/draw/DrawGameView'), 'DrawGameView');
const IsleGameView = lazyPage(() => import('../components/isle/IsleGameView'), 'IsleGameView');
const AvalonGameView = lazyPage(() => import('../components/avalon/AvalonGameView'), 'AvalonGameView');
const LuckyboxGameView = lazyPage(() => import('../components/luckybox/LuckyboxGameView'), 'LuckyboxGameView');

export function RoomPage() {
  const { code: rawCode = '' } = useParams<{ code: string }>();
  // Links may be typed or shared in lowercase / with dashes; always work with the canonical code
  const code = normalizeRoomCode(rawCode);
  const navigate = useNavigate();

  useEffect(() => {
    if (rawCode && rawCode !== code) navigate(`/room/${code}`, { replace: true });
  }, [rawCode, code, navigate]);
  const {
    user,
    loading: authLoading,
    refreshUser,
    freeDailyFriendMatches,
    hardBotMembersOnly,
    refreshQuota,
    setRoomThemeOverride,
  } = useAuth();

  const [room, setRoom] = useState<RoomState | null>(null);
  const [role, setRole] = useState<'player' | 'spectator'>('player');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [levelSeat, setLevelSeat] = useState<number | null>(null);
  const [memberSheet, setMemberSheet] = useState<{ reason: MembershipSheetProps['reason']; message?: string } | null>(
    null,
  );
  const [copied, setCopied] = useState(false);
  const [showSettlement, setShowSettlement] = useState(false);
  const [muted, setMuted] = useState(sound.isMuted());
  const [emotes, setEmotes] = useState<EmoteBroadcast[]>([]);
  const [confetti, setConfetti] = useState<ConfettiBroadcast[]>([]);
  /** Throws in flight; each removes itself when its scene ends. */
  const [pranks, setPranks] = useState<PrankBroadcast[]>([]);
  const [shopOpen, setShopOpen] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  const syncRoom = useCallback(async () => {
    if (!code || !user) return;
    try {
      const socket = getSocket();
      const res = await emitAck<{ room: RoomState; role: 'player' | 'spectator' }>((cb) =>
        socket.emit('room:join', { code }, cb),
      );
      setRoom(res.room);
      rememberGame(res.room.gameType);
      setRole(res.role);
      setStoredLastRoom(res.room.code);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : '无法加入该房间');
      setStoredLastRoom(null);
    } finally {
      setLoading(false);
    }
  }, [code, user]);

  useEffect(() => {
    if (authLoading || !user) return;
    const socket = getSocket();

    const onRoomState = (nextRoom: RoomState) => {
      if (nextRoom.code !== code) return;
      setRoom(nextRoom);
      const isSeated = nextRoom.seats.some((s) => s.userId === user.id);
      setRole(isSeated ? 'player' : 'spectator');
    };

    const onEmote = (emote: EmoteBroadcast) => {
      if (emote.roomCode !== code) return;
      sound.playEmote();
      setEmotes((prev) => [...prev.slice(-3), emote]);
      setTimeout(() => {
        setEmotes((prev) => prev.filter((item) => item.id !== emote.id));
      }, 2800);
    };

    const onConfetti = (c: ConfettiBroadcast) => {
      if (c.roomCode !== code) return;
      sound.playEmote();
      setConfetti((prev) => [...prev.slice(-2), c]);
      setTimeout(() => setConfetti((prev) => prev.filter((x) => x.id !== c.id)), 4000);
    };

    const onPrank = (p: PrankBroadcast) => {
      if (p.roomCode !== code) return;
      // A storm of throws stays playable: the oldest scenes give way.
      setPranks((prev) => [...prev.slice(-11), p]);
    };

    const onConnect = () => {
      setOffline(false);
      void syncRoom();
    };

    const onClosed = (payload: { code: string; reason: string }) => {
      if (payload.code !== code) return;
      setStoredLastRoom(null);
      setRoom(null);
      setError(payload.reason);
    };

    const onNotice = (payload: { code: string; text: string }) => {
      if (payload.code === code) showToast(payload.text);
    };

    let left = false;
    // The server hung up on purpose, so socket.io will not reconnect by itself. Either it is restarting
    // (try again until it is back) or this login is no longer valid (find out who we are now).
    const recover = async () => {
      while (!left && !socket.connected) {
        try {
          await api.me();
          if (!left) socket.connect();
          return;
        } catch (err) {
          if (isAuthRejected(err)) {
            if (!left) void refreshUser();
            return;
          }
        }
        await new Promise((r) => setTimeout(r, 1500));
      }
    };

    const onDisconnect = (reason: string) => {
      setOffline(true);
      if (reason === 'io server disconnect') void recover();
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        if (!socket.connected) socket.connect();
        void syncRoom();
      }
    };

    socket.on('room:state', onRoomState);
    socket.on('room:emote', onEmote);
    socket.on('room:confetti', onConfetti);
    socket.on('room:prank', onPrank);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room:closed', onClosed);
    socket.on('room:notice', onNotice);
    document.addEventListener('visibilitychange', onVisibility);

    void syncRoom();

    return () => {
      left = true;
      socket.off('room:state', onRoomState);
      socket.off('room:emote', onEmote);
      socket.off('room:confetti', onConfetti);
      socket.off('room:prank', onPrank);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room:closed', onClosed);
      socket.off('room:notice', onNotice);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [authLoading, code, refreshUser, showToast, syncRoom, user]);

  const ludoState = room?.game as LudoState | null;

  // Let the last move animation finish before the settlement modal pops up
  useEffect(() => {
    if (room?.status !== 'finished') {
      setShowSettlement(false);
      return;
    }
    const id = setTimeout(() => setShowSettlement(true), 2600);
    return () => clearTimeout(id);
  }, [room?.status]);

  useEffect(() => {
    const theme = room?.tableTheme && room.tableTheme !== 'classic' ? room.tableTheme : null;
    setRoomThemeOverride(theme);
    return () => setRoomThemeOverride(null);
  }, [room?.tableTheme, setRoomThemeOverride]);

  // Starting uses quota; finishing can use a treat card and level-ups give items.
  useEffect(() => {
    if (room?.status === 'playing' || room?.status === 'finished') void refreshQuota();
  }, [room?.status, refreshQuota]);

  const mySeat = useMemo(
    () => room?.seats.find((s) => s.userId === user?.id) ?? null,
    [room, user],
  );

  const handleLeave = async () => {
    try {
      const socket = getSocket();
      await emitAck((cb) => socket.emit('room:leave', { code }, cb));
    } catch {
      // ignore
    }
    setStoredLastRoom(null);
    navigate('/');
  };

  const handleCopyInvite = async () => {
    const shareUrl = `${window.location.origin}/room/${code}`;
    const gameName = GAME_CATALOG.find((g) => g.id === room?.gameType)?.name ?? '桌游';
    const inviteText = `我在 partygame 开了【${gameName}】房间，房间号：${code}，点开链接直接上桌：${shareUrl}`;
    try {
      await navigator.clipboard.writeText(inviteText);
      setCopied(true);
      showToast('已复制邀请链接，快去微信群粘贴吧');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast(`房间号 ${code}，可手动复制地址栏链接分享`);
    }
  };

  const sendRoomCommand = async (fn: () => Promise<unknown>) => {
    sound.unlock();
    try {
      await fn();
    } catch (err) {
      if (err instanceof SocketAckError && err.code === 'QUOTA_EXCEEDED') {
        setMemberSheet({ reason: 'quota', message: err.message });
        return;
      }
      if (err instanceof SocketAckError && err.code === 'MEMBER_REQUIRED') {
        setMemberSheet({ reason: 'hard_bot', message: err.message });
        return;
      }
      showToast(err instanceof Error ? err.message : '操作失败');
    }
  };

  const handleRoll = async () => {
    if (!room) return;
    sound.unlock();
    try {
      const socket = getSocket();
      await emitAck((cb) =>
        socket.emit('game:action', { code: room.code, action: { type: 'roll' } }, cb),
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : '掷骰失败');
      throw err;
    }
  };

  const sendGameAction = async (action: unknown) => {
    if (!room) return;
    sound.unlock();
    try {
      const socket = getSocket();
      await emitAck((cb) => socket.emit('game:action', { code: room.code, action }, cb));
    } catch (err) {
      showToast(err instanceof Error ? err.message : '操作失败');
      throw err;
    }
  };

  const handleMovePiece = async (pieceId: number) => {
    if (!room) return;
    sound.unlock();
    try {
      const socket = getSocket();
      await emitAck((cb) =>
        socket.emit('game:action', { code: room.code, action: { type: 'move', pieceId } }, cb),
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : '移动失败');
    }
  };

  if (loading || authLoading) {
    return (
      <div className="app-shell flex items-center justify-center text-sm text-[#574C41]">
        <span className="on-table rounded-full px-4 py-2">
        正在进入房间 #{code}...
        </span>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className="app-shell max-w-md mx-auto px-4 flex flex-col items-center justify-center text-center">
        <p className="text-base font-bold text-[#2C241D] mb-2">{error ?? '房间不存在'}</p>
        <p className="text-xs text-[#786B5D] mb-5">请确认房间号是否正确，或返回大厅重新开房。</p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="rounded-xl bg-[#D97706] text-white px-5 py-2.5 text-sm font-semibold fx-ripple"
        >
          返回首页
        </button>
      </div>
    );
  }

  const ludoConfig = room.config as LudoConfig;
  const gemsConfig = room.config as GemsConfig;
  const gameName = GAME_CATALOG.find((g) => g.id === room.gameType)?.name ?? '桌游';
  const isGems = room.gameType === 'gems';
  const isValley = room.gameType === 'valley';
  const isTalisman = room.gameType === 'talisman';
  const talismanConfig = room.config as TalismanConfig;
  const isFengsheng = room.gameType === 'fengsheng';
  const fsConfig = room.config as FsConfig;
  const isRailway = room.gameType === 'railway';
  const isLuckybox = room.gameType === 'luckybox';
  const isSixth = room.gameType === 'sixth';
  const isIsle = room.gameType === 'isle';
  const isAvalon = room.gameType === 'avalon';
  const avConfig = room.config as AvConfig;
  const isLastcard = room.gameType === 'lastcard';
  const lcConfig = room.config as LcConfig;
  const isCitadels = room.gameType === 'citadels';
  const citConfig = room.config as CitConfig;
  const isArknova = room.gameType === 'arknova';
  const arkConfig = room.config as ArkConfig;
  const isGreed = room.gameType === 'greed';
  const greedConfig = room.config as GreedConfig;
  const isCodenames = room.gameType === 'codenames';
  const cnConfig = room.config as CnConfig;
  const isMonopoly = room.gameType === 'monopoly';
  const monoConfig = room.config as MonoConfig;
  const isMosaic = room.gameType === 'mosaic';
  const mosaicConfig = room.config as MosaicConfig;
  const isDuel = room.gameType === 'duel';
  const duelConfig = room.config as DuelConfig;
  const isFoundry = room.gameType === 'foundry';
  const foundryConfig = room.config as FoundryConfig;
  const isDrift = room.gameType === 'drift';
  const driftConfig = room.config as DriftConfig;
  const isGomoku = room.gameType === 'gomoku';
  const isXiangqi = room.gameType === 'xiangqi';
  const isHoldem = room.gameType === 'holdem';
  const holdemConfig = room.config as HoldemConfig;
  const isDengyan = room.gameType === 'dengyan';
  const dengyanConfig = room.config as DengyanConfig;
  const isDoudizhu = room.gameType === 'doudizhu';
  const ddzConfig = room.config as DdzConfig;
  const isGuandan = room.gameType === 'guandan';
  const gdConfig = room.config as GdConfig;
  const isDraw = room.gameType === 'draw';
  const drawConfig = room.config as DrawConfig;
  const allowsBots = gameAllowsBots(room.gameType);
  const classicConfig = room.config as GomokuConfig | XqConfig;
  const isHost = Boolean(mySeat?.isHost);
  const humanCount = room.seats.filter((s) => !s.isBot).length;
  const sharedThemeName =
    room.tableTheme && room.tableTheme !== 'classic'
      ? TABLE_THEMES.find((t) => t.id === room.tableTheme)?.name
      : null;
  const hostQuotaUsed = room.hostDailyFriendMatchesUsed ?? 0;
  const hostQuotaLeft = Math.max(0, freeDailyFriendMatches - hostQuotaUsed);
  // Deleted accounts never come back, but their seat is played by a bot just the same.
  const awaySeats = room.seats.filter((s) => !s.isBot && !s.connected && s.userId !== user?.id);
  const supportsBotLevels = gameSupportsBotLevels(room.gameType);
  const seatRange = GAME_CATALOG.find((g) => g.id === room.gameType);
  const canAddSeat = isHost && room.status === 'waiting' && room.maxSeats < (seatRange?.maxPlayers ?? room.maxSeats);
  const canRemoveSeat = isHost && room.maxSeats > Math.max(seatRange?.minPlayers ?? 1, room.seats.length);
  const setSeats = (count: number) => {
    void sendRoomCommand(() => emitAck((cb) => getSocket().emit('room:set_seats', { code: room.code, count }, cb)));
  };
  const addBot = (level?: BotLevel) => {
    void sendRoomCommand(() => emitAck((cb) => getSocket().emit('room:add_bot', { code: room.code, level }, cb)));
  };

  const prankApi: PrankApi = {
    room,
    meId: user?.id ?? null,
    prank: async (item, target, opts) => {
      sound.unlock();
      await emitAck((cb) => getSocket().emit('room:prank', { code: room.code, item, target, ...opts }, cb));
      if (!opts?.free) void refreshQuota();
    },
    notify: showToast,
  };
  const confettiFrom = (p: PrankBroadcast) => {
    const c: ConfettiBroadcast = { id: p.id, roomCode: p.roomCode, userId: '', nickname: p.fromSeat === p.toSeat ? p.fromName : `${p.fromName} 给 ${p.toName}` };
    sound.playEmote();
    setConfetti((prev) => [...prev.slice(-2), c]);
    setTimeout(() => setConfetti((prev) => prev.filter((x) => x.id !== c.id)), 4000);
  };

  return (
    <PrankContext.Provider value={prankApi}>
    <div
      className={`app-shell flex flex-col mx-auto px-2 pt-2.5 pb-4 ${
        // In a game, tablets and desktops get the full width; lobby pages stay phone-width.
        room.status !== 'waiting' ? 'max-w-lg md:max-w-[1680px] md:px-4' : 'max-w-lg'
      }`}
    >
      <EmoteOverlay emotes={emotes} />
      <ConfettiOverlay bursts={confetti} />
      <ThrowLayer
        pranks={pranks}
        mySeatIndex={mySeat?.seatIndex ?? null}
        onConfetti={confettiFrom}
        onDone={(id) => setPranks((prev) => prev.filter((x) => x.id !== id))}
      />
      <ThrowTaps openShop={() => setShopOpen(true)} />
      {shopOpen && <ShopSheet onClose={() => setShopOpen(false)} />}

      {toast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 rounded-full bg-[#2C241D] text-white text-xs font-medium px-4 py-2 shadow-lg">
          {toast}
        </div>
      )}

      {/* Top Bar */}
      <header className="flex items-center justify-between mb-2.5">
        <button
          type="button"
          onClick={handleLeave}
          className="flex items-center gap-1 rounded-xl bg-[#FFFDF9] border border-[#E7DFD1] px-2.5 py-1.5 text-xs font-semibold text-[#2C241D]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>离开</span>
        </button>

        <div className="flex items-center gap-2">
          <span className="rounded-full bg-[#FFFDF9] border border-[#E7DFD1] px-3 py-1 text-xs font-bold text-[#2C241D]">
            {gameName} · #{room.code}
          </span>
          {role === 'spectator' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-1 text-[11px] font-semibold text-indigo-700">
              <Eye className="w-3 h-3" />
              <span>观战中</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              const next = !muted;
              sound.setMuted(next);
              setMuted(next);
            }}
            className="p-2 rounded-xl bg-[#FFFDF9] border border-[#E7DFD1] text-[#574C41]"
            aria-label="音效开关"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {offline && (
        <p role="status" className="mb-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-800">
          连接断开了，正在重连… 牌局已经保存，不用担心。
        </p>
      )}

      {room.status === 'playing' && !offline && awaySeats.length > 0 && (
        <div role="status" className="mb-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-medium text-amber-900 [overflow-wrap:anywhere]">
          {awaySeats.map((s) => (
            <p key={s.seatIndex}>
              <b>{s.nickname}</b>
              {s.autoPlay ? ' 掉线了，电脑正在代打，回来就能接着玩' : ' 掉线了，等一会儿还没回来，就由电脑先代打'}
            </p>
          ))}
        </div>
      )}

      {/* WAITING LOBBY */}
      {room.status === 'waiting' && (
        <div className="flex-1 flex flex-col gap-3.5">
          {/* Invite Card */}
          <div
            className={`relative overflow-hidden rounded-3xl bg-gradient-to-br text-white p-4 shadow-sm ${
              isDoudizhu ? 'from-[#450A0A] via-[#991B1B] to-[#D97706]' : isGuandan ? 'from-[#042F2E] via-[#0F766E] to-[#B45309]' : isDraw ? 'from-[#831843] via-[#BE185D] to-[#F59E0B]' : isDengyan ? 'from-[#112B38] via-[#1E4658] to-[#9A3412]' : isHoldem ? 'from-[#0E3426] via-[#18523C] to-[#7C2D12]' : isGomoku ? 'from-[#1F2937] via-[#4B3A26] to-[#C99A5B]' : isXiangqi ? 'from-[#7F1D1D] via-[#9A3412] to-[#C99A5B]' : isArknova ? 'from-[#173628] via-[#26563B] to-[#AD8237]' : isDrift ? 'from-[#12324A] via-[#1E5A7A] to-[#C9A46A]' : isFoundry ? 'from-[#451A03] via-[#7C2D12] to-[#0F766E]' : isDuel ? 'from-[#7C2D12] via-[#9A3412] to-[#1E3A8A]' : isMosaic ? 'from-[#164E63] via-[#0E7490] to-[#B45309]' : isMonopoly ? 'from-[#7C2D12] via-[#B45309] to-[#0F766E]' : isCodenames ? 'from-[#1E293B] via-[#312E81] to-[#991B1B]' : isGreed ? 'from-[#451A03] via-[#92400E] to-[#0F766E]' : isCitadels ? 'from-[#5B3516] via-[#8B5A2B] to-[#C89128]' : isLastcard ? 'from-[#123F33] to-[#1F7A5A]' : isAvalon ? 'from-[#1E355C] via-[#2B4C7E] to-[#7A2021]' : isIsle ? 'from-[#17544D] to-[#C7772B]' : isSixth ? 'from-[#5B2A17] to-[#C2553D]' : isRailway ? 'from-[#123F3C] to-[#1D7363]' : isGems ? 'from-[#0F5C47] to-[#1FA37A]' : isValley ? 'from-[#3E6B33] to-[#7FA53A]' : isTalisman ? 'from-[#8A3A1C] to-[#C2410C]' : isFengsheng ? 'from-[#2A1A14] to-[#7F1D1D]' : isLuckybox ? 'from-[#9A3412] to-[#F59E0B]' : 'from-[#EA580C] to-[#D97706]'
            }`}
          >
            <img
              src={isDoudizhu ? '/assets/doudizhu/cover.jpg' : isGuandan ? '/assets/guandan/cover.jpg' : isDraw ? '/assets/draw/cover.jpg' : isDengyan ? '/assets/dengyan/cover.jpg' : isHoldem ? '/assets/holdem/cover.jpg' : isGomoku ? '/assets/gomoku/cover.jpg' : isXiangqi ? '/assets/xiangqi/cover.jpg' : isArknova ? '/assets/arknova/cover.jpg' : isDrift ? '/assets/drift/cover.jpg' : isFoundry ? '/assets/foundry/cover.jpg' : isDuel ? '/assets/duel/cover.jpg' : isMosaic ? '/assets/mosaic/cover.jpg' : isMonopoly ? '/assets/cover-estate.jpg' : isCodenames ? '/assets/codenames/cover.jpg' : isGreed ? '/assets/greed/cover.jpg' : isCitadels ? '/assets/citadels/cover.jpg' : isLastcard ? '/assets/lastcard/cover.jpg' : isAvalon ? '/assets/avalon/cover.jpg' : isIsle ? '/assets/isle/cover.jpg' : isSixth ? '/assets/sixth/cover.jpg' : isRailway ? '/assets/railway/cover.jpg' : isGems ? '/assets/gems/cover-gems.jpg' : isValley ? '/assets/valley/cover.jpg' : isTalisman ? '/assets/talisman/cover.jpg' : isFengsheng ? '/assets/fengsheng/cover.jpg' : isLuckybox ? '/assets/luckybox/cover.jpg' : '/assets/art-airport.jpg'}
              alt=""
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
              className="pointer-events-none absolute inset-y-0 right-0 h-full w-[72%] object-cover [mask-image:linear-gradient(to_right,transparent,black_45%)]"
            />
            <div className="relative flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1 mb-1.5">
                  {isArknova ? (
                      <>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-[#1F5E38]"><Ticket size={14} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-[#1F6A4A]"><ShieldCheck size={14} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-[#8F6518]"><Coins size={14} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-[#2E5B88]"><Zap size={14} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-[#2E6F40]"><Leaf size={14} /></span>
                      </>
                    )
                    : isDraw ? (
                      <>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-[#BE185D]"><Pencil size={14} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-[#1E88E5]"><Palette size={14} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-[#15803D]"><MessageCircleQuestion size={14} /></span>
                      </>
                    )
                    : isDoudizhu || isGuandan ? (
                      <>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><DyDeckIcon size={16} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><DyJokerBadge big size={16} /></span>
                      </>
                    )
                    : isDengyan ? (
                      <>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><DyDeckIcon size={16} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><DyJokerBadge big size={16} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><DyJokerBadge big={false} size={16} /></span>
                      </>
                    )
                    : isHoldem ? (
                      <>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><HoldemDealerBtn size={18} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><HoldemChipIcon amount={20} size={17} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><HoldemChipIcon amount={100} size={17} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><HoldemChipIcon amount={500} size={17} /></span>
                      </>
                    )
                    : isGomoku ? (
                      <>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><StoneIcon color={0} size={16} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><StoneIcon color={1} size={16} /></span>
                      </>
                    )
                    : isXiangqi ? (
                      <>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><XqPieceIcon cell={1} size={20} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><XqPieceIcon cell={-1} size={20} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><XqPieceIcon cell={5} size={20} /></span>
                      </>
                    )
                    : isDrift ? (
                      <>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-[#1E5A7A]"><Sailboat size={14} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-[#C2416B]"><Heart size={14} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-[#4B2C6B]"><HeartCrack size={14} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-[#D0532F]"><LifeBuoy size={14} /></span>
                      </>
                    )
                    : isFoundry ? (
                      <>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><CoalCube size={14} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><IronCube size={14} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><BeerBarrel size={14} /></span>
                      </>
                    )
                    : isDuel ? (
                      <>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><WonderCrownIcon size={15} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><DuelShieldIcon size={15} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><DuelVpIcon size={15} /></span>
                      </>
                    )
                    : isMosaic ? (
                      <>
                        {(['cobalt', 'amber', 'crimson', 'jade', 'ink'] as const).map((c) => (
                          <span key={c} className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90">
                            <MosaicTile color={c} size={15} />
                          </span>
                        ))}
                      </>
                    )
                    : isMonopoly ? (
                      <>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><HouseIcon size={15} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><HotelIcon size={15} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><BanknoteIcon size={15} /></span>
                      </>
                    )
                    : isCodenames ? (
                      <>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><RedSealIcon size={15} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><BlueSealIcon size={15} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><KeyEyeIcon size={15} /></span>
                      </>
                    )
                    : isGreed ? (
                      <>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><TorchIcon size={16} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><GemIcon size={15} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><RelicIcon size={15} /></span>
                      </>
                    )
                    : isCitadels ? (
                      <>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><CitCrownIcon size={17} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><CitCoinIcon size={17} /></span>
                        {(['#C48A1A', '#2B5B9E', '#257A52', '#B0302E', '#6D3E99'] as const).map((c) => (
                          <span key={c} className="w-3.5 h-3.5 rounded-full border border-white/85" style={{ background: c }} />
                        ))}
                      </>
                    )
                    : isLastcard ? (
                      <>
                        {[13, 44, 73, 96, 104].map((id) => (
                          <LcCardFace key={id} id={id} w={16} />
                        ))}
                      </>
                    )
                    : isAvalon ? (
                      <>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><TokenSuccess size={18} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><TokenFail size={18} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><TokenCrown size={18} /></span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90"><TokenLady size={18} /></span>
                      </>
                    )
                    : isIsle ? (['wood', 'brick', 'cotton', 'wheat', 'ore'] as const).map((r) => (
                        <span key={r} className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90">
                          <ResIcon r={r} size={18} />
                        </span>
                      ))
                    : isSixth ? [1, 2, 3, 5, 7].map((k) => (
                        <span key={k} className="flex h-5 items-center gap-px rounded-full bg-white/90 px-1.5 text-[11px] font-black text-[#C2553D]">
                          <Flame size={11} />{k}
                        </span>
                      ))
                    : isRailway ? <img src="/assets/railway/player-0.svg" alt="" className="h-6"/> : isLuckybox
                    ? ([{ kind: 'star' }, { kind: 'moon' }, { kind: 'bolt', n: 1 }, { kind: 'wild' }] as const).map((b) => (
                        <span key={b.kind} className="flex h-5 w-5 items-center justify-center rounded-full bg-white/90">
                          <BonusIcon b={b} size={15} />
                        </span>
                      ))
                    : isFengsheng
                    ? (['#B4232A', '#1F4E9C', '#2A2522'] as const).map((c) => (
                        <span key={c} className="w-4 h-4 rounded-[4px] border border-white/80" style={{ background: c }} />
                      ))
                    : isTalisman
                    ? SPELL_IDS.slice(0, 5).map((id) => <SpellTile key={id} spell={id} width={16} />)
                    : isValley
                    ? (['field', 'shop', 'food', 'estate'] as const).map((c) => (
                        <span
                          key={c}
                          className="w-4 h-4 rounded-full border border-white/80"
                          style={{ background: CATEGORY_STYLE[c].color }}
                        />
                      ))
                    : isGems
                    ? GEM_COLORS.map((c) => (
                        <span
                          key={c}
                          className="w-4 h-4 rounded-full border border-white/80"
                          style={{ background: GEM_META[c].hex }}
                        />
                      ))
                    : (['red', 'yellow', 'blue', 'green'] as const).map((c) => (
                    <span
                      key={c}
                      className="w-6 h-6 rounded-full overflow-hidden border-2 border-white/90 shadow-xs bg-white"
                    >
                      <img
                        src={`/assets/plane-${c}.jpg`}
                        alt=""
                        className="w-full h-full object-cover scale-[2]"
                      />
                    </span>
                  ))}
                </div>
                <p className="text-[11px] text-white/85 whitespace-nowrap">邀请好友加入 · 微信可直接打开</p>
                <p className="text-2xl font-extrabold tracking-widest mt-0.5">{room.code}</p>
              </div>
              <button
                type="button"
                onClick={handleCopyInvite}
                className="flex items-center gap-1.5 rounded-2xl bg-white text-[#B45309] px-3.5 py-2.5 text-xs font-bold active:scale-95 transition shadow-xs shrink-0"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? '已复制' : '复制链接'}</span>
              </button>
            </div>
          </div>

          <TreatBar
            treat={room.treat}
            isHost={isHost}
            cards={user?.items?.treat ?? 0}
            humans={room.seats.filter((s) => !s.isBot).length}
            onToggle={(on) =>
              void sendRoomCommand(() => emitAck((cb) => getSocket().emit('room:treat', { code: room.code, on }, cb)))
            }
          />

          {/* Seats Grid */}
          <section className="rounded-3xl bg-[#FFFDF9] border border-[#E7DFD1] p-4 shadow-xs">
            <div className="flex items-center justify-between mb-3 h-8">
              <h2 className="text-sm font-bold text-[#2C241D]">
                牌桌座位 ({room.seats.length}/{room.maxSeats})
              </h2>
              {room.seats.length >= room.maxSeats && (
                <span className="flex items-center gap-1 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                  <Check className="w-3.5 h-3.5" />
                  <span>已满员</span>
                </span>
              )}
              {isHost && allowsBots && room.seats.length < room.maxSeats && (
                <AddBotButton onAdd={(level) => addBot(supportsBotLevels ? level : undefined)} />
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {Array.from({ length: room.maxSeats + (canAddSeat ? 1 : 0) }, (_, idx) => {
                const seat = room.seats[idx];
                if (idx === room.maxSeats) {
                  return (
                    <button
                      key="seat-add"
                      type="button"
                      onClick={() => setSeats(room.maxSeats + 1)}
                      className="seat-card rounded-2xl border border-dashed border-[#E0A100]/70 bg-[#FFF8E6] px-3 flex flex-col items-center justify-center text-[#B45309] active:scale-[0.98] transition"
                    >
                      <Plus className="w-4 h-4 mb-1" />
                      <span className="text-[11px] font-semibold">增加座位</span>
                    </button>
                  );
                }
                if (!seat) {
                  return (
                    <div
                      key={`seat-${idx}`}
                      className="seat-card relative rounded-2xl border border-dashed border-[#D8CEBE] bg-[#FAF6EE]/50 px-3 flex flex-col items-center justify-center text-[#9A8E80]"
                    >
                      <UserPlus className="w-4 h-4 mb-1 opacity-70" />
                      <span className="text-[11px]">等待好友入座</span>
                      {canRemoveSeat && (
                        <button
                          type="button"
                          onClick={() => setSeats(room.maxSeats - 1)}
                          className="absolute -right-2 -top-2 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-[#E7DFD1] bg-white text-[#A89A88] shadow-sm hover:bg-red-50 hover:text-red-600 active:scale-90 transition"
                          aria-label="删除这个座位"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                }
                const level = seat.botLevel ?? 'normal';
                return (
                  <div
                    key={`seat-${idx}`}
                    className="seat-card relative rounded-2xl border border-[#E7DFD1] bg-[#FAF6EE] pl-2 pr-1.5 py-2 flex items-center"
                  >
                    <div key={seat.userId} className="seat-enter flex flex-1 items-center gap-1.5 min-[370px]:gap-2 min-w-0">
                      <AvatarBadge avatarId={seat.avatarId} frameId={seat.frameId} size="lg" className="!w-[42px] !h-[42px] min-[370px]:!w-[48px] min-[370px]:!h-[48px]" />
                      <div className="min-w-0 flex-1">
                        {/* Full name: six characters per line, wrapping if longer. */}
                        <p className="text-xs font-bold leading-[15px] text-[#2C241D] [overflow-wrap:anywhere]">
                          {seat.nickname}
                        </p>
                        <div className="flex flex-wrap items-center gap-1 mt-1">
                          {!seat.isBot && <LevelTag level={seat.level} />}
                          {!seat.isBot && <TitleTag titleId={seat.titleId} />}
                          {seat.isHost && (
                            <span className="inline-flex items-center text-[10px] font-semibold text-amber-700 bg-amber-100 px-1.5 py-0.2 rounded">
                              房主
                            </span>
                          )}
                          {!seat.isBot && seat.isMember && <MemberMark height={14} />}
                          {seat.isBot && (supportsBotLevels && isHost ? (
                            <button type="button" className="ai-chip relative cursor-pointer after:absolute after:-inset-y-2 after:inset-x-0"
                              aria-label={`调整${seat.nickname}的人机水平，当前${BOT_LEVEL_NAMES[level]}`}
                              onClick={() => setLevelSeat(seat.seatIndex)}
                            >
                              <AiMark size={13} />
                              {BOT_LEVEL_NAMES[level]}
                              <ChevronDown className="w-3 h-3 -mr-0.5" />
                            </button>
                          ) : (
                            <AiLevelChip level={supportsBotLevels ? level : undefined} />
                          ))}
                          {!seat.isHost && !seat.isBot && (
                            <span
                              className={`text-[10px] font-semibold ${
                                seat.ready ? 'text-emerald-700' : 'text-[#8C7E6F]'
                              }`}
                            >
                              {seat.ready ? '已准备' : '未准备'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {isHost && seat.isBot && (
                      <button
                        type="button"
                        onClick={() =>
                          void sendRoomCommand(() =>
                            emitAck((cb) =>
                              getSocket().emit(
                                'room:remove_bot',
                                { code: room.code, seatIndex: seat.seatIndex },
                                cb,
                              ),
                            ),
                          )
                        }
                        className="absolute -right-2 -top-2 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-[#E7DFD1] bg-white text-[#A89A88] shadow-sm hover:bg-red-50 hover:text-red-600 active:scale-90 transition"
                        aria-label="移除人机"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* House Rules */}
          <section className="rounded-3xl bg-[#FFFDF9] border border-[#E7DFD1] p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#2C241D] flex items-center gap-1.5">
                <SlidersHorizontal className="w-4 h-4 text-[#D97706]" />
                <span>房规设置</span>
              </h2>
              {!isHost && <span className="text-[11px] text-[#8C7E6F]">仅房主可调整</span>}
            </div>

            {isArknova ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-semibold text-[#2C241D]">园区地图</p>
                    <p className="text-[11px] text-[#786B5D]">地图 0 适合初玩；方案 1–8 为官方不对称进阶地图</p>
                  </div>
                  <div className="flex flex-wrap gap-1 bg-[#F3EDE2] p-1 rounded-xl">
                    {(
                      [
                        { id: 'map0', label: '地图 0' },
                        { id: 'mapA', label: '地图 A' },
                        { id: 'same_random', label: '同图随机' },
                        { id: 'asymmetric', label: '随机对称' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!isHost}
                        onClick={() =>
                          void sendRoomCommand(() =>
                            emitAck((cb) =>
                              getSocket().emit(
                                'room:update_config',
                                { code: room.code, config: { ...arkConfig, mapPreset: opt.id as ArkMapPreset } },
                                cb,
                              ),
                            ),
                          )
                        }
                        className={`px-2.5 py-1.5 rounded-lg font-semibold transition ${
                          arkConfig.mapPreset === opt.id
                            ? 'bg-white text-[#2C241D] shadow-xs'
                            : 'text-[#8C7E6F]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-[#2C241D]">互动攻击模式</p>
                    <p className="text-[11px] text-[#786B5D]">和平模式下毒液、缠绕、催眠与偷窃改用右上角单人蓝框收益</p>
                  </div>
                  <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
                    {[
                      { val: false, label: '标准竞技' },
                      { val: true, label: '和平模式' },
                    ].map((opt) => (
                      <button
                        key={String(opt.val)}
                        type="button"
                        disabled={!isHost}
                        onClick={() =>
                          void sendRoomCommand(() =>
                            emitAck((cb) =>
                              getSocket().emit(
                                'room:update_config',
                                { code: room.code, config: { ...arkConfig, peacefulMode: opt.val } },
                                cb,
                              ),
                            ),
                          )
                        }
                        className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                          Boolean(arkConfig.peacefulMode) === opt.val
                            ? 'bg-white text-[#2C241D] shadow-xs'
                            : 'text-[#8C7E6F]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl bg-[#EFF6F0] px-3 py-2 text-xs leading-relaxed text-[#1F4A2F] space-y-1">
                  <p>完整还原基础版 235 张卡牌与 10 张官方园区地图，开局从 8 张牌轮抽保留 4 张，外加 2 选 1 终局计分牌与个人 5 张行动牌队列。</p>
                  <p>每回合选择抽牌、建造、动物、协会或赞助行动，按当前号位强度 1–5 执行，亦可花费 X 标记加力或触发休息结算金币、协会事务员回手与手牌上限。</p>
                  <p>1–4 人，单人支持 27 回合官方计时挑战；魅力轨与保护轨率先交汇后完成最后一轮，最终总分最高者获胜。</p>
                </div>
              </div>
            ) : isCitadels ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-[#2C241D]">终局建筑座数</p>
                    <p className="text-[11px] text-[#786B5D]">经典版 8 座，快局可选 7 座</p>
                  </div>
                  <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
                    {([8, 7] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        disabled={!isHost}
                        onClick={() =>
                          void sendRoomCommand(() =>
                            emitAck((cb) =>
                              getSocket().emit(
                                'room:update_config',
                                { code: room.code, config: { ...citConfig, targetDistricts: cnt } },
                                cb,
                              ),
                            ),
                          )
                        }
                        className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                          citConfig.targetDistricts === cnt
                            ? 'bg-white text-[#2C241D] shadow-xs'
                            : 'text-[#8C7E6F]'
                        }`}
                      >
                        {cnt} 座{cnt === 8 ? '（经典）' : '（快局）'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl bg-[#FAF3E6] px-3 py-2 text-xs leading-relaxed text-[#5C3E1C] space-y-1">
                  <p>开局每人 2 枚金币、4 张地区牌，共 8 位经典角色与 66 张五色地区牌（含 11 种紫色特殊建筑）。</p>
                  <p>每轮由皇冠玩家领衔暗抽角色（2–3 人每人 2 角，4–7 人每人 1 角），随后按 1–8 号依次现身领资源、建城并发动刺杀、偷窃、换牌、收税、多建或拆城。</p>
                  <p>有人率先建满 {citConfig.targetDistricts} 座建筑触发末轮，结算地区造价 + 奇迹加分 + 五色齐全 +3 分 + 率先建满 +4 分（其余建满 +2 分）。支持 2–7 人，房主可调 7/8 座。</p>
                </div>
              </div>
            ) : isAvalon ? (
              (() => {
                const effCount = Math.min(10, Math.max(5, room.seats.length));
                const [gCount, eCount] = AV_FACTION_COUNTS[effCount];
                const lineup = formatAvRoleLineup(resolveAvRoles(effCount, avConfig));
                const updateAv = (patch: Partial<AvConfig>) =>
                  void sendRoomCommand(() =>
                    emitAck((cb) =>
                      getSocket().emit(
                        'room:update_config',
                        { code: room.code, config: { ...avConfig, ...patch } },
                        cb,
                      ),
                    ),
                  );
                const evilSpecialPicked =
                  Number(avConfig.morgana) + Number(avConfig.mordred) + Number(avConfig.oberon);
                const evilSpecialMax = eCount - 1;
                return (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-[#2C241D]">角色板子</p>
                        <p className="text-[11px] text-[#786B5D]">标准模式按开局人数自动配角</p>
                      </div>
                      <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
                        {(
                          [
                            { id: 'standard', label: '经典标准' },
                            { id: 'custom', label: '自定义' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={!isHost}
                            onClick={() => updateAv({ preset: opt.id })}
                            className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                              avConfig.preset === opt.id
                                ? 'bg-white text-[#2C241D] shadow-xs'
                                : 'text-[#8C7E6F]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {avConfig.preset === 'custom' && (
                      <div className="space-y-2 rounded-xl bg-[#FAF5EC] p-2.5 border border-[#ECE2D0]">
                        <div className="flex flex-wrap gap-1.5">
                          {(
                            [
                              { key: 'percival', label: '派西维尔', side: 'good' },
                              { key: 'morgana', label: '莫甘娜', side: 'evil' },
                              { key: 'mordred', label: '莫德雷德', side: 'evil' },
                              { key: 'oberon', label: '奥伯伦', side: 'evil' },
                            ] as const
                          ).map((item) => {
                            const on = avConfig[item.key];
                            const disabledEvil =
                              item.side === 'evil' && !on && evilSpecialPicked >= evilSpecialMax;
                            return (
                              <button
                                key={item.key}
                                type="button"
                                disabled={!isHost || disabledEvil}
                                onClick={() => updateAv({ [item.key]: !on })}
                                className={`rounded-xl px-2.5 py-1.5 text-xs font-bold border transition ${
                                  on
                                    ? item.side === 'good'
                                      ? 'bg-[#2B4C7E] text-white border-[#2B4C7E]'
                                      : 'bg-[#9E2A2B] text-white border-[#9E2A2B]'
                                    : 'bg-white text-[#6E5F4E] border-[#DFD2BC] disabled:opacity-45'
                                }`}
                              >
                                {item.label} {on ? '✓' : '+'}
                              </button>
                            );
                          })}
                        </div>
                        <p className="text-[10.5px] text-[#786B5D]">
                          梅林与刺客固定入场；当前 {effCount} 人局共 {eCount} 位红方（除刺客外可选 {evilSpecialMax} 位特殊红方）。
                        </p>
                      </div>
                    )}

                    <div className="flex items-center justify-between text-xs pt-2 border-t border-[#F0EAE0]">
                      <div>
                        <p className="font-semibold text-[#2C241D]">湖中仙女</p>
                        <p className="text-[11px] text-[#786B5D]">
                          第 2、3、4 轮任务后，持有者秘密查验一人阵营
                        </p>
                      </div>
                      <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
                        {([false, true] as const).map((on) => (
                          <button
                            key={String(on)}
                            type="button"
                            disabled={!isHost}
                            onClick={() => updateAv({ ladyOfLake: on })}
                            className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                              avConfig.ladyOfLake === on
                                ? 'bg-white text-[#2C241D] shadow-xs'
                                : 'text-[#8C7E6F]'
                            }`}
                          >
                            {on ? '开' : '关'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-2 border-t border-[#F0EAE0]">
                      <div>
                        <p className="font-semibold text-[#2C241D]">轮流发言</p>
                        <p className="text-[11px] text-[#786B5D]">
                          提名后从队长起每人发言一次，再全员表决
                        </p>
                      </div>
                      <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
                        {([false, true] as const).map((on) => (
                          <button
                            key={String(on)}
                            type="button"
                            disabled={!isHost}
                            onClick={() => updateAv({ discussion: on })}
                            className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                              avConfig.discussion === on
                                ? 'bg-white text-[#2C241D] shadow-xs'
                                : 'text-[#8C7E6F]'
                            }`}
                          >
                            {on ? '开' : '关'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#EEF3FB] px-3 py-2 text-xs leading-relaxed text-[#223B63] space-y-1">
                      <p className="font-bold">
                        按 {effCount} 人预览（{gCount} 蓝 {eCount} 红）：
                        <span className="text-[#2B4C7E]">蓝方 {lineup.good}</span> ｜{' '}
                        <span className="text-[#9E2A2B]">红方 {lineup.evil}</span>
                      </p>
                      <p>开局分发隐藏身份与对应夜晚视野：梅林看红方（莫德雷德除外），派西维尔看梅林与莫甘娜，红方（奥伯伦除外）互认。</p>
                      <p>每轮由队长提名出征队员{avConfig.discussion ? '，大家按座次轮流发言后' : '，'}全员同时亮票表决（严格过半通过，连续 5 次否决红方直胜）；入选队员秘密打出任务成功或失败（蓝方只能成功，7 人及以上第 4 轮需 2 张失败）。</p>
                      <p>红方破坏 3 轮任务即胜；蓝方完成 3 轮任务后，刺客可指认一人刺杀，命中梅林红方反胜，否则蓝方获胜。5–10 人。</p>
                    </div>
                  </div>
                );
              })()
            ) : isLastcard ? (
              <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <div>
                <p className="font-semibold text-[#2C241D]">叠加罚牌</p>
                <p className="text-[11px] text-[#786B5D]">被加二 / 加四时，可以叠一张加牌传给下家</p>
              </div>
              <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
                {([false, true] as const).map((on) => (
                  <button
                    key={String(on)}
                    type="button"
                    disabled={!isHost}
                    onClick={() =>
                      void sendRoomCommand(() =>
                        emitAck((cb) => getSocket().emit('room:update_config', { code: room.code, config: { ...lcConfig, stack: on } }, cb)),
                      )
                    }
                    className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                      lcConfig.stack === on ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#8C7E6F]'
                    }`}
                  >
                    {on ? '开' : '关'}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between text-xs">
              <div>
                <p className="font-semibold text-[#2C241D]">喊「喊一张」</p>
                <p className="text-[11px] text-[#786B5D]">出倒数第二张要先喊，忘了喊罚摸 2 张</p>
              </div>
              <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
                {([false, true] as const).map((on) => (
                  <button
                    key={String(on)}
                    type="button"
                    disabled={!isHost}
                    onClick={() =>
                      void sendRoomCommand(() =>
                        emitAck((cb) => getSocket().emit('room:update_config', { code: room.code, config: { ...lcConfig, callRule: on } }, cb)),
                      )
                    }
                    className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                      lcConfig.callRule === on ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#8C7E6F]'
                    }`}
                  >
                    {on ? '开' : '关'}
                  </button>
                ))}
              </div>
            </div>
                <div className="rounded-xl bg-[#ECF5F0] px-3 py-2 text-xs leading-relaxed text-[#1F5A45] space-y-1">
                  <p>108 张牌：红黄绿蓝四色的数字牌和跳过、反转、加二，加上变色与变色加四。每人 7 张，翻开一张数字牌开始。</p>
                  <p>轮到你时接一张同色、或数字 / 符号相同的牌；接不上就摸一张，摸到能接的可以马上出。变色随时能出，变色加四只能在手里没有当前颜色时出，硬出可能被下家质疑。</p>
                  <p>先出完手牌的人获胜，其余人按剩牌分数排名。2–10 人，{lcConfig.stack ? '开了叠加' : '不叠加'}，{lcConfig.callRule ? '要喊「喊一张」' : '不用喊「喊一张」'}。</p>
                </div>
              </div>
            ) : isIsle ? (
              <div className="rounded-xl bg-[#EEF5F1] px-3 py-2 text-xs leading-relaxed text-[#24534C] space-y-1">
                <p>19 块六边形地块随机拼成海岛。开局每人建两座村庄、两条路，第二座村庄立刻拿到周围的资源。</p>
                <p>轮到你时掷两颗骰子，对应点数的地块给相邻村庄 1 张、城镇 2 张资源；掷出 7 要弃牌并挪动山贼。</p>
                <p>用资源修路、建村庄、升城镇、买锦囊，和别人讨价还价或找银行与港口兑换。先到 10 分者胜。3–4 人，没有房规可调。</p>
              </div>
            ) : isDrift ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-semibold text-[#2C241D]">航程</p>
                    <p className="text-[11px] text-[#786B5D]">标准航程离陆地「2 × 人数 + 4」海里，短途少 2 海里</p>
                  </div>
                  <div className="flex shrink-0 gap-1 bg-[#F3EDE2] p-1 rounded-xl">
                    {(['standard', 'short'] as const).map((voyage) => (
                      <button
                        key={voyage}
                        type="button"
                        disabled={!isHost}
                        onClick={() =>
                          void sendRoomCommand(() =>
                            emitAck((cb) =>
                              getSocket().emit('room:update_config', { code: room.code, config: { ...driftConfig, voyage } }, cb),
                            ),
                          )
                        }
                        className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap transition ${
                          driftConfig.voyage === voyage ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#8C7E6F]'
                        }`}
                      >
                        {voyage === 'standard' ? '标准' : '短途'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl bg-[#E8F0F3] px-3 py-2 text-xs leading-relaxed text-[#12324A] space-y-1">
                  <p>开局每人抽到一名乘客，并暗中拿到两张心事：一位要护着的「牵挂」，一位盼着沉海的「宿怨」。</p>
                  <p>每天清晨分捞漂流物，白天轮流划桨、用牌、抢夺或夺舵，黄昏掌舵者应对海况，入夜每人吃一份口粮，没有就掉体力。</p>
                  <p>活着上岸 +5，牵挂的人生还 +4，宿怨的人遇难 +4，活着的人再加珍宝面值。支持 3–6 人。</p>
                </div>
              </div>
            ) : isGomoku || isXiangqi ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-semibold text-[#2C241D] flex items-center gap-1">
                      {isGomoku ? <StoneIcon color={0} size={14} /> : <XqPieceIcon cell={1} size={16} />}
                      {isGomoku ? '谁执黑先行' : '谁执红先走'}
                    </p>
                    <p className="text-[11px] text-[#786B5D]">按座位顺序：左上是 1 号位</p>
                  </div>
                  <div className="flex shrink-0 gap-1 bg-[#F3EDE2] p-1 rounded-xl">
                    {(['random', 'seat0', 'seat1'] as const).map((first) => (
                      <button
                        key={first}
                        type="button"
                        disabled={!isHost}
                        onClick={() =>
                          void sendRoomCommand(() =>
                            emitAck((cb) =>
                              getSocket().emit('room:update_config', { code: room.code, config: { ...classicConfig, first } }, cb),
                            ),
                          )
                        }
                        className={`px-2.5 py-1.5 rounded-lg font-semibold whitespace-nowrap transition ${
                          classicConfig.first === first ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#8C7E6F]'
                        }`}
                      >
                        {first === 'random' ? '随机' : first === 'seat0' ? '1 号位' : '2 号位'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl bg-[#F6EEDF] px-3 py-2 text-xs leading-relaxed text-[#5A3A1A] space-y-1">
                  {isGomoku ? (
                    <>
                      <p>15×15 棋盘，黑棋先行，横竖斜先连成五子者胜（无禁手）。</p>
                      <p>可以找好友对弈，也可以加入门 / 普通 / 高手 AI 练棋。悔棋需对方同意，也能求和或认输。</p>
                    </>
                  ) : (
                    <>
                      <p>完整象棋规则：蹩马腿、塞象眼、炮隔子吃、将帅不照面、不能送将；将死和困毙都判负，长将判负。</p>
                      <p>可以找好友对弈，也可以加入门 / 普通 / 高手 AI 练棋。悔棋、求和需对方同意，随时可以认输。</p>
                    </>
                  )}
                </div>
              </div>
            ) : isDraw ? (
              <DrawSettings
                config={drawConfig}
                isHost={isHost}
                onChange={(config) =>
                  void sendRoomCommand(() =>
                    emitAck((cb) => getSocket().emit('room:update_config', { code: room.code, config }, cb)),
                  )
                }
              />
            ) : isDoudizhu ? (
              <DdzSettings
                config={ddzConfig}
                isHost={isHost}
                onChange={(config) =>
                  void sendRoomCommand(() =>
                    emitAck((cb) => getSocket().emit('room:update_config', { code: room.code, config }, cb)),
                  )
                }
              />
            ) : isGuandan ? (
              <GdSettings
                config={gdConfig}
                isHost={isHost}
                onChange={(config) =>
                  void sendRoomCommand(() =>
                    emitAck((cb) => getSocket().emit('room:update_config', { code: room.code, config }, cb)),
                  )
                }
              />
            ) : isDengyan ? (
              <DengyanSettings
                config={dengyanConfig}
                isHost={isHost}
                onChange={(config) =>
                  void sendRoomCommand(() =>
                    emitAck((cb) => getSocket().emit('room:update_config', { code: room.code, config }, cb)),
                  )
                }
              />
            ) : isHoldem ? (
              <HoldemSettings
                config={holdemConfig}
                isHost={isHost}
                onChange={(config) =>
                  void sendRoomCommand(() =>
                    emitAck((cb) => getSocket().emit('room:update_config', { code: room.code, config }, cb)),
                  )
                }
              />
            ) : isFoundry ? (
              <FoundrySettings
                config={foundryConfig}
                disabled={!isHost}
                update={(config) =>
                  void sendRoomCommand(() =>
                    emitAck((cb) => getSocket().emit('room:update_config', { code: room.code, config }, cb)),
                  )
                }
              />
            ) : isDuel ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs gap-2">
                  <div>
                    <p className="font-semibold text-[#2C241D]">奇观分配</p>
                    <p className="text-[11px] text-[#786B5D]">轮抽奇观更有博弈深度，随机快局免轮抽直开第一纪</p>
                  </div>
                  <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl shrink-0">
                    {([
                      { id: 'snake', label: '轮抽奇观（标准）' },
                      { id: 'random', label: '随机快局' },
                    ] as const).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!isHost}
                        onClick={() =>
                          void sendRoomCommand(() =>
                            emitAck((cb) =>
                              getSocket().emit(
                                'room:update_config',
                                { code: room.code, config: { ...duelConfig, wonderDraft: opt.id } },
                                cb,
                              ),
                            ),
                          )
                        }
                        className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                          duelConfig.wonderDraft === opt.id
                            ? 'bg-white text-[#2C241D] shadow-xs'
                            : 'text-[#8C7E6F]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl bg-[#FEF3C7]/75 px-3 py-2 text-xs leading-relaxed text-[#7C2D12] space-y-1">
                  <p>2 人专属三纪元金字塔牌阵轮抽。每回合选择牌阵前沿的一张无遮挡卡牌，用于建造城邦、弃牌换金或筑造奇观。</p>
                  <p>军势标推进至底线 ±9 或集齐 6 种科研符号立即绝杀；否则三纪元后按总文明分一决雌雄。</p>
                </div>
              </div>
            ) : isMosaic ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs gap-2">
                  <div>
                    <p className="font-semibold text-[#2C241D]">花墙版面</p>
                    <p className="text-[11px] text-[#786B5D]">经典斜纹沿固定斜向拼贴，拉丁方阵每局随机生成行列组合</p>
                  </div>
                  <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl shrink-0">
                    {([
                      { id: 'classic', label: '经典斜纹墙' },
                      { id: 'latin', label: '随机拉丁墙' },
                    ] as const).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!isHost}
                        onClick={() =>
                          void sendRoomCommand(() =>
                            emitAck((cb) =>
                              getSocket().emit(
                                'room:update_config',
                                { code: room.code, config: { ...mosaicConfig, wallPreset: opt.id } },
                                cb,
                              ),
                            ),
                          )
                        }
                        className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                          mosaicConfig.wallPreset === opt.id
                            ? 'bg-white text-[#2C241D] shadow-xs'
                            : 'text-[#8C7E6F]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl bg-[#ECFEFF] px-3 py-2 text-xs leading-relaxed text-[#155E75] space-y-1">
                  <p>按人数摆出 5 / 7 / 9 只工坊圆盘，每回合取走某盘或中央池中的同色全部琉璃砖，放入左侧 1–5 号备砖槽。</p>
                  <p>每轮结束铺满的备砖槽落入花墙并按横纵相连块数计分；首位从中央拿砖者同时取得先手标记（计 -1 分），任意玩家铺满一整行触发终局结算。</p>
                </div>
              </div>
            ) : isMonopoly ? (
              <MonoSettings config={monoConfig} disabled={!isHost} update={config =>
                void sendRoomCommand(() => emitAck(cb => getSocket().emit('room:update_config', { code: room.code, config }, cb)))
              } />
            ) : isCodenames ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-[#2C241D]">房主身份</p>
                    <p className="text-[11px] text-[#786B5D]">外勤看词猜字，情报官掌管全盘底图与出题</p>
                  </div>
                  <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
                    {([
                      { id: 'operative', label: '外勤猜词（推荐）' },
                      { id: 'spymaster', label: '情报官出题' },
                    ] as const).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!isHost}
                        onClick={() =>
                          void sendRoomCommand(() =>
                            emitAck((cb) =>
                              getSocket().emit(
                                'room:update_config',
                                { code: room.code, config: { ...cnConfig, hostRole: opt.id } },
                                cb,
                              ),
                            ),
                          )
                        }
                        className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                          cnConfig.hostRole === opt.id
                            ? 'bg-white text-[#2C241D] shadow-xs'
                            : 'text-[#8C7E6F]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl bg-[#EEF2FF] px-3 py-2 text-xs leading-relaxed text-[#312E81] space-y-1">
                  <p>桌上铺开 25 张双字中文词卡，秘密分配 9 张先手特工、8 张后手特工、7 张路人与 1 张黑牌。红蓝两队各有一名情报官看到秘密底图。</p>
                  <p>每轮由本方情报官给出「1 个关联词 + 数字 N」，外勤至少猜 1 张词卡（最多猜 N + 1 次）。猜中己方可继续，点到路人或敌方词立即换队，误触黑牌直接判负。</p>
                  <p>率先找齐己方全部特工的一方获胜，支持 4–10 人，房主开局前可选扮演外勤或情报官。</p>
                </div>
              </div>
            ) : isGreed ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-[#2C241D]">秘境轮数</p>
                    <p className="text-[11px] text-[#786B5D]">经典 5 座秘境，快局可选 3 座</p>
                  </div>
                  <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
                    {([5, 3] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        disabled={!isHost}
                        onClick={() =>
                          void sendRoomCommand(() =>
                            emitAck((cb) =>
                              getSocket().emit(
                                'room:update_config',
                                { code: room.code, config: { ...greedConfig, rounds: cnt } },
                                cb,
                              ),
                            ),
                          )
                        }
                        className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                          greedConfig.rounds === cnt
                            ? 'bg-white text-[#2C241D] shadow-xs'
                            : 'text-[#8C7E6F]'
                        }`}
                      >
                        {cnt} 轮{cnt === 5 ? '（经典）' : '（快局）'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-[#2C241D]">宝箱计分</p>
                    <p className="text-[11px] text-[#786B5D]">暗箱只在终局亮底牌，明箱全程公开总分</p>
                  </div>
                  <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
                    {([true, false] as const).map((hidden) => (
                      <button
                        key={String(hidden)}
                        type="button"
                        disabled={!isHost}
                        onClick={() =>
                          void sendRoomCommand(() =>
                            emitAck((cb) =>
                              getSocket().emit(
                                'room:update_config',
                                { code: room.code, config: { ...greedConfig, hideBank: hidden } },
                                cb,
                              ),
                            ),
                          )
                        }
                        className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                          greedConfig.hideBank === hidden
                            ? 'bg-white text-[#2C241D] shadow-xs'
                            : 'text-[#8C7E6F]'
                        }`}
                      >
                        {hidden ? '暗箱（经典）' : '明箱（公开）'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl bg-[#FBEFE1] px-3 py-2 text-xs leading-relaxed text-[#6B3E12] space-y-1">
                  <p>每轮牌库含 15 张宝石牌、5 种共 15 张陷阱牌，并新加入 1 件秘境圣物；同一陷阱每触发一次塌方就永久移出 1 张。</p>
                  <p>每步留在场内的探险者同时暗选「继续深入」或「见好就收」。撤退者带走手头宝石并均分通道余宝，孤身撤退还能独吞未领圣物；留守者平分新翻宝石，若遇到第 2 张同类陷阱则手头宝石归零。</p>
                  <p>{greedConfig.rounds} 轮探险结束后宝箱宝石最多者胜，{greedConfig.hideBank ? '暗箱' : '明箱'}计分，支持 3–8 人，房主可调轮数与暗/明箱。</p>
                </div>
              </div>
            ) : isSixth ? (
              <div className="rounded-xl bg-[#FBEFE6] px-3 py-2 text-xs leading-relaxed text-[#6F3A22] space-y-1">
                <p>每轮每人 10 张数字牌，桌上 4 列。所有人同时暗出一张，翻开后从小到大接到末尾最接近它的那一列。</p>
                <p>成了某列第 6 张就收走前 5 张；比各列都小就任选一列收走。收走的牌按火苗数记罚点。</p>
                <p>有人罚满 66 点时结束，罚点最少者胜。2–10 人，没有房规可调。</p>
              </div>
            ) : isRailway ? (
              <div className="rounded-xl bg-[#F2F3E9] px-3 py-2 text-xs leading-relaxed text-[#35544D] space-y-1">
                <p>每人 45 节车厢、4 张车厢牌。开局从 3 张车票中至少保留 2 张。</p>
                <p>轮到你时，摸两张车厢牌、用同色牌铺一条线路，或抽三张车票至少留一张。明牌机车占整个回合。</p>
                <p>任一车队余下两节或更少时，每人再走一回合。完成的票加分，未完成的票扣分，最长连续路线加 10 分。</p>
              </div>
            ) : isLuckybox ? (
            <div className="text-[11px] leading-relaxed text-[#786B5D] bg-[#F7F3EC] rounded-xl px-3 py-2 flex flex-col gap-1">
              <p>每回合翻一个数字，所有人同时在自己的 3×3 盒子里划掉它；闪电可以把数字 ±1。</p>
              <p>凑满一行一列拿星星、月亮、闪电和连锁奖励；整盒划满按轮次得 15 / 12 / 10 / 8 分。</p>
              <p>共 4 轮。1–12 人，没有房规可调。</p>
            </div>
            ) : isFengsheng ? (
              <>
            <div className="flex items-center justify-between text-xs">
              <div>
                <p className="font-semibold text-[#2C241D]">简易版</p>
                <p className="text-[11px] text-[#786B5D]">4 人、6 人局不放打酱油的，适合新手</p>
              </div>
              <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
                {([false, true] as const).map((on) => (
                  <button
                    key={String(on)}
                    type="button"
                    disabled={!isHost}
                    onClick={() =>
                      void sendRoomCommand(() =>
                        emitAck((cb) => getSocket().emit('room:update_config', { code: room.code, config: { ...fsConfig, simple: on } }, cb)),
                      )
                    }
                    className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                      fsConfig.simple === on ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#8C7E6F]'
                    }`}
                  >
                    {on ? '开' : '关'}
                  </button>
                ))}
              </div>
            </div>
            <div className="text-[11px] leading-relaxed text-[#786B5D] bg-[#F7F3EC] rounded-xl px-3 py-2 flex flex-col gap-1">
              <p>身份保密：潜伏战线（红）、军情处（蓝）、打酱油的（各有机密任务），连队友也互不知道。</p>
              <p>每回合必须传出一张情报：密电、文本依次传，直达只给一人。每人决定收不收；功能牌可以截获、破译、锁定、退回、识破。</p>
              <p>本阵营任一人集齐 3 张本色情报全队获胜；收到 3 张黑色情报牺牲。3–9 人，角色技能暂未实现。</p>
            </div>
              </>
            ) : isTalisman ? (
              <>
            <div className="flex items-center justify-between text-xs">
              <div>
                <p className="font-semibold text-[#2C241D]">符数表</p>
                <p className="text-[11px] text-[#786B5D]">在念符按钮上标出每道符的去向，关掉就全靠自己数</p>
              </div>
              <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
                {([true, false] as const).map((on) => (
                  <button
                    key={String(on)}
                    type="button"
                    disabled={!isHost}
                    onClick={() =>
                      void sendRoomCommand(() =>
                        emitAck((cb) =>
                          getSocket().emit('room:update_config', { code: room.code, config: { ...talismanConfig, helper: on } }, cb),
                        ),
                      )
                    }
                    className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                      talismanConfig.helper === on ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#8C7E6F]'
                    }`}
                  >
                    {on ? '开' : '关'}
                  </button>
                ))}
              </div>
            </div>
            <div className="text-[11px] leading-relaxed text-[#786B5D] bg-[#F7F3EC] rounded-xl px-3 py-2 flex flex-col gap-1">
              <p>先生把功课符抽好，面朝外插上每个人的符架：同门的符你看得一清二楚，自己的一张也看不见。</p>
              <p>轮到你就念一道你觉得自己有的符（1–8 号，数字越小越稀有越厉害）。念中了生效，还能接着念更大的号；念错了符纸糊脸、扣元气。</p>
              <p>有人倒下或有人打空符架，这一小局结束：收官者 +3，其他站着的 +1。先到 8 分获胜。</p>
            </div>
              </>
            ) : isValley ? (
              <>
            <div className="text-[11px] leading-relaxed text-[#786B5D] bg-[#F7F3EC] rounded-xl px-3 py-2 flex flex-col gap-1">
              <p>
                每回合：掷骰 → 对应点数的建筑开工赚 <CoinIcon size={13} /> → 买一座建筑，或建一座自己的地标。谁先建齐 4 座地标（风车、灯会牌坊、观星台、钟楼）谁立刻获胜。
              </p>
              <p className="flex flex-wrap gap-x-2 gap-y-0.5">
                {(['field', 'shop', 'food', 'estate'] as const).map((c) => (
                  <span key={c} className="inline-flex items-center gap-1">
                    <span className="rounded-full px-1.5 text-[10px] font-bold text-white leading-4" style={{ background: CATEGORY_STYLE[c].color }}>
                      {CATEGORY_STYLE[c].label}
                    </span>
                    {CATEGORY_STYLE[c].rule}
                  </span>
                ))}
              </p>
              <p>风车让你掷 2 颗骰子；庄园里的钱庄能点名收钱，换铺能和别人交换建筑。</p>
            </div>
              </>
            ) : isGems ? (
              <>
            <div className="flex items-center justify-between text-xs">
              <div>
                <p className="font-semibold text-[#2C241D]">目标分数</p>
                <p className="text-[11px] text-[#786B5D]">有人达到后打完本轮结算</p>
              </div>
              <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
                {([12, 15, 18] as const).map((score) => (
                  <button
                    key={score}
                    type="button"
                    disabled={!isHost}
                    onClick={() =>
                      void sendRoomCommand(() =>
                        emitAck((cb) =>
                          getSocket().emit(
                            'room:update_config',
                            { code: room.code, config: { ...gemsConfig, targetScore: score } },
                            cb,
                          ),
                        ),
                      )
                    }
                    className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                      gemsConfig.targetScore === score
                        ? 'bg-white text-[#2C241D] shadow-xs'
                        : 'text-[#8C7E6F]'
                    }`}
                  >
                    {score} 分
                  </button>
                ))}
              </div>
            </div>
            <p className="text-[11px] leading-relaxed text-[#786B5D] bg-[#F7F3EC] rounded-xl px-3 py-2">
              每回合三选一：拿 3 枚不同宝石或 2 枚同色宝石；购入一张卡（之后买卡永久便宜 1 枚该色宝石）；预留一张卡并得 1 枚万能<InlineGem color="gold" size={14} />。卡牌颜色凑够，贵客会自动登门 +3 分。
            </p>
              </>
            ) : (
              <>
            <div className="flex items-center justify-between text-xs">
              <div>
                <p className="font-semibold text-[#2C241D]">起飞条件</p>
                <p className="text-[11px] text-[#786B5D]">5 或 6 起飞节奏更快</p>
              </div>
              <div className="flex gap-1 bg-[#F3EDE2] p-1 rounded-xl">
                {(
                  [
                    { id: 'five_or_six', label: '5 / 6' },
                    { id: 'six_only', label: '仅 6' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!isHost}
                    onClick={() =>
                      void sendRoomCommand(() =>
                        emitAck((cb) =>
                          getSocket().emit(
                            'room:update_config',
                            { code: room.code, config: { ...ludoConfig, takeoffRule: opt.id } },
                            cb,
                          ),
                        ),
                      )
                    }
                    className={`px-3 py-1 rounded-lg font-semibold transition ${
                      ludoConfig.takeoffRule === opt.id
                        ? 'bg-white text-[#2C241D] shadow-xs'
                        : 'text-[#786B5D]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between text-xs pt-2 border-t border-[#F0EAE0]">
              <div>
                <p className="font-semibold text-[#2C241D]">同色叠机编队</p>
                <p className="text-[11px] text-[#786B5D]">
                  同格友机一起移动，多机编队被单机撞击可弹回对方
                </p>
              </div>
              <input
                type="checkbox"
                disabled={!isHost}
                checked={ludoConfig.stackingEnabled}
                onChange={(e) =>
                  void sendRoomCommand(() =>
                    emitAck((cb) =>
                      getSocket().emit(
                        'room:update_config',
                        {
                          code: room.code,
                          config: { ...ludoConfig, stackingEnabled: e.target.checked },
                        },
                        cb,
                      ),
                    ),
                  )
                }
                className="w-5 h-5 accent-[#D97706]"
              />
            </label>

            <label className="flex items-center justify-between text-xs pt-2 border-t border-[#F0EAE0]">
              <div>
                <p className="font-semibold text-[#2C241D]">三连 6 惩罚</p>
                <p className="text-[11px] text-[#786B5D]">连续掷出三次 6 点时最前飞机返回基地</p>
              </div>
              <input
                type="checkbox"
                disabled={!isHost}
                checked={ludoConfig.threeSixesPenalty}
                onChange={(e) =>
                  void sendRoomCommand(() =>
                    emitAck((cb) =>
                      getSocket().emit(
                        'room:update_config',
                        {
                          code: room.code,
                          config: { ...ludoConfig, threeSixesPenalty: e.target.checked },
                        },
                        cb,
                      ),
                    ),
                  )
                }
                className="w-5 h-5 accent-[#D97706]"
              />
            </label>
              </>
            )}
          </section>

          {/* Room Membership / Quota Banner */}
          {room.tableHasMember ? (
            <div className="rounded-2xl bg-amber-50/90 border border-amber-200 px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-amber-900">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <MemberMark height={14} />
                <span>
                  桌友会员牌桌 · 全桌无限好友开局
                  {sharedThemeName ? ` · 共享「${sharedThemeName}」桌布` : ''}
                </span>
              </span>
            </div>
          ) : freeDailyFriendMatches > 0 ? (
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#E7DFD1] px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-[#574C41]">
              <span className="min-w-0">
                {humanCount >= 2 ? (
                  hostQuotaLeft > 0 ? (
                    <span>
                      房主今日免费好友开局剩余 <b className="text-[#2C241D]">{hostQuotaLeft}/{freeDailyFriendMatches}</b> 局
                    </span>
                  ) : (
                    <span className="font-semibold text-amber-800">
                      今日免费好友开局已用完，任一人激活会员即可全桌畅玩
                    </span>
                  )
                ) : (
                  <span>{allowsBots ? '单人 + AI 试玩不限次数 · ' : ''}邀请好友每日免费 {freeDailyFriendMatches} 局</span>
                )}
              </span>
              <button
                type="button"
                onClick={() => setMemberSheet({ reason: 'info' })}
                className="shrink-0 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 px-2.5 py-1 text-[11px] font-bold transition"
              >
                激活会员
              </button>
            </div>
          ) : null}

          {/* Bottom Start / Ready Button */}
          <div className="mt-auto pt-2 flex items-center gap-2.5 safe-bottom">
            <EmoteButton
              onSend={(emoteId) =>
                void sendRoomCommand(() =>
                  emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)),
                )
              }
            />

            {isHost ? (
              <button
                type="button"
                onClick={() =>
                  void sendRoomCommand(() =>
                    emitAck((cb) => getSocket().emit('room:start', { code: room.code }, cb)),
                  )
                }
                className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-[#D97706] hover:bg-[#B45309] text-white py-3.5 text-sm font-bold shadow-md active:scale-95 transition fx-ripple press-soft"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>开始对局 ({room.seats.length}/{room.maxSeats})</span>
              </button>
            ) : mySeat ? (
              <button
                type="button"
                onClick={() =>
                  void sendRoomCommand(() =>
                    emitAck((cb) =>
                      getSocket().emit(
                        'room:ready',
                        { code: room.code, ready: !mySeat.ready },
                        cb,
                      ),
                    ),
                  )
                }
                className={`flex-1 rounded-2xl py-3.5 text-sm font-bold shadow-sm active:scale-95 transition ${
                  mySeat.ready
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#2C241D] text-white'
                }`}
              >
                {mySeat.ready ? '已准备（点击取消）' : '点击准备'}
              </button>
            ) : (
              <div className="flex-1 text-center text-xs font-medium text-[#786B5D] py-3">
                正在观战等待开局...
              </div>
            )}
          </div>
        </div>
      )}

      {/* ACTIVE GAME / FINISHED */}
      <Suspense
        fallback={
          <p className="on-table self-center mt-10 rounded-full px-4 py-2 text-sm text-[#574C41]">正在摆桌子…</p>
        }
      >
      {room.status !== 'waiting' && room.game != null && isGems && (
        <GemsGameView
          room={room}
          state={room.game as GemsState}
          mySeatIndex={mySeat?.seatIndex ?? null}
          onAction={(action) =>
            sendGameAction(action)
          }
          onEmote={(emoteId) =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)),
            )
          }
        />
      )}

      {room.status !== 'waiting' && room.game != null && isValley && (
        <ValleyGameView
          room={room}
          state={room.game as ValleyState}
          mySeatIndex={mySeat?.seatIndex ?? null}
          onAction={(action) => sendGameAction(action)}
          onEmote={(emoteId) =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)),
            )
          }
        />
      )}

      {room.status !== 'waiting' && room.game != null && isTalisman && (
        <TalismanGameView
          room={room}
          state={room.game as TalismanState}
          mySeatIndex={mySeat?.seatIndex ?? null}
          onAction={(action) => sendGameAction(action)}
          onEmote={(emoteId) =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)),
            )
          }
        />
      )}

      {room.status !== 'waiting' && room.game != null && isFengsheng && (
        <FengshengGameView
          room={room}
          state={room.game as FsState}
          mySeatIndex={mySeat?.seatIndex ?? null}
          onAction={(action) => sendGameAction(action)}
          onEmote={(emoteId) =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)),
            )
          }
        />
      )}

      {room.status !== 'waiting' && room.game != null && isRailway && (
        <RailwayGameView key={room.code} view={room.game as RailwayView} result={room.result} onAction={sendGameAction}
          onRematch={() => void sendRoomCommand(() => emitAck(cb => getSocket().emit('room:rematch', { code:room.code }, cb)))} />
      )}

      {room.status !== 'waiting' && room.game != null && isArknova && (
        <ArkNovaGameView
          room={room}
          view={room.game as ArkView}
          mySeatIndex={mySeat?.seatIndex ?? null}
          result={room.result}
          isSpectator={role === 'spectator'}
          onAction={(action) => sendGameAction(action)}
          onEmote={(emoteId) =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)),
            )
          }
          onRematch={() =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:rematch', { code: room.code }, cb)),
            )
          }
          onLeave={() => void handleLeave()}
        />
      )}

      {room.status !== 'waiting' && room.game != null && isCitadels && (
        <CitadelsGameView
          room={room}
          view={room.game as CitView}
          mySeatIndex={mySeat?.seatIndex ?? null}
          result={room.result}
          isSpectator={role === 'spectator'}
          onAction={(action) => sendGameAction(action)}
          onEmote={(emoteId) =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)),
            )
          }
          onRematch={() =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:rematch', { code: room.code }, cb)),
            )
          }
          onLeave={() => void handleLeave()}
        />
      )}

      {room.status !== 'waiting' && room.game != null && isAvalon && (
        <AvalonGameView
          room={room}
          view={room.game as AvView}
          mySeatIndex={mySeat?.seatIndex ?? null}
          result={room.result}
          isSpectator={role === 'spectator'}
          onAction={(action) => sendGameAction(action)}
          onEmote={(emoteId) =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)),
            )
          }
          onRematch={() =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:rematch', { code: room.code }, cb)),
            )
          }
          onLeave={() => void handleLeave()}
        />
      )}

      {room.status !== 'waiting' && room.game != null && isIsle && (
        <IsleGameView
          room={room}
          view={room.game as IsleView}
          mySeatIndex={mySeat?.seatIndex ?? null}
          onAction={(action) => sendGameAction(action)}
          onEmote={(emoteId) =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)),
            )
          }
        />
      )}

      {room.status !== 'waiting' && room.game != null && isLastcard && (
        <LastcardGameView
          room={room}
          view={room.game as LcView}
          mySeatIndex={mySeat?.seatIndex ?? null}
          onAction={(action) => sendGameAction(action)}
          onEmote={(emoteId) =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)),
            )
          }
        />
      )}

      {room.status !== 'waiting' && room.game != null && isDrift && (
        <DriftGameView
          room={room}
          view={room.game as DriftView}
          mySeatIndex={mySeat?.seatIndex ?? null}
          onAction={(action) => sendGameAction(action)}
          onEmote={(emoteId) =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)),
            )
          }
        />
      )}

      {room.status !== 'waiting' && room.game != null && isGomoku && (
        <GomokuGameView
          room={room}
          view={room.game as GomokuView}
          mySeatIndex={mySeat?.seatIndex ?? null}
          onAction={(action) => sendGameAction(action)}
          onEmote={(emoteId) =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)),
            )
          }
        />
      )}

      {room.status !== 'waiting' && room.game != null && isXiangqi && (
        <XiangqiGameView
          room={room}
          view={room.game as XqView}
          mySeatIndex={mySeat?.seatIndex ?? null}
          onAction={(action) => sendGameAction(action)}
          onEmote={(emoteId) =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)),
            )
          }
        />
      )}

      {room.status !== 'waiting' && room.game != null && isHoldem && (
        <HoldemGameView
          room={room}
          view={room.game as HoldemView}
          mySeatIndex={mySeat?.seatIndex ?? null}
          onAction={(action) => sendGameAction(action)}
          onEmote={(emoteId) =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)),
            )
          }
        />
      )}

      {room.status !== 'waiting' && room.game != null && isDoudizhu && (
        <DdzGameView
          room={room}
          view={room.game as DdzView}
          mySeatIndex={mySeat?.seatIndex ?? null}
          onAction={(action) => sendGameAction(action)}
          onEmote={(emoteId) =>
            void sendRoomCommand(() => emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)))
          }
        />
      )}

      {room.status !== 'waiting' && room.game != null && isGuandan && (
        <GdGameView
          room={room}
          view={room.game as GdView}
          mySeatIndex={mySeat?.seatIndex ?? null}
          onAction={(action) => sendGameAction(action)}
          onEmote={(emoteId) =>
            void sendRoomCommand(() => emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)))
          }
        />
      )}

      {room.status !== 'waiting' && room.game != null && isDengyan && (
        <DengyanGameView
          room={room}
          view={room.game as DengyanView}
          mySeatIndex={mySeat?.seatIndex ?? null}
          onAction={(action) => sendGameAction(action)}
          onEmote={(emoteId) =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)),
            )
          }
        />
      )}

      {room.status !== 'waiting' && room.game != null && isDraw && (
        <DrawGameView
          room={room}
          view={room.game as DrawView}
          mySeatIndex={mySeat?.seatIndex ?? null}
          onAction={(action) => sendGameAction(action)}
          onEmote={(emoteId) =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)),
            )
          }
          onError={showToast}
        />
      )}

      {room.status !== 'waiting' && room.game != null && isFoundry && (
        <FoundryGameView
          room={room}
          view={room.game as FoundryView}
          mySeatIndex={mySeat?.seatIndex ?? null}
          onAction={(action) => sendGameAction(action)}
          onEmote={(emoteId) =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)),
            )
          }
        />
      )}

      {room.status !== 'waiting' && room.game != null && isDuel && (
        <DuelGameView
          room={room}
          view={room.game as DuelView}
          mySeatIndex={mySeat?.seatIndex ?? null}
          onAction={(action) => sendGameAction(action)}
          onEmote={(emoteId) =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)),
            )
          }
        />
      )}

      {room.status !== 'waiting' && room.game != null && isMosaic && (
        <MosaicGameView
          room={room}
          view={room.game as MosaicView}
          mySeatIndex={mySeat?.seatIndex ?? null}
          onAction={(action) => sendGameAction(action)}
          onEmote={(emoteId) =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)),
            )
          }
        />
      )}

      {room.status !== 'waiting' && room.game != null && isMonopoly && (
        <MonoGameView
          room={room}
          view={room.game as MonoView}
          mySeatIndex={mySeat?.seatIndex ?? null}
          onAction={(action) => sendGameAction(action)}
          onEmote={(emoteId) =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)),
            )
          }
        />
      )}

      {room.status !== 'waiting' && room.game != null && isCodenames && (
        <CnGameView
          room={room}
          view={room.game as CnView}
          mySeatIndex={mySeat?.seatIndex ?? null}
          onAction={(action) => sendGameAction(action)}
          onEmote={(emoteId) =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)),
            )
          }
        />
      )}

      {room.status !== 'waiting' && room.game != null && isGreed && (
        <GreedGameView
          room={room}
          view={room.game as GreedView}
          mySeatIndex={mySeat?.seatIndex ?? null}
          onAction={(action) => sendGameAction(action)}
          onEmote={(emoteId) =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)),
            )
          }
        />
      )}

      {room.status !== 'waiting' && room.game != null && isSixth && (
        <SixthGameView
          room={room}
          view={room.game as SixView}
          mySeatIndex={mySeat?.seatIndex ?? null}
          onAction={(action) => sendGameAction(action)}
          onEmote={(emoteId) =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)),
            )
          }
        />
      )}

      {room.status !== 'waiting' && room.game != null && isLuckybox && (
        <LuckyboxGameView
          room={room}
          state={room.game as LbState}
          mySeatIndex={mySeat?.seatIndex ?? null}
          onAction={(action) => sendGameAction(action)}
          onEmote={(emoteId) =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)),
            )
          }
        />
      )}

      {room.status !== 'waiting' && ludoState && !isGems && !isValley && !isTalisman && !isFengsheng && !isLuckybox && !isRailway && !isSixth && !isIsle && !isAvalon && !isLastcard && !isCitadels && !isArknova && !isGreed && !isCodenames && !isMonopoly && !isMosaic && !isDuel && !isFoundry && !isDrift && !isGomoku && !isXiangqi && !isHoldem && !isDengyan && !isDraw && !isDoudizhu && !isGuandan && (
        <LudoGameView
          room={room}
          state={ludoState}
          mySeatIndex={mySeat?.seatIndex ?? null}
          onRoll={handleRoll}
          onMove={(pieceId) => void handleMovePiece(pieceId)}
          onEmote={(emoteId) =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:emote', { code: room.code, emoteId }, cb)),
            )
          }
        />
      )}

      </Suspense>

      {levelSeat !== null && room.status === 'waiting' && room.seats.find((s) => s.seatIndex === levelSeat)?.isBot && (
        <BotLevelSheet
          title={`调整 ${room.seats.find((s) => s.seatIndex === levelSeat)!.nickname} 的水平`}
          descriptions={isDoudizhu ? DDZ_BOT_DESCRIPTIONS : isGuandan ? GD_BOT_DESCRIPTIONS : isDengyan ? DENGYAN_BOT_DESCRIPTIONS : isHoldem ? HOLDEM_BOT_DESCRIPTIONS : isGomoku ? GOMOKU_BOT_DESCRIPTIONS : isXiangqi ? XQ_BOT_DESCRIPTIONS : isArknova ? ARK_BOT_DESCRIPTIONS : isDrift ? DRIFT_BOT_DESCRIPTIONS : isFoundry ? FOUNDRY_BOT_DESCRIPTIONS : isDuel ? DUEL_BOT_DESCRIPTIONS : isMosaic ? MOSAIC_BOT_DESCRIPTIONS : isMonopoly ? MONO_BOT_DESCRIPTIONS : isCodenames ? CN_BOT_DESCRIPTIONS : isGreed ? GREED_BOT_DESCRIPTIONS : isCitadels ? CIT_BOT_DESCRIPTIONS : isLastcard ? LC_BOT_DESCRIPTIONS : isAvalon ? AV_BOT_DESCRIPTIONS : isIsle ? ISLE_BOT_DESCRIPTIONS : isSixth ? SIX_BOT_DESCRIPTIONS : isRailway ? RAIL_BOT_DESCRIPTIONS : isValley ? VALLEY_BOT_LEVEL_DESCRIPTIONS : isTalisman ? TALISMAN_BOT_LEVEL_DESCRIPTIONS : isFengsheng ? FS_BOT_LEVEL_DESCRIPTIONS : isLuckybox ? LB_BOT_LEVEL_DESCRIPTIONS : undefined}
          current={room.seats.find((s) => s.seatIndex === levelSeat)!.botLevel ?? 'normal'}
          hardLocked={hardBotMembersOnly && !isSupporter(user)}
          onRequireMember={() => {
            setLevelSeat(null);
            setMemberSheet({
              reason: 'hard_bot',
              message: '「高手 AI」为桌友会员房主专属权益，激活后可在本桌与以后所有房间添加高手 AI 陪练。',
            });
          }}
          onClose={() => setLevelSeat(null)}
          onSelect={(level) => {
            const seatIndex = levelSeat;
            setLevelSeat(null);
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:set_bot_level', { code: room.code, seatIndex, level }, cb)),
            );
          }}
        />
      )}

      <MembershipSheet
        open={memberSheet !== null}
        reason={memberSheet?.reason ?? 'info'}
        message={memberSheet?.message}
        quotaUsed={hostQuotaUsed}
        quotaLimit={freeDailyFriendMatches}
        onClose={() => setMemberSheet(null)}
        onActivated={() => {
          void syncRoom();
          void refreshQuota();
        }}
      />

      {room.status === 'finished' && !isRailway && !isAvalon && !isCitadels && !isArknova && room.result && showSettlement && (
        <SettlementModal
          roomCode={room.code}
          result={room.result}
          isSpectator={role === 'spectator'}
          onRematch={() =>
            void sendRoomCommand(() =>
              emitAck((cb) => getSocket().emit('room:rematch', { code: room.code }, cb)),
            )
          }
          onLeave={() => void handleLeave()}
        />
      )}
    </div>
    </PrankContext.Provider>
  );
}
