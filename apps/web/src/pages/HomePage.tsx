import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Dices,
  DoorOpen,
  History,
  Medal,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
} from 'lucide-react';
import {
  GAME_CATALOG,
  GAME_CATEGORIES,
  GAME_CATEGORY,
  MOODS,
  PARTY_CAPACITY,
  SIMILAR_GAME,
  allowanceText,
  isSupporter,
  foundBySimilar,
  isValidRoomCode,
  matchesGame,
  normalizeRoomCode,
  recommendations,
  type GameCategoryId,
  type GameCatalogEntry,
  type GameType,
  type OpenTable,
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
import { GamePicker } from '../components/GamePicker';
import { GameIntro } from '../components/club/GameIntro';
import { GameBox } from '../components/club/GameBox';
import { Brand, Sheet } from '../components/club/Sheet';
import '../styles/shelf.css';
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

/** One row of standing boxes that scrolls sideways; the arrows show on screens with a mouse. */
function Shelf({
  title,
  count,
  games,
  open,
  more,
}: {
  title: string;
  count?: number;
  games: GameCatalogEntry[];
  open: (g: GameCatalogEntry) => void;
  more?: () => void;
}) {
  const row = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const measure = () => {
    const el = row.current;
    if (el) setEdge({ start: el.scrollLeft < 4, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 4 });
  };
  useEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [games.length]);
  const page = (dir: number) => row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.8, behavior: 'smooth' });
  return (
    <section className="shelf" aria-label={title}>
      <div className="shelf-head">
        <h2>
          {title}
          {count !== undefined && <small>{count} 款</small>}
        </h2>
        {more && (
          <button type="button" onClick={more}>
            全部 <ChevronRight size={15} />
          </button>
        )}
        <button type="button" className="shelf-arrow" aria-label="往前翻" disabled={edge.start} onClick={() => page(-1)}>
          <ChevronLeft size={17} />
        </button>
        <button type="button" className="shelf-arrow" aria-label="往后翻" disabled={edge.end} onClick={() => page(1)}>
          <ChevronRight size={17} />
        </button>
      </div>
      <div className="shelf-row" ref={row} onScroll={measure}>
        {games.map((g) => (
          <GameBox key={g.id} game={g} open={() => open(g)} />
        ))}
      </div>
    </section>
  );
}

const TIMES = [10, 15, 20, 30, 45, 60, 90];

