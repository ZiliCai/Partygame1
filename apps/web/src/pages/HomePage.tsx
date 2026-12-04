import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronRight, Clock, Dices, Medal, Plus, Search, Sparkles, Trophy, Users, X } from 'lucide-react';
import { MemberMark } from '../components/MemberMark';
import {
  GAME_CATALOG,
  GAME_CATEGORIES,
  GAME_CATEGORY,
  isSupporter,
  type GameCategoryId,
  isValidRoomCode,
  normalizeRoomCode,
  type GameCatalogEntry,
  type GameType,
  type RoomState,
} from '@partygame/shared';
import { useAuth } from '../context/AuthContext';
import { api, getStoredLastRoom, setStoredLastRoom } from '../lib/api';
import { emitAck, ensureConnected, getSocket } from '../lib/socket';
import { sound } from '../lib/sound';
import { AvatarBadge } from '../components/AvatarBadge';
import { AuthModal } from '../components/AuthModal';
import { GameCoverArt } from '../components/GameCoverArt';
import { GamePicker } from '../components/GamePicker';
import { SITE_ICP, SITE_POLICE } from '../lib/site';
import { recentGames } from '../lib/recentGames';

export function HomePage() {
  const { user, loading, ensureAuth, disabledGames, friendQuota, freeDailyFriendMatches } = useAuth();
  const navigate = useNavigate();
  const visibleGames = GAME_CATALOG.filter((g) => !disabledGames.includes(g.id));
  const isMember = isSupporter(user);
  const quotaLimit = friendQuota?.limit ?? freeDailyFriendMatches;
  const quotaRemaining = Math.max(0, quotaLimit - (friendQuota?.used ?? 0));

  const [joinCode, setJoinCode] = useState('');
  const [busyGame, setBusyGame] = useState<GameType | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [rejoinRoom, setRejoinRoom] = useState<RoomState | null>(null);
  const [picked, setPicked] = useState<GameCatalogEntry | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [shelf, setShelf] = useState<GameCategoryId | 'all'>('all');
  const [players, setPlayers] = useState<number | null>(null);
  const [recent] = useState(() => recentGames().filter((id) => visibleGames.some((g) => g.id === id)));
  const q = query.trim();
  const filtering = q !== '' || shelf !== 'all' || players !== null;
  const shownGames = visibleGames.filter(
    (g) =>
      (shelf === 'all' || GAME_CATEGORY[g.id] === shelf) &&
      (players === null || (players >= 5 ? g.maxPlayers >= 5 : g.minPlayers <= players && players <= g.maxPlayers)) &&
      (q === '' || g.name.includes(q) || g.subtitle.includes(q) || GAME_CATEGORIES.find((c) => c.id === GAME_CATEGORY[g.id])!.name.includes(q)),
  );

  useEffect(() => {
    if (!user) return;
    const lastCode = getStoredLastRoom();
    if (!lastCode) return;
    api
      .getRoom(lastCode)
      .then((res) => {
        if (res.room.status !== 'finished') {
          setRejoinRoom(res.room);
        } else {
          setStoredLastRoom(null);
        }
      })
      .catch(() => {
        setStoredLastRoom(null);
      });
  }, [user]);

  const handleCreateRoom = async (gameType: GameType) => {
    sound.unlock();
    setError(null);
    setBusyGame(gameType);
    try {
      await ensureAuth();
      const socket = getSocket();
      await ensureConnected(socket);
      const { room } = await emitAck<{ room: RoomState }>((cb) =>
        socket.emit('room:create', { gameType, visibility: 'private' }, cb),
      );
      setStoredLastRoom(room.code);
      navigate(`/room/${room.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : '创建房间失败');
      // The reason is shown on the page, behind these sheets
      setPicked(null);
      setPickerOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setBusyGame(null);
    }
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    sound.unlock();
    const cleaned = normalizeRoomCode(joinCode);
    if (!isValidRoomCode(cleaned)) {
      setError('请输入 6 位房间码（字母或数字）');
      return;
    }
    setError(null);
    navigate(`/room/${cleaned}`);
  };

  return (
    <div className="app-shell flex flex-col max-w-lg md:max-w-3xl lg:max-w-5xl mx-auto px-4 pt-4 pb-8">
      {/* Header */}
      <header className="flex items-center justify-between mb-5">
        <div className="on-table flex items-center gap-2.5 rounded-2xl pl-1.5 pr-3 py-1.5">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#EA580C] to-[#D97706] text-white flex items-center justify-center shadow-sm">
            <Dices className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-[#2C241D] leading-tight">
              partygame
            </h1>
            <p className="text-[11px] text-[#786B5D]">点开链接 · 好友随时开一局</p>
          </div>
        </div>

        {user && (
          <button
            type="button"
            onClick={() => navigate('/profile')}
            className="flex items-center gap-2 rounded-full bg-[#FFFDF9] border border-[#E7DFD1] pl-1.5 pr-3 py-1 shadow-xs active:scale-95 transition"
          >
            <AvatarBadge avatarId={user.avatarId} frameId={user.frameId} size="sm" />
            <div className="text-left">
              <p className="text-xs font-semibold leading-tight text-[#2C241D] max-w-[110px] [overflow-wrap:anywhere]">
                {user.nickname}
              </p>
              <p className="flex items-center gap-1 text-[10px] text-[#786B5D]">
                {isSupporter(user) && <MemberMark height={12} />}
                <span>{user.isGuest ? '游客 · 战绩' : '个人中心'}</span>
              </p>
            </div>
          </button>
        )}
      </header>

      {/* Random pick by head count */}
      <button
        type="button"
        onClick={() => {
          sound.unlock();
          setPickerOpen(true);
        }}
        className="mb-4 md:max-w-lg w-full flex items-center gap-3 rounded-3xl bg-gradient-to-r from-[#EA580C] to-[#D97706] text-white px-4 py-3 shadow-md text-left active:scale-[0.98] transition fx-ripple"
      >
        <span className="w-10 h-10 shrink-0 rounded-2xl bg-white/20 flex items-center justify-center">
          <Dices className="w-5 h-5" />
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-base font-extrabold leading-tight">不知道玩啥？</span>
          <span className="block text-[11.5px] text-white/85 mt-0.5">说几个人，随机摇一款适合的桌游</span>
        </span>
        <ChevronRight className="w-5 h-5 shrink-0 opacity-80" />
      </button>

      {/* Rejoin Active Room Banner */}
      {rejoinRoom && (
        <div className="mb-4 rounded-2xl bg-amber-50 border border-amber-200 p-3.5 flex items-center justify-between shadow-xs">
          <div>
            <p className="text-xs font-bold text-amber-900">
              检测到进行中的房间 #{rejoinRoom.code}
            </p>
            <p className="text-[11px] text-amber-700 mt-0.5">
              当前 {rejoinRoom.seats.length} 位玩家 · 点击一键回到牌桌
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate(`/room/${rejoinRoom.code}`)}
            className="rounded-xl bg-[#D97706] text-white text-xs font-semibold px-3.5 py-2 shrink-0 active:scale-95 transition fx-ripple"
          >
            重连回房
          </button>
        </div>
      )}

      {/* Join by Room Code */}
      <section className="rounded-3xl bg-[#FFFDF9] border border-[#E7DFD1] p-4 shadow-xs mb-5 md:max-w-lg">
        <div className="flex items-center justify-between mb-2.5">
          <h2 className="text-sm font-bold text-[#2C241D] flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#D97706]" />
            <span>加入好友房间</span>
          </h2>
          {user?.isGuest && (
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="text-[11px] font-semibold text-[#D97706] hover:underline"
            >
              登录 / 绑定账号
            </button>
          )}
        </div>

        <form onSubmit={handleJoinRoom} className="flex gap-2">
          <input
            type="text"
            inputMode="text"
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value={joinCode}
            onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
            placeholder="输入 6 位房间码"
            className="min-w-0 uppercase font-mono flex-1 rounded-xl border border-[#E7DFD1] bg-[#F7F3EC]/60 px-3.5 py-2.5 text-sm font-semibold tracking-widest outline-none focus:border-[#D97706] focus:bg-white"
          />
          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-1 rounded-xl bg-[#2C241D] hover:bg-black text-white px-4 py-2.5 text-sm font-semibold active:scale-95 transition shrink-0 fx-ripple"
          >
            <span>进房</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {error && <p className="mt-2 text-xs text-red-600 font-medium">{error}</p>}

        {user && quotaLimit > 0 && (
          <Link
            to="/profile"
            className="@container mt-2.5 block rounded-xl bg-[#FAF6EE] border border-[#EFE7D8] px-3 py-1.5 text-[11px] leading-[16px] text-[#574C41] hover:bg-[#FEF3C7]/60 transition"
          >
            <span className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 min-w-0">
                <MemberMark height={14} dim={!isMember} />
                {/* One line when it fits (about 315px); otherwise two whole phrases, never a break mid-phrase. */}
                <span className="flex flex-col @min-[320px]:flex-row @min-[320px]:gap-1 whitespace-nowrap">
                  {isMember ? (
                    <>
                      <span>桌友会员生效中</span>
                      <span className="hidden @min-[320px]:inline">·</span>
                      <span className="text-[#786B5D] @min-[320px]:text-inherit">全桌无限好友开局</span>
                    </>
                  ) : (
                    <>
                      <span>
                        今日免费好友开局剩余 <b className="font-semibold text-[#2C241D] tabular-nums">{quotaRemaining}/{quotaLimit}</b> 局
                      </span>
                      <span className="hidden @min-[320px]:inline">·</span>
                      <span className="text-[#786B5D] @min-[320px]:text-inherit">单人 AI 不限</span>
                    </>
                  )}
                </span>
              </span>
              <span className="shrink-0 whitespace-nowrap font-semibold text-[#D97706]">
                {isMember ? '查看权益' : '¥6/月 畅玩'}
              </span>
            </span>
          </Link>
        )}
      </section>

      {/* Game Catalog: a compact grid; tap a game for details and to open a room */}
      <section className="flex-1">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="on-table rounded-full px-2.5 min-[360px]:px-3 py-1.5 text-sm font-bold text-[#2C241D] flex items-center gap-1.5 whitespace-nowrap shrink-0">
            <Sparkles className="hidden min-[360px]:block w-4 h-4 text-[#D97706]" />
            <span>选择桌游开黑</span>
          </h2>
          {/* One pill, two halves: the weekly board and my record. */}
          <nav className="on-table flex items-center rounded-full p-0.5 text-xs font-semibold text-[#574C41] whitespace-nowrap shrink-0">
            <button
              type="button"
              onClick={() => navigate('/leaderboard')}
              className="flex items-center gap-1 rounded-full px-2 min-[360px]:px-2.5 py-1 hover:bg-white/70 hover:text-[#2C241D] transition"
            >
              <Medal className="hidden min-[360px]:block w-3.5 h-3.5 text-amber-600" />
              <span>本周榜</span>
            </button>
            <span className="h-3.5 w-px bg-[#D8CCB8]" aria-hidden />
            <button
              type="button"
              onClick={() => navigate('/profile')}
              className="flex items-center gap-1 rounded-full px-2 min-[360px]:px-2.5 py-1 hover:bg-white/70 hover:text-[#2C241D] transition"
            >
              <Trophy className="hidden min-[360px]:block w-3.5 h-3.5 text-amber-600" />
              <span>我的战绩</span>
            </button>
          </nav>
        </div>

        {/* Finding a game: search, shelves, and how many are playing. */}
        <div className="mb-3 space-y-2">
          <label className="on-table flex items-center gap-2 rounded-2xl px-3 py-2">
            <Search className="w-4 h-4 shrink-0 text-[#8C7E6F]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜游戏名，比如 斗地主"
              className="min-w-0 flex-1 bg-transparent text-sm text-[#2C241D] placeholder:text-[#A89A88] outline-none"
            />
            {query && (
              <button type="button" aria-label="清空" onClick={() => setQuery('')} className="grid size-6 place-items-center rounded-full text-[#8C7E6F]">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </label>
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5 no-scrollbar">
            {[{ id: 'all' as const, name: '全部' }, ...GAME_CATEGORIES].map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setShelf(c.id)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                  shelf === c.id ? 'bg-[#2C241D] text-[#FDE68A] shadow-sm' : 'on-table text-[#574C41]'
                }`}
              >
                {c.name}
                <span className="ml-1 font-semibold opacity-60 tabular-nums">
                  {c.id === 'all' ? visibleGames.length : visibleGames.filter((g) => GAME_CATEGORY[g.id] === c.id).length}
                </span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="on-table shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold text-[#786B5D]">
              <Users className="mr-0.5 inline w-3 h-3 -mt-0.5" />几个人
            </span>
            {[2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setPlayers((p) => (p === n ? null : n))}
                className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums transition ${
                  players === n ? 'bg-[#D97706] text-white shadow-sm' : 'on-table text-[#574C41]'
                }`}
              >
                {n === 5 ? '5+' : n}
              </button>
            ))}
          </div>
        </div>

        {!filtering && recent.length > 0 && (
          <div className="mb-3">
            <p className="on-table mb-1.5 inline-block rounded-full px-2.5 py-1 text-[11px] font-bold text-[#786B5D]">最近玩过</p>
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 no-scrollbar">
              {recent.map((id) => {
                const g = visibleGames.find((x) => x.id === id)!;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPicked(g)}
                    className="w-[104px] shrink-0 overflow-hidden rounded-2xl border border-[#E7DFD1] bg-[#FFFDF9] text-left shadow-xs active:scale-[0.97] transition"
                  >
                    <span className="relative block aspect-[16/10] w-full overflow-hidden">
                      <GameCoverArt gameId={g.id} isAvailable />
                    </span>
                    <span className="block px-2 py-1.5 text-xs font-bold text-[#2C241D]">{g.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {shownGames.map((game) => (
            <GameTile key={game.id} game={game} busy={busyGame === game.id} onOpen={() => setPicked(game)} />
          ))}
        </div>
        {shownGames.length === 0 && (
          <div className="on-table rounded-2xl px-4 py-6 text-center text-sm text-[#786B5D]">
            没有符合条件的游戏。
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setShelf('all');
                setPlayers(null);
              }}
              className="ml-1 font-bold text-[#B45309] underline underline-offset-2"
            >
              看全部
            </button>
          </div>
        )}
      </section>

      {/* Footer; filing numbers appear only when configured */}
      <footer className="mt-8 pt-4 border-t border-[#E7DFD1]/80 text-center text-[11px] text-[#9A8E80] space-y-1">
        <p>partygame · 好友聚会桌游空间（无广告 · 全部玩法平等开放）</p>
        <p className="flex flex-wrap items-center justify-center gap-x-3">
          <Link to="/privacy" className="underline underline-offset-2">
            隐私说明
          </Link>
          {SITE_ICP && (
            <a href="https://beian.miit.gov.cn/" target="_blank" rel="noreferrer">
              {SITE_ICP}
            </a>
          )}
          {SITE_POLICE && (
            <a href="https://beian.mps.gov.cn/" target="_blank" rel="noreferrer">
              {SITE_POLICE}
            </a>
          )}
        </p>
      </footer>

      {picked && (
        <GameSheet
          game={picked}
          busy={busyGame === picked.id}
          disabled={loading}
          onClose={() => setPicked(null)}
          onCreate={() => void handleCreateRoom(picked.id)}
        />
      )}

      {pickerOpen && (
        <GamePicker
          busyGame={busyGame}
          disabled={loading}
          disabledGames={disabledGames}
          onClose={() => setPickerOpen(false)}
          onCreate={(id) => void handleCreateRoom(id)}
        />
      )}

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}

function GameMeta({ game, size = 'sm' }: { game: GameCatalogEntry; size?: 'sm' | 'md' }) {
  const text = size === 'sm' ? 'text-[11px]' : 'text-xs';
  const icon = size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5';
  return (
    <span className={`flex items-center gap-2 ${text} text-[#8C7E6F] font-medium`}>
      <span className="inline-flex items-center gap-0.5">
        <Users className={icon} />
        {game.minPlayers === game.maxPlayers ? game.minPlayers : `${game.minPlayers}–${game.maxPlayers}`} 人
      </span>
      <span className="inline-flex items-center gap-0.5">
        <Clock className={icon} />
        {game.estimatedMinutes.replace(' 分钟', ' 分')}
      </span>
    </span>
  );
}

/** One game in the catalog grid: cover, name, one-line pitch, players and length. */
function GameTile({ game, busy, onOpen }: { game: GameCatalogEntry; busy: boolean; onOpen: () => void }) {
  const isAvailable = game.status === 'available';
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`group text-left rounded-2xl border overflow-hidden transition active:scale-[0.97] hover:-translate-y-0.5 hover:shadow-md ${
        isAvailable ? 'bg-[#FFFDF9] border-[#E7DFD1] shadow-sm' : 'bg-[#FAF6EE]/90 border-[#E7DFD1]/80'
      }`}
    >
      <div className="relative aspect-[3/2] overflow-hidden bg-[#EFE7D8]">
        <GameCoverArt gameId={game.id} isAvailable={isAvailable} />
        {isAvailable && game.isNew && (
          <span className="absolute top-1.5 left-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold shadow-xs bg-emerald-500 text-white">
            新上线
          </span>
        )}
        {busy && (
          <span className="absolute inset-0 flex items-center justify-center bg-black/35 text-xs font-bold text-white">建房中…</span>
        )}
      </div>
      <div className="px-2.5 pt-2 pb-2.5">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: game.accentColor }} />
          <h3 className={`text-[15px] font-bold leading-tight truncate ${isAvailable ? 'text-[#2C241D]' : 'text-[#786B5D]'}`}>{game.name}</h3>
        </div>
        <p className="mt-0.5 text-[11px] leading-4 text-[#786B5D] truncate">{game.subtitle}</p>
        <div className="mt-1.5">
          <GameMeta game={game} />
        </div>
      </div>
    </button>
  );
}

