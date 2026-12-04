import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { BADGES, BADGE_RARITY_NAME, type BadgeDef, type GrowthSummary } from '@partygame/shared';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { BadgeArt, DetailSheet, RARITY_COLOR } from '../components/GrowthArt';

const RARITY_ORDER = { bronze: 0, silver: 1, gold: 2 } as const;

/** Badge wall: earned ones in colour, the rest grey with how to get them. Tap any badge for details. */
export function BadgesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [growth, setGrowth] = useState<GrowthSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    api
      .getStats()
      .then((r) => setGrowth(r.stats.growth))
      .catch((e) => setError(e instanceof Error ? e.message : '加载失败'));
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const state = (id: string) => growth?.badges.find((b) => b.id === id);
  const [earned, locked] = useMemo(() => {
    const sorted = [...BADGES].sort((a, b) => RARITY_ORDER[a.rarity] - RARITY_ORDER[b.rarity]);
    return [sorted.filter((b) => state(b.id)?.earned), sorted.filter((b) => !state(b.id)?.earned)];
  }, [growth]); // eslint-disable-line react-hooks/exhaustive-deps

  const openId = params.get('b');
  const open = BADGES.find((b) => b.id === openId) ?? null;
  const show = (b: BadgeDef | null) => setParams(b ? { b: b.id } : {}, { replace: true });

  return (
    <div className="app-shell max-w-lg mx-auto px-4 pt-4 pb-10">
      <header className="flex items-center justify-between mb-4">
        <button
          type="button"
          onClick={() => navigate('/profile')}
          className="flex items-center gap-1.5 rounded-xl bg-[#FFFDF9] border border-[#E7DFD1] px-3 py-2 text-xs font-semibold text-[#2C241D]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>返回</span>
        </button>
        <h1 className="on-table rounded-full px-3 py-1 text-sm font-bold text-[#2C241D]">徽章</h1>
        <div className="w-16" />
      </header>

      {error && <p className="text-xs text-red-600 bg-red-50 rounded-xl px-3 py-2 mb-3">{error}</p>}

      <section className="rounded-3xl bg-[#FFFDF9] border border-[#E7DFD1] p-4 shadow-xs mb-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-[#2C241D]">已获得</h2>
          <span className="text-[11px] font-semibold text-[#786B5D] tabular-nums">
            {earned.length}/{BADGES.length}
          </span>
        </div>
        {!growth ? (
          <p className="text-xs text-[#786B5D] text-center py-6">加载中…</p>
        ) : earned.length === 0 ? (
          <p className="text-xs text-[#786B5D] text-center py-6">还没有。打完第一局，就有「坐下了」。</p>
        ) : (
          <Wall list={earned} earned onOpen={show} />
        )}
      </section>

      {growth && locked.length > 0 && (
        <section className="rounded-3xl bg-[#FFFDF9] border border-[#E7DFD1] p-4 shadow-xs">
          <h2 className="text-sm font-bold text-[#2C241D] mb-1">还没获得</h2>
          <p className="text-[11px] text-[#786B5D] mb-3">点开看怎么拿。</p>
          <Wall list={locked} earned={false} onOpen={show} progress={(id) => state(id)?.progress ?? 0} />
        </section>
      )}

      {open && (
        <DetailSheet onClose={() => show(null)}>
          <div className="flex justify-center pt-1">
            <BadgeArt id={open.id} earned={!!state(open.id)?.earned} size={128} />
          </div>
          <p className="mt-3 text-base font-extrabold text-[#2C241D]">{open.name}</p>
          <span
            className="mt-1 inline-block rounded-full px-2 py-px text-[10px] font-bold text-white"
            style={{ background: RARITY_COLOR[open.rarity] }}
          >
            {BADGE_RARITY_NAME[open.rarity]}徽章
          </span>
          <p className="mt-2 text-xs leading-relaxed text-[#574C41]">{open.hint}</p>
          {state(open.id)?.earned ? (
            <p className="mt-2 text-xs font-bold text-emerald-700">已获得</p>
          ) : open.target > 1 ? (
            <Progress value={state(open.id)?.progress ?? 0} target={open.target} />
          ) : (
            <p className="mt-2 text-xs text-[#8C7E6F]">还没获得</p>
          )}
        </DetailSheet>
      )}
    </div>
  );
}

function Wall({
  list,
  earned,
  onOpen,
  progress,
}: {
  list: BadgeDef[];
  earned: boolean;
  onOpen: (b: BadgeDef) => void;
  progress?: (id: string) => number;
}) {
  return (
    <div className="grid grid-cols-4 gap-x-2 gap-y-3">
      {list.map((b) => (
        <button key={b.id} type="button" onClick={() => onOpen(b)} className="flex flex-col items-center gap-1 active:scale-95 transition">
          <BadgeArt id={b.id} earned={earned} size={60} />
          <span className={`text-[11px] font-bold leading-tight ${earned ? 'text-[#2C241D]' : 'text-[#8C7E6F]'}`}>{b.name}</span>
          {!earned && progress && b.target > 1 && (
            <span className="text-[10px] font-semibold text-[#A89A88] tabular-nums leading-none">
              {Math.min(progress(b.id), b.target)}/{b.target}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

function Progress({ value, target }: { value: number; target: number }) {
  const v = Math.min(value, target);
  return (
    <div className="mt-3">
      <div className="h-1.5 rounded-full bg-[#EFE7D8] overflow-hidden">
        <div className="h-full rounded-full bg-gradient-to-r from-[#F59E0B] to-[#D97706]" style={{ width: `${(v / target) * 100}%` }} />
      </div>
      <p className="mt-1 text-[11px] font-semibold text-[#786B5D] tabular-nums">
        {v} / {target}
      </p>
    </div>
  );
}
