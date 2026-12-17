import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, Lock } from 'lucide-react';
import {
  AVATARS,
  GROWTH_FRAMES, isSupporter,
  GROWTH_TITLES,
  LEVEL_TIERS,
  getAvatarById,
  levelTier,
  tierRange,
  type LevelTier,
  levelForXp,
  xpForLevel,
} from '@partygame/shared';
import { useAuth } from '../context/AuthContext';
import { AvatarBadge } from '../components/AvatarBadge';
import { LevelBadge, LevelBar, TitleTag } from '../components/GrowthBits';
import { DetailSheet } from '../components/GrowthArt';

/**
 * Avatar detail page: preview on top, then titles, frames and avatars. Titles and frames unlock by
 * level; every avatar is free. One save button at the bottom stores all three.
 */
export function LookPage() {
  const { user, updateProfile } = useAuth();
  const navigate = useNavigate();
  const xp = user?.xp ?? 0;
  const level = levelForXp(xp);

  const [avatarId, setAvatarId] = useState(user ? getAvatarById(user.avatarId).id : AVATARS[0].id);
  const [titleId, setTitleId] = useState<string | null>(user?.titleId ?? null);
  const [frameId, setFrameId] = useState<string | null>(user?.frameId ?? null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setAvatarId(getAvatarById(user.avatarId).id);
    setTitleId(user.titleId ?? null);
    setFrameId(user.frameId ?? null);
    // Only when the account itself changes, not on every refresh of the same user.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const dirty =
    !!user && (avatarId !== user.avatarId || titleId !== (user.titleId ?? null) || frameId !== (user.frameId ?? null));

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await updateProfile({ avatarId, titleId, frameId });
      navigate('/profile');
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败，请重试');
    } finally {
      setSaving(false);
    }
  };

  const avatar = getAvatarById(avatarId);
  const locked = (need: number) => level < need;
  const gap = (need: number) => Math.max(0, xpForLevel(need) - xp);

  return (
    <div className="app-shell max-w-lg mx-auto px-4 pt-4 pb-28">
      <header className="flex items-center justify-between mb-4">
        <button
          type="button"
          onClick={() => navigate('/profile')}
          className="flex items-center gap-1.5 rounded-xl bg-[#FFFDF9] border border-[#E7DFD1] px-3 py-2 text-xs font-semibold text-[#2C241D]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>返回</span>
        </button>
        <h1 className="on-table rounded-full px-3 py-1 text-sm font-bold text-[#2C241D]">头像与外观</h1>
        <div className="w-16" />
      </header>

      {/* Preview */}
      <section className="sticky top-2 z-10 rounded-3xl bg-[#FFFDF9] border border-[#E7DFD1] p-4 shadow-sm mb-4 flex items-center gap-4">
        <div className="p-1.5">
          <AvatarBadge avatarId={avatarId} frameId={frameId} size="xl" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-base font-extrabold text-[#2C241D] [overflow-wrap:anywhere]">{user?.nickname}</p>
          <div className="mt-0.5 flex items-center gap-1.5 flex-wrap text-[11px] text-[#786B5D]">
            <span>头像「{avatar.label}」</span>
            <TitleTag titleId={titleId} />
          </div>
          <div className="mt-2">
            <LevelBar xp={xp} />
          </div>
        </div>
      </section>

      <TierSection level={level} gap={gap} />

      {/* Titles */}
      <section className="rounded-3xl bg-[#FFFDF9] border border-[#E7DFD1] p-4 shadow-xs mb-4">
        <h2 className="text-sm font-bold text-[#2C241D] mb-1">称号</h2>
        <p className="text-[11px] text-[#786B5D] mb-3">升级解锁，显示在你的名字旁边。</p>
        <div className="flex flex-wrap gap-2">
          <Pick on={titleId === null} onClick={() => setTitleId(null)}>
            不使用
          </Pick>
          {GROWTH_TITLES.map((t) => (
            <Pick
              key={t.id}
              on={titleId === t.id}
              lockedAt={locked(t.level) ? t.level : undefined}
              onClick={() => setTitleId(t.id)}
            >
              {t.name}
            </Pick>
          ))}
        </div>
        <NextUnlock items={GROWTH_TITLES} level={level} gap={gap} />
      </section>

      {/* Frames */}
      <section className="rounded-3xl bg-[#FFFDF9] border border-[#E7DFD1] p-4 shadow-xs mb-4">
        <h2 className="text-sm font-bold text-[#2C241D] mb-1">头像框</h2>
        <p className="text-[11px] text-[#786B5D] mb-3">升级解锁，牌桌座位、排行榜和结算里都看得到。</p>
        <div className="grid grid-cols-4 gap-2">
          <FrameCell on={frameId === null} name="不使用" onClick={() => setFrameId(null)} avatarId={avatarId} frameId={null} />
          {GROWTH_FRAMES.filter(f=>!f.member||isSupporter(user)).map((f) => (
            <FrameCell
              key={f.id}
              on={frameId === f.id}
              name={f.member?'会员 · '+f.name:f.name}
              lockedAt={locked(f.level) ? f.level : undefined}
              onClick={() => setFrameId(f.id)}
              avatarId={avatarId}
              frameId={f.id}
            />
          ))}
        </div>
        <NextUnlock items={GROWTH_FRAMES} level={level} gap={gap} />
      </section>

      {/* Avatars */}
      <section className="rounded-3xl bg-[#FFFDF9] border border-[#E7DFD1] p-4 shadow-xs">
        <h2 className="text-sm font-bold text-[#2C241D] mb-3">头像</h2>
        <div className="grid grid-cols-4 gap-2">
          {AVATARS.map((av) => {
            const selected = av.id === avatarId;
            const current = av.id === user?.avatarId;
            return (
              <button
                key={av.id}
                type="button"
                onClick={() => setAvatarId(av.id)}
                className={`relative flex flex-col items-center gap-1 rounded-2xl py-2 border transition ${
                  selected ? 'border-[#D97706] bg-amber-50' : 'border-[#E7DFD1] bg-[#FAF6EE]/50'
                }`}
              >
                <img src={av.img} alt="" draggable={false} className="h-11 w-11 rounded-full object-cover" style={{ backgroundColor: av.bg }} />
                <span className="text-[11px] font-medium text-[#574C41]">{av.label}</span>
                {current && (
                  <span className="absolute top-1 right-1 rounded-full bg-[#2C241D] text-white px-1 text-[9px] font-bold leading-[14px]">使用中</span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Save bar */}
      <div className="fixed inset-x-0 bottom-0 z-20 safe-bottom bg-gradient-to-t from-[#F7F3EC] via-[#F7F3EC]/95 to-transparent pt-6">
        <div className="max-w-lg mx-auto px-4 pb-3">
          {error && (
            <p role="alert" className="mb-2 text-xs font-medium text-red-600 bg-red-50 rounded-xl px-3 py-2">
              {error}
            </p>
          )}
          <button
            type="button"
            disabled={!dirty || saving}
            onClick={save}
            className="w-full flex items-center justify-center gap-1.5 rounded-2xl bg-[#2C241D] text-white py-3 text-sm font-semibold active:scale-95 transition disabled:opacity-40"
          >
            <Check className="w-4 h-4" />
            <span>{saving ? '保存中...' : dirty ? '保存外观' : '未修改'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function Pick({
  on,
  lockedAt,
  onClick,
  children,
}: {
  on: boolean;
  lockedAt?: number;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={lockedAt !== undefined}
      onClick={onClick}
      className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
        on
          ? 'border-[#D97706] bg-amber-50 text-[#8A5A16]'
          : lockedAt !== undefined
            ? 'border-dashed border-[#DCD2C2] bg-[#F7F3EC] text-[#A89A88]'
            : 'border-[#E7DFD1] bg-white text-[#3B2F25]'
      }`}
    >
      {lockedAt !== undefined && <Lock className="w-3 h-3" />}
      <span>{children}</span>
      {lockedAt !== undefined && <span className="text-[10px] font-bold">Lv.{lockedAt}</span>}
    </button>
  );
}

function FrameCell({
  on,
  name,
  lockedAt,
  onClick,
  avatarId,
  frameId,
}: {
  on: boolean;
  name: string;
  lockedAt?: number;
  onClick: () => void;
  avatarId: string;
  frameId: string | null;
}) {
  const isLocked = lockedAt !== undefined;
  return (
    <button
      type="button"
      disabled={isLocked}
      onClick={onClick}
      className={`flex flex-col items-center gap-1.5 rounded-2xl pt-2.5 pb-1.5 border transition ${
        on ? 'border-[#D97706] bg-amber-50' : isLocked ? 'border-dashed border-[#DCD2C2] bg-[#F7F3EC]' : 'border-[#E7DFD1] bg-white'
      }`}
    >
      <AvatarBadge avatarId={avatarId} frameId={frameId} size="md" className={isLocked ? 'opacity-60' : ''} />
      <span className={`text-[11px] font-semibold leading-tight ${isLocked ? 'text-[#A89A88]' : 'text-[#574C41]'}`}>
        {name}
        {isLocked && <span className="block text-[10px] font-bold">Lv.{lockedAt}</span>}
      </span>
    </button>
  );
}

/** "下一个：Lv.5「常客」，还差 120 经验". */
function NextUnlock({
  items,
  level,
  gap,
}: {
  items: ReadonlyArray<{ name: string; level: number }>;
  level: number;
  gap: (need: number) => number;
}) {
  const next = items.find((i) => i.level > level);
  if (!next) return <p className="mt-3 text-[11px] text-[#786B5D]">已全部解锁。</p>;
  return (
    <p className="mt-3 text-[11px] text-[#786B5D]">
      下一个：Lv.{next.level}「{next.name}」，还差 <b className="text-[#B45309] tabular-nums">{gap(next.level)}</b> 经验
    </p>
  );
}

/** Every level stage with its level mark; tap one for its range and how far away it is. */
function TierSection({ level, gap }: { level: number; gap: (need: number) => number }) {
  const current = levelTier(level);
  const [open, setOpen] = useState<LevelTier | null>(null);
  return (
    <section className="rounded-3xl bg-[#FFFDF9] border border-[#E7DFD1] p-4 shadow-xs mb-4">
      <h2 className="text-sm font-bold text-[#2C241D] mb-1">等级阶段</h2>
      <p className="text-[11px] text-[#786B5D] mb-3">等级不封顶，每到一个阶段，等级标志就换一种样式。</p>
      <div className="grid grid-cols-4 gap-2">
        {LEVEL_TIERS.map((t) => {
          const reached = level >= t.from;
          const here = t.id === current.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setOpen(t)}
              className={`flex flex-col items-center gap-1 rounded-2xl border pt-2.5 pb-1.5 transition active:scale-95 ${
                here ? 'border-[#D97706] bg-amber-50' : reached ? 'border-[#E7DFD1] bg-white' : 'border-dashed border-[#DCD2C2] bg-[#F7F3EC]'
              }`}
            >
              <span className="flex h-7 items-center">
                <LevelBadge level={t.from} size="md" dim={!reached} />
              </span>
              <span className={`text-[11px] font-bold leading-tight ${reached ? 'text-[#2C241D]' : 'text-[#A89A88]'}`}>{t.name}</span>
            </button>
          );
        })}
      </div>
      {open && (
        <DetailSheet onClose={() => setOpen(null)}>
          <div className="flex justify-center pt-1">
            <LevelBadge level={open.from} size="xl" dim={level < open.from} />
          </div>
          <p className="mt-3 text-base font-extrabold text-[#2C241D]">{open.name}</p>
          <p className="mt-0.5 text-xs font-semibold text-[#8A5A16]">{tierRange(open)}</p>
          <p className="mt-2 text-xs text-[#574C41]">
            {open.id === current.id
              ? '你现在在这个阶段。'
              : level >= open.from
                ? '已经走过这个阶段。'
                : `还差 ${gap(open.from)} 经验。`}
          </p>
        </DetailSheet>
      )}
    </section>
  );
}