/** Game details: the full pitch and the button that opens a room. */
function GameSheet({
  game,
  busy,
  disabled,
  onClose,
  onCreate,
}: {
  game: GameCatalogEntry;
  busy: boolean;
  disabled: boolean;
  onClose: () => void;
  onCreate: () => void;
}) {
  const isAvailable = game.status === 'available';
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-[2px] md:items-center md:p-6"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg overflow-hidden rounded-t-3xl md:rounded-3xl bg-[#FFFDF9] shadow-2xl animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative aspect-[3/2] max-h-64 w-full bg-[#EFE7D8]">
          <GameCoverArt gameId={game.id} isAvailable={isAvailable} />
        </div>
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/40 text-white flex items-center justify-center backdrop-blur-sm"
          aria-label="关闭"
        >
          <X className="w-4 h-4" />
        </button>
        <div className="p-4 pb-5 safe-bottom">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: game.accentColor }} />
            <h3 className="text-lg font-extrabold text-[#2C241D]">{game.name}</h3>
            {isAvailable && game.isNew && (
              <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[11px] font-bold text-white">新上线</span>
            )}
          </div>
          <p className="mt-0.5 text-xs font-medium text-[#786B5D]">{game.subtitle}</p>
          <p className="mt-3 text-[13px] leading-relaxed text-[#3B2F25]">{game.description}</p>
          <div className="mt-3">
            <GameMeta game={game} size="md" />
          </div>
          {isAvailable ? (
            <button
              type="button"
              disabled={disabled || busy}
              onClick={onCreate}
              className="mt-4 w-full flex items-center justify-center gap-1.5 rounded-2xl bg-[#D97706] hover:bg-[#B45309] disabled:opacity-60 text-white h-12 text-sm font-bold shadow-sm active:scale-[0.98] transition fx-ripple"
            >
              <Plus className="w-4 h-4" />
              <span>{busy ? '建房中…' : '创建房间，邀请好友'}</span>
            </button>
          ) : (
            <div className="mt-4 w-full rounded-2xl bg-[#EDE6D8] text-[#786B5D] h-12 flex items-center justify-center text-sm font-semibold">
              敬请期待
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
