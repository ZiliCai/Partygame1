import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Clock3,
  Dices,
  DoorOpen,
  Gamepad2,
  History,
  Medal,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  GAME_CATALOG,
  GAME_CATEGORIES,
  GAME_CATEGORY,
  MOODS,
  PARTY_CAPACITY,
  allowanceText,
  isSupporter,
  isValidRoomCode,
  normalizeRoomCode,
  recommendations,
  type GameCategoryId,
  type GameCatalogEntry,
  type GameType,
  type RoomState,
  type DiscoveryFilter,
  type Mood,
} from '@partygame/shared';
import { useAuth } from '../context/AuthContext';
import { api, getStoredLastRoom, setStoredLastRoom } from '../lib/api';
import { emitAck, ensureConnected, getSocket } from '../lib/socket';
import { sound } from '../lib/sound';
import { AvatarBadge } from '../components/AvatarBadge';
import { AuthModal } from '../components/AuthModal';
import { GameCoverArt } from '../components/GameCoverArt';
import { GamePicker } from '../components/GamePicker';
import { GameIntro, GameInfo } from '../components/club/GameIntro';
import { Brand, Sheet } from '../components/club/Sheet';
import { lazyPage } from '../lib/lazyPage';
import { SITE_ICP, SITE_POLICE } from '../lib/site';
import { recentGames } from '../lib/recentGames';
import { Suspense } from 'react';
const ShopSheet = lazyPage(() => import('../components/Pranks'), 'ShopSheet');

const highlights: GameType[] = [
  'skylift',
  'draw',
  'beacon',
  'doudizhu',
  'isle',
  'undertow',
  'avalon',
  'guandan',
  'arknova',
  'drift',
  'talisman',
  'mosaic',
  'lastcard',
  'gomoku',
  'duel',
];
const counts = Array.from({ length: PARTY_CAPACITY }, (_, i) => i + 1);

function Tile({ game, open, small = false }: { game: GameCatalogEntry; open: () => void; small?: boolean }) {
  return (
    <button className={'club-tile' + (small ? ' mini-tile' : '')} onClick={open}>
      <span className="club-art">
        <GameCoverArt gameId={game.id} isAvailable />
        {game.isNew && !small && <span className="club-new">新上线</span>}
      </span>
      <span className="club-copy">
        <strong>{game.name}</strong>
        {!small && (
          <>
            <span>{game.subtitle}</span>
            <GameInfo game={game} />
          </>
        )}
      </span>
    </button>
  );
}

