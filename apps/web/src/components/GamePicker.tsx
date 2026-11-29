import { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Dices, Plus, RefreshCw, Users, X } from 'lucide-react';
import { GAME_CATALOG, type GameCatalogEntry, type GameType } from '@partygame/shared';
import { sound } from '../lib/sound';
import { coverOf } from './GameCoverArt';

const COUNT_KEY = 'pg-picker-count';
const PLAYABLE = GAME_CATALOG.filter((g) => g.status === 'available');
const MIN = Math.min(...PLAYABLE.map((g) => g.minPlayers));
const MAX = Math.max(...PLAYABLE.map((g) => g.maxPlayers));

const calm = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const readCount = () => {
  try {
    const n = Number(window.localStorage.getItem(COUNT_KEY));
    return n >= MIN && n <= MAX ? n : null;
  } catch {
    return null;
  }
};

/** "Don't know what to play?": pick a head count, spin through the games that fit, land on one. */
export function GamePicker({
  busyGame,
  disabled,
  disabledGames = [],
  onClose,
  onCreate,
}: {
  busyGame: GameType | null;
  disabled: boolean;
  disabledGames?: GameType[];
  onClose: () => void;
  onCreate: (game: GameType) => void;
}) {
  const [count, setCount] = useState<number | null>(readCount);
  const [shown, setShown] = useState<GameCatalogEntry | null>(null);
  const [spinning, setSpinning] = useState(false);
  const timers = useRef<number[]>([]);
  const candidates = useMemo(
    () =>
      count === null
        ? []
        : PLAYABLE.filter((g) => !disabledGames.includes(g.id) && g.minPlayers <= count && count <= g.maxPlayers),
    [count, disabledGames],
  );

  // Warm the image cache so the spin never flashes an empty frame.
  useEffect(() => {
    PLAYABLE.forEach((g) => {
      const img = new Image();
      img.src = coverOf(g.id).src;
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      timers.current.forEach((t) => window.clearTimeout(t));
    };
  }, [onClose]);

  const spin = (pool: GameCatalogEntry[], avoid: GameCatalogEntry | null) => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    if (!pool.length) {
      setShown(null);
      return;
    }
    const options = pool.length > 1 && avoid ? pool.filter((g) => g.id !== avoid.id) : pool;
    const final = options[Math.floor(Math.random() * options.length)];
    if (calm() || pool.length === 1) {
      setShown(final);
      return;
    }
    sound.playDice();
    setSpinning(true);
    // Flick through covers, slowing down like a wheel, then stop on the pick.
    const frames = 12;
    let at = 0;
    let idx = Math.floor(Math.random() * pool.length);
    // Show a cover right away: an empty frame for even one tick would collapse the sheet.
    setShown(pool[idx]);
    for (let i = 0; i < frames; i += 1) {
      at += 55 + i * i * 2.2;
      idx = (idx + 1) % pool.length;
      const g = i === frames - 1 ? final : pool[idx];
      timers.current.push(
        window.setTimeout(() => {
          setShown(g);
          if (i === frames - 1) {
            setSpinning(false);
            sound.playStep();
          }
        }, at),
      );
    }
  };

  const chooseCount = (n: number) => {
    setCount(n);
    try {
      window.localStorage.setItem(COUNT_KEY, String(n));
    } catch {
      /* the choice just isn't remembered */
    }
    const pool = PLAYABLE.filter((g) => !disabledGames.includes(g.id) && g.minPlayers <= n && n <= g.maxPlayers);
    spin(pool, null);
  };

  // Reopening with a remembered head count rolls straight away.
  useEffect(() => {
    if (count !== null) spin(candidates, null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-[2px] md:items-center md:p-6"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg overflow-hidden rounded-t-3xl md:rounded-3xl bg-[#FFFDF9] shadow-2xl animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="按人数随机推荐桌游"
      >
        <div className="p-4 pb-5 safe-bottom">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-extrabold text-[#2C241D] flex items-center gap-1.5">
                <Dices className="w-5 h-5 text-[#D97706]" />
                不知道玩啥？
              </h3>
              <p className="mt-0.5 text-xs text-[#786B5D]">选好几个人，随机摇一款适合的桌游</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 shrink-0 rounded-full bg-[#F3EDE2] text-[#6E5F4E] flex items-center justify-center"
              aria-label="关闭"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="mt-4 mb-2 text-xs font-bold text-[#574C41]">几个人玩？</p>
          <div className="grid grid-cols-6 gap-1.5">
            {Array.from({ length: MAX - MIN + 1 }, (_, i) => MIN + i).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => chooseCount(n)}
                aria-pressed={count === n}
                className={`h-10 rounded-xl text-sm font-bold transition active:scale-95 ${
                  count === n
                    ? 'bg-[#D97706] text-white shadow-sm'
                    : 'bg-[#F7F3EC] text-[#574C41] border border-[#E7DFD1]'
                }`}
              >
                {n}
                <span className="text-[10px] font-semibold ml-0.5">人</span>
              </button>
            ))}
          </div>

          {count === null ? (
            <>
              <div className="mt-4 rounded-2xl border border-dashed border-[#E0D4BF] bg-[#FAF6EE] aspect-[3/2] flex items-center justify-center text-xs text-[#8C7E6F]">
                先选人数，马上帮你摇一款
              </div>
              {/* Same footprint as a result (description + buttons), so the first pick doesn't resize the sheet. */}
              <div aria-hidden="true" className="mt-2.5 h-[3.75rem]" />
              <div aria-hidden="true" className="mt-3 h-12" />
            </>
          ) : candidates.length === 0 ? (
            <>
              <div className="mt-4 rounded-2xl bg-[#FAF6EE] aspect-[3/2] flex items-center justify-center text-xs text-[#8C7E6F]">
                暂时没有适合 {count} 人的桌游，换个人数试试
              </div>
              {/* Same footprint as a result (description + buttons), so the first pick doesn't resize the sheet. */}
              <div aria-hidden="true" className="mt-2.5 h-[3.75rem]" />
              <div aria-hidden="true" className="mt-3 h-12" />
            </>
          ) : (
            shown && (
              <div className="mt-4">
                {/* Fixed 3:2 frame (every cover is 960×640): the whole cover sits on a blurred copy of itself, text floats on top. */}
                <div
                  className={`relative aspect-[3/2] overflow-hidden rounded-2xl bg-[#2C241D] shadow-md ${
                    spinning ? '' : 'animate-pick-land'
                  }`}
                >
                  <img
                    src={coverOf(shown.id).src}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className="absolute inset-0 h-full w-full object-cover scale-125 blur-xl brightness-75"
                  />
                  <img
                    src={coverOf(shown.id).src}
                    alt={coverOf(shown.id).alt}
                    draggable={false}
                    className="absolute inset-0 h-full w-full object-contain"
                  />
                  <div className="absolute inset-x-0 bottom-0 px-3.5 pb-3 pt-10 bg-gradient-to-t from-black/80 via-black/45 to-transparent text-white">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 ring-2 ring-white/70"
                        style={{ backgroundColor: shown.accentColor }}
                      />
                      <h4 className="text-xl font-extrabold leading-tight [text-shadow:0_1px_4px_rgba(0,0,0,0.6)]">
                        {shown.name}
                      </h4>
                      {shown.isNew && (
                        <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white">
                          新上线
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs font-semibold text-white/90">{shown.subtitle}</p>
                    <span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-white/20 px-2 py-0.5 backdrop-blur-sm">
                        <Users className="w-3 h-3" />
                        {shown.minPlayers}–{shown.maxPlayers} 人
                      </span>
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-white/20 px-2 py-0.5 backdrop-blur-sm">
                        <Clock className="w-3 h-3" />
                        {shown.estimatedMinutes.replace(' 分钟', ' 分')}
                      </span>
                    </span>
                  </div>
                  <span className="absolute top-2.5 right-2.5 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-sm">
                    {count} 人可玩 {candidates.length} 款
                  </span>
                </div>
                {/* Fixed three-line slot, so the sheet never changes height between picks. */}
                <p
                  className={`mt-2.5 h-[3.75rem] overflow-hidden text-[12.5px] leading-5 text-[#3B2F25] line-clamp-3 transition-opacity ${
                    spinning ? 'opacity-0' : 'opacity-100'
                  }`}
                >
                  {shown.description}
                </p>

                <div className="mt-3 grid grid-cols-[1fr_1.4fr] gap-2">
                  <button
                    type="button"
                    disabled={spinning || candidates.length < 2}
                    onClick={() => spin(candidates, shown)}
                    className="h-12 rounded-2xl border border-[#E7DFD1] bg-white text-sm font-bold text-[#574C41] flex items-center justify-center gap-1.5 disabled:opacity-50 active:scale-[0.98] transition"
                  >
                    <RefreshCw className="w-4 h-4" />
                    {candidates.length < 2 ? '只有这一款' : '换一个'}
                  </button>
                  <button
                    type="button"
                    disabled={spinning || disabled || busyGame !== null}
                    onClick={() => onCreate(shown.id)}
                    className="h-12 rounded-2xl bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-bold flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-60 active:scale-[0.98] transition fx-ripple"
                  >
                    <Plus className="w-4 h-4" />
                    {busyGame === shown.id ? '建房中…' : '就玩这个，开房'}
                  </button>
                </div>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