export function HomePage() {
  const { user, loading, ensureAuth, disabledGames, friendQuota, freeDailyFriendMatches } = useAuth();
  const navigate = useNavigate();
  const [join, setJoin] = useState(false);
  const [shop, setShop] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [code, setCode] = useState('');
  const [rejoin, setRejoin] = useState<RoomState | null>(null);
  const [tables, setTables] = useState<OpenTable[]>([]);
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
  const [filterOpen, setFilterOpen] = useState(false);
  const [recent] = useState(recentGames);
  const limit = friendQuota?.limit ?? freeDailyFriendMatches;
  const left = Math.max(0, limit - (friendQuota?.used ?? 0));
  const filterCount = [prefs.count, prefs.minutes, prefs.mood, prefs.beginner || prefs.difficulty].filter(Boolean).length;
  const searching = !!query.trim();
  const visible = GAME_CATALOG.filter((g) => !disabledGames.includes(g.id) && g.status === 'available');
  const byId = (id: GameType) => visible.find((g) => g.id === id);
  const history = recent.map(byId).filter((g): g is GameCatalogEntry => !!g);
  const candidates = recommendations(prefs, visible);
  const games = candidates.filter(
    (g) =>
      (category === 'all' || GAME_CATEGORY[g.id] === category) && matchesGame(g, query),
  );
  const featured = highlights.map(byId).filter((g): g is GameCatalogEntry => !!g);
  const update = (v: DiscoveryFilter) => setPrefs(v);
  const shelfOf = (id: GameCategoryId) => visible.filter((g) => GAME_CATEGORY[g.id] === id);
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
    api.getMyTables().then((r) => setTables(r.tables), () => {});
  }, [user?.id]);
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
        {tables.map((t) => (
          <button key={t.code} className="club-return" onClick={() => navigate('/room/' + t.code)}>
            <History size={18} />
            <span>
              接着打 {byId(t.gameType)?.name ?? '这一局'} · {t.code}
              {t.others.length > 0 && ' · 和 ' + t.others.join('、')}
              {t.keptUntil && (
                <small>会员留房，{new Date(t.keptUntil).toLocaleDateString('zh-CN')} 前都能回来接着打</small>
              )}
            </span>
            <ChevronRight size={17} />
          </button>
        ))}
        {rejoin && !tables.some((t) => t.code === rejoin.code) && (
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
        <div id="library" className="lib-bar">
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
          <button
            type="button"
            className="lib-filter"
            data-on={filterCount ? '' : undefined}
            onClick={() => setFilterOpen(true)}
            aria-label={filterCount ? `筛选，已选 ${filterCount} 项` : '筛选'}
          >
            <SlidersHorizontal size={17} />
            <span>筛选</span>
            {!!filterCount && <b>{filterCount}</b>}
          </button>
          <button className="club-btn pick" disabled={!games.length} onClick={recommend}>
            <Dices size={18} />
            <span>帮我选一款</span>
          </button>
        </div>
        {filterCount || searching ? (
          <section className="lib-results" aria-live="polite">
            <div className="shelf-head">
              <h2>
                {searching ? `搜索「${query.trim()}」` : '适合这一桌'}
                <small>{games.length} 款</small>
              </h2>
              <button type="button" onClick={clear}>
                清除
              </button>
            </div>
            {games.length ? (
              <div className="box-grid">
                {games.map((g) => (
                  <GameBox
                    key={g.id}
                    game={g}
                    open={() => setPicked(g)}
                    note={foundBySimilar(g, query) ? `题材近似《${SIMILAR_GAME[g.id]}》` : undefined}
                  />
                ))}
              </div>
            ) : (
              <p className="lib-empty">
                没有找到合适的桌游。
                <button onClick={clear}>看全部</button>
              </p>
            )}
          </section>
        ) : category !== 'all' ? (
          <section className="lib-results">
            <div className="shelf-head">
              <h2>
                {GAME_CATEGORIES.find((c) => c.id === category)?.name}
                <small>{games.length} 款</small>
              </h2>
              <button type="button" onClick={() => setCategory('all')}>
                <ArrowLeft size={15} /> 全部货架
              </button>
            </div>
            <div className="box-grid">
              {games.map((g) => (
                <GameBox key={g.id} game={g} open={() => setPicked(g)} />
              ))}
            </div>
          </section>
        ) : (
          <>
            {history.length > 0 && <Shelf title="最近玩过" games={history} open={setPicked} />}
            {featured.length > 0 && <Shelf title="今晚推荐" games={featured} open={setPicked} />}
            {GAME_CATEGORIES.map((c) => {
              const list = shelfOf(c.id);
              return list.length ? (
                <Shelf key={c.id} title={c.name} count={list.length} games={list} open={setPicked} more={() => setCategory(c.id)} />
              ) : null;
            })}
          </>
        )}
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
      {filterOpen && (
        <Sheet title="按这一桌来挑" onClose={() => setFilterOpen(false)}>
          <div className="lib-sheet">
            <fieldset>
              <legend>几个人</legend>
              <div className="lib-chips">
                {counts.map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={prefs.count === n}
                    onClick={() => update({ ...prefs, count: prefs.count === n ? undefined : n })}
                  >
                    {n} 人
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>有多长时间</legend>
              <div className="lib-chips">
                {TIMES.map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={prefs.minutes === n}
                    onClick={() => update({ ...prefs, minutes: prefs.minutes === n ? undefined : n })}
                  >
                    {n} 分钟
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>想玩哪种</legend>
              <div className="lib-chips">
                {(Object.entries(MOODS) as [Mood, string][]).map(([id, text]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={prefs.mood === id}
                    onClick={() => update({ ...prefs, mood: prefs.mood === id ? undefined : id })}
                  >
                    {text}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>难度</legend>
              <div className="lib-chips">
                <button
                  type="button"
                  aria-pressed={!!prefs.beginner}
                  onClick={() => update({ ...prefs, difficulty: undefined, beginner: !prefs.beginner || undefined })}
                >
                  新手友好
                </button>
                {([1, 2, 3, 4, 5] as const).map((star) => (
                  <button
                    key={star}
                    type="button"
                    aria-pressed={prefs.difficulty === star}
                    onClick={() =>
                      update({ ...prefs, beginner: undefined, difficulty: prefs.difficulty === star ? undefined : star })
                    }
                  >
                    {star} 星
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="lib-sheet-foot">
              <button type="button" className="club-btn subtle" disabled={!filterCount} onClick={() => update({})}>
                清除
              </button>
              <button type="button" className="club-btn" onClick={() => setFilterOpen(false)}>
                看 {games.length} 款
              </button>
            </div>
          </div>
        </Sheet>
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