export function HomePage() {
  const { user, loading, ensureAuth, disabledGames, friendQuota, freeDailyFriendMatches } = useAuth();
  const navigate = useNavigate();
  const [join, setJoin] = useState(false);
  const [shop, setShop] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [code, setCode] = useState('');
  const [rejoin, setRejoin] = useState<RoomState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pool, draw] = useState<GameCatalogEntry[]>([]);
  const [params, setParams] = useSearchParams();
  const linkedGame = GAME_CATALOG.find((g) => g.id === params.get('game') && g.status === 'available');
  const [picked, setPicked] = useState<GameCatalogEntry | null>(linkedGame ?? null);
  const [query, setQuery] = useState('');
  const category = GAME_CATEGORIES.find((c) => c.id === params.get('category'))?.id
    ?? (linkedGame ? GAME_CATEGORY[linkedGame.id] : 'all');
  const setCategory = (id: GameCategoryId | 'all') => {
    const next = new URLSearchParams(params);
    next.delete('game');
    if (id === 'all') next.delete('category');
    else next.set('category', id);
    setParams(next, { replace: true, preventScrollReset: true });
  };
  const [jumpToLibrary] = useState(category !== 'all' || window.location.hash === '#library');
  useEffect(() => {
    if (!jumpToLibrary || loading) return;
    const frame = requestAnimationFrame(() => document.getElementById('library')?.scrollIntoView({ behavior: 'instant' }));
    return () => cancelAnimationFrame(frame);
  }, [jumpToLibrary, loading]);
  const [prefs, setPrefs] = useState<DiscoveryFilter>({});
  const [recent] = useState(recentGames);
  const limit = friendQuota?.limit ?? freeDailyFriendMatches;
  const left = Math.max(0, limit - (friendQuota?.used ?? 0));
  const filtered = !!(
    prefs.count ||
    prefs.minutes ||
    prefs.beginner ||
    prefs.mood ||
    prefs.difficulty ||
    query.trim() ||
    category !== 'all'
  );
  const visible = GAME_CATALOG.filter((g) => !disabledGames.includes(g.id) && g.status === 'available');
  const byId = (id: GameType) => visible.find((g) => g.id === id);
  const history = recent.map(byId).filter((g): g is GameCatalogEntry => !!g);
  const candidates = recommendations(prefs, visible);
  const games = candidates.filter(
    (g) =>
      (category === 'all' || GAME_CATEGORY[g.id] === category) &&
      [g.name, g.subtitle, GAME_CATEGORIES.find((c) => c.id === GAME_CATEGORY[g.id])?.name ?? ''].some((t) =>
        t.includes(query.trim()),
      ),
  );
  const [rotation, setRotation] = useState(0);
  const featured = highlights.map(byId).filter((g): g is GameCatalogEntry => !!g);
  const picks = featured.length ? featured : candidates;
  const featuredRow = [...picks.slice(rotation), ...picks.slice(0, rotation)].slice(0, 4);
  const update = (v: DiscoveryFilter) => {
    setRotation(0);
    setPrefs(v);
  };
  const clear = () => {
    update({});
    setQuery('');
    setCategory('all');
  };
  const recommend = () => {
    sound.unlock();
    sound.playDice();
    draw(games);
  };
  useEffect(() => {
    if (!user) return;
    const last = getStoredLastRoom();
    if (!last) return;
    let live = true;
    api
      .getRoom(last)
      .then(({ room }) => {
        if (
          live &&
          (room.seats.some((s) => s.userId === user.id) || room.spectators.some((s) => s.userId === user.id))
        )
          setRejoin(room);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [user?.id]);
  async function create(game?: GameType, practice = false) {
    if (busy) return;
    const gameType = game ?? visible[0]?.id;
    if (!gameType) {
      setError('当前没有可用的游戏');
      return;
    }
    sound.unlock();
    setError('');
    setBusy(true);
    try {
      await ensureAuth();
      const socket = getSocket();
      await ensureConnected(socket);
      const { room } = await emitAck<{ room: RoomState }>((cb) =>
        socket.emit('room:create', { gameType, visibility: 'private', gathering: !game, practice }, cb),
      );
      setStoredLastRoom(room.code);
      navigate('/room/' + room.code);
    } catch (e) {
      draw([]);
      setPicked(null);
      if (linkedGame) setCategory(category);
      setError(e instanceof Error ? e.message : '创建失败，请重试');
      window.scrollTo(0, 0);
    } finally {
      setBusy(false);
    }
  }
  const actDisabled = busy || loading;
  return (
    <main className="club-home">
      <div className="club-wrap">
        <header className="club-head">
          <Brand />
          <nav>
            <a href="#library">
              <Gamepad2 />
              全部游戏
            </a>
            <Link to="/leaderboard">
              <Medal />
              本周榜
            </Link>
            <Link to="/reports">
              <CalendarDays />
              聚会战报
            </Link>
            <Link to="/profile">
              <History />
              我的战绩
            </Link>
          </nav>
          <button
            className="club-wallet"
            onClick={() => setShop(true)}
            aria-label={'金币商店，余额 ' + (user?.coins ?? 0)}
          >
            <ShoppingBag size={17} />
            <b>{user?.coins ?? 0}</b>
          </button>
          {user && (
            <button
              className="club-account"
              aria-label={'个人中心 ' + user.nickname}
              onClick={() => navigate('/profile')}
            >
              <AvatarBadge avatarId={user.avatarId} frameId={user.frameId} size="md" />
              <span>{user.nickname}</span>
            </button>
          )}
        </header>
        {error && (
          <p role="alert" className="club-warn">
            {error}
          </p>
        )}
        {rejoin && (
          <button className="club-return" onClick={() => navigate('/room/' + rejoin.code)}>
            <History size={18} />
            <span>
              回到 {rejoin.party?.picking ? '聚会' : byId(rejoin.gameType)?.name} · {rejoin.code}
            </span>
            <ChevronRight size={17} />
          </button>
        )}
        <section className="club-hero">
          <div>
            <p className="club-kicker">
              <span /> 好友桌游俱乐部
            </p>
            <h1>
              今晚，<em>凑一桌</em>
              <i>！</i>
            </h1>
            <p className="club-desc">一个房间，{visible.length} 款桌游。邀上好友，边玩边换。</p>
            <div className="club-cta">
              <button className="club-btn" disabled={actDisabled} onClick={() => void create()}>
                <Plus size={20} />
                创建聚会
              </button>
              <button className="club-btn subtle" onClick={() => setJoin(true)}>
                <DoorOpen size={19} />
                加入房间
              </button>
            </div>
          </div>
        </section>
        <div className="club-context">
          <Link to="/profile#membership">
            {isSupporter(user)
              ? '桌友会员 · 全桌畅玩'
              : friendQuota?.allowance
                ? allowanceText(friendQuota.allowance)
                : limit
                  ? '今日好友局剩余 ' + left + '/' + limit + ' 局 · 单人陪练不限'
                  : '好友局不限次数'}
            <ChevronRight size={15} />
          </Link>
          {user?.isGuest && <button onClick={() => setAuthOpen(true)}>登录 / 绑定账号</button>}
        </div>
        {history.length > 0 && !filtered && (
          <section className="recent-row">
            <h2>
              <History size={17} />
              最近玩过
            </h2>
            <div>
              {history.map((g) => (
                <Tile key={g.id} small game={g} open={() => setPicked(g)} />
              ))}
            </div>
          </section>
        )}
        <section className="club-discover" aria-label="场景推荐">
          <div className="club-title">
            <h2>
              <Sparkles />
              {filtered ? '适合这一桌' : '今晚玩什么？'}
              {prefs.difficulty && <small>{prefs.difficulty} 星</small>}
            </h2>
            {filtered && (
              <button onClick={clear}>
                重置筛选
                <X size={15} />
              </button>
            )}
            {!filtered && picks.length > 4 && (
              <button onClick={() => setRotation((rotation + 4) % picks.length)}>
                换一批
                <ArrowRight size={16} />
              </button>
            )}
          </div>
          <div className="club-filters">
            <label>
              <Users />
              <select
                aria-label="参与人数"
                value={prefs.count ?? ''}
                onChange={(e) => update({ ...prefs, count: Number(e.target.value) || undefined })}
              >
                <option value="">几个人</option>
                {counts.map((n) => (
                  <option key={n} value={n}>
                    {n} 人
                  </option>
                ))}
              </select>
              <ChevronDown />
            </label>
            <label>
              <Clock3 />
              <select
                aria-label="可用时间"
                value={prefs.minutes ?? ''}
                onChange={(e) => update({ ...prefs, minutes: Number(e.target.value) || undefined })}
              >
                <option value="">多长时间</option>
                {[10, 15, 20, 30, 45, 60, 90].map((n) => (
                  <option key={n} value={n}>
                    {n} 分钟
                  </option>
                ))}
              </select>
              <ChevronDown />
            </label>
            <label>
              <SlidersHorizontal />
              <select
                aria-label="聚会场景"
                value={prefs.mood ?? ''}
                onChange={(e) => update({ ...prefs, mood: (e.target.value || undefined) as Mood | undefined })}
              >
                <option value="">想玩哪种</option>
                {Object.entries(MOODS).map(([id, t]) => (
                  <option key={id} value={id}>
                    {t}
                  </option>
                ))}
              </select>
              <ChevronDown />
            </label>
            <button
              className="club-easy"
              aria-pressed={!!prefs.beginner}
              onClick={() => update({ ...prefs, difficulty: undefined, beginner: !prefs.beginner })}
            >
              <span>{prefs.beginner && <Check size={13} />}</span>新手友好
            </button>
            <button className="club-btn shuffle" disabled={!games.length} onClick={recommend}>
              <Dices size={19} />
              帮我选一款
            </button>
          </div>
          {prefs.minutes && (
            <p className="text-xs mb-3 text-[#716554]">按预计最短时长筛选，优先推荐时间更充裕的游戏。</p>
          )}
          {!filtered && (
            <div className="club-grid">
              {featuredRow.map((g) => (
                <Tile key={g.id} game={g} open={() => setPicked(g)} />
              ))}
            </div>
          )}
        </section>
        <section id="library" className={filtered ? 'club-results' : undefined}>
          <div className="club-title">
            <h2 aria-live="polite">
              <Gamepad2 />
              {filtered ? '匹配游戏' : '全部游戏'} <small>{games.length}</small>
            </h2>
            <label className="club-search">
              <Search size={17} />
              <input
                type="search"
                aria-label="搜索桌游"
                placeholder="搜索游戏"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          </div>
          <div className="club-tabs">
            {[{ id: 'all' as const, name: '全部' }, ...GAME_CATEGORIES].map((c) => (
              <button key={c.id} aria-pressed={category === c.id} onClick={() => setCategory(c.id)}>
                {c.name}
              </button>
            ))}
            <label className="club-difficulty">
              <select
                aria-label="游戏难度"
                value={prefs.beginner ? 'beginner' : (prefs.difficulty ?? '')}
                onChange={(e) => {
                  const value = e.target.value;
                  update({
                    ...prefs,
                    beginner: value === 'beginner',
                    difficulty: (Number(value) || undefined) as DiscoveryFilter['difficulty'],
                  });
                }}
              >
                <option value="">全部难度</option>
                <option value="beginner">新手友好</option>
                {[1, 2, 3, 4, 5].map((star) => (
                  <option value={star} key={star}>
                    难度 {star} 星
                  </option>
                ))}
              </select>
              <ChevronDown size={15} />
            </label>
          </div>
          <div className="club-grid">
            {games.map((g) => (
              <Tile key={g.id} game={g} open={() => setPicked(g)} />
            ))}
          </div>
          {!games.length && (
            <div className="club-blank">
              没有找到合适的桌游。<button onClick={clear}>查看全部</button>
            </div>
          )}
        </section>
        <footer className="club-footer">
          <Brand />
          <Link to="/privacy">隐私说明</Link>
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
        </footer>
      </div>
      {!!pool.length && (
        <GamePicker
          pool={pool}
          close={() => draw([])}
          busy={actDisabled}
          launch={(g, practice) => void create(g.id, practice)}
        />
      )}
      {picked && !disabledGames.includes(picked.id) && (
        <GameIntro
          game={picked}
          close={() => {
            setPicked(null);
            if (linkedGame) setCategory(category);
          }}
          busy={actDisabled}
          launch={(practice) => void create(picked.id, practice)}
        />
      )}
      {join && (
        <Sheet title="加入好友房间" onClose={() => setJoin(false)}>
          <form
            className="club-join"
            onSubmit={(e) => {
              e.preventDefault();
              if (isValidRoomCode(code)) {
                sound.unlock();
                navigate('/room/' + code);
              }
            }}
          >
            <label>
              输入好友发来的 6 位房间码
              <input
                aria-label="房间码"
                value={code}
                placeholder="房间码"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                onChange={(e) =>
                  setCode(normalizeRoomCode(e.target.value.match(/\/room\/([a-z0-9]{6})/i)?.[1] ?? e.target.value))
                }
              />
            </label>
            <button className="club-btn" disabled={loading || !isValidRoomCode(code)}>
              进房 <ArrowRight size={17} />
            </button>
          </form>
        </Sheet>
      )}
      {shop && (
        <Suspense fallback={null}>
          <ShopSheet onClose={() => setShop(false)} />
        </Suspense>
      )}
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </main>
  );
}
