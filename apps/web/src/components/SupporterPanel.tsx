import React, { useState } from 'react';
import { Bot, Check, Crown, Gift, Lock, Palette, Users } from 'lucide-react';
import { isSupporter, TABLE_THEMES, type TableThemeId } from '@partygame/shared';
import { useAuth } from '../context/AuthContext';

const MEMBER_PLANS = [
  { label: '月卡', price: '¥6' },
  { label: '季卡', price: '¥15' },
  { label: '年卡', price: '¥48' },
  { label: '创始永久', price: '¥98' },
] as const;

/** Member perks (quota info, hard bot access, tabletop themes) unlocked via admin-issued redeem codes. */
export function SupporterPanel() {
  const { user, updateProfile, redeemCode, friendQuota, freeDailyFriendMatches } = useAuth();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [savingTheme, setSavingTheme] = useState<TableThemeId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  if (!user) return null;

  const active = isSupporter(user);
  const currentTheme: TableThemeId = active && user.tableTheme ? user.tableTheme : 'classic';
  const limit = friendQuota?.limit ?? freeDailyFriendMatches;
  const used = friendQuota?.used ?? 0;
  const remaining = Math.max(0, limit - used);

  const statusText = !active
    ? limit > 0
      ? `免费玩家 · 今日好友开局剩余 ${remaining}/${limit} 局（单人 AI 试玩不限）`
      : '普通玩家（全部游戏玩法均可免费公平游玩）'
    : user.supporterUntil === -1
      ? '创始桌友会员 · 全桌无限开局 & 永久权益已激活'
      : `桌友会员 · 有效期至 ${new Date(user.supporterUntil!).toLocaleDateString('zh-CN')}`;

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setOkMsg(null);
    try {
      await redeemCode(code);
      setCode('');
      setOkMsg('激活成功！已为你解锁全桌无限好友开局、高手 AI 与原创桌布皮肤');
    } catch (err) {
      setError(err instanceof Error ? err.message : '兑换失败，请重试');
    } finally {
      setBusy(false);
    }
  };

  const handleSelectTheme = async (themeId: TableThemeId, locked: boolean) => {
    if (locked || themeId === currentTheme || savingTheme) return;
    setError(null);
    setOkMsg(null);
    setSavingTheme(themeId);
    try {
      await updateProfile({ tableTheme: themeId });
      setOkMsg('桌面主题已切换，你开房时将全桌共享该桌布');
    } catch (err) {
      setError(err instanceof Error ? err.message : '切换失败，请重试');
    } finally {
      setSavingTheme(null);
    }
  };

  return (
    <section className="rounded-3xl bg-[#FFFDF9] border border-[#E7DFD1] p-4 shadow-xs mb-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-[#2C241D] flex items-center gap-1.5">
            <Crown className={`w-4 h-4 ${active ? 'text-amber-600' : 'text-[#8C7E6F]'}`} />
            <span>桌友会员 · 服务器维护权益</span>
          </h2>
          <p className="text-[11px] text-[#786B5D] mt-0.5">{statusText}</p>
        </div>
        {active && (
          <span className="shrink-0 rounded-full bg-amber-100 border border-amber-300 text-amber-900 px-2.5 py-0.5 text-[11px] font-bold">
            已激活
          </span>
        )}
      </div>

      {/* Membership Perks Summary */}
      <div className="rounded-2xl bg-[#FAF6EE] border border-[#E7DFD1] p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-bold text-[#2C241D]">
          <span>一人付费，全桌好友免激活蹭玩（全部游戏平等开放）</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5 text-[10.5px] text-[#574C41]">
          <div className="flex items-center gap-1 rounded-xl bg-white/80 px-2 py-1.5 border border-[#EFE7D8]">
            <Users className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
            <span>无限好友开局</span>
          </div>
          <div className="flex items-center gap-1 rounded-xl bg-white/80 px-2 py-1.5 border border-[#EFE7D8]">
            <Bot className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
            <span>高手 AI 房主</span>
          </div>
          <div className="flex items-center gap-1 rounded-xl bg-white/80 px-2 py-1.5 border border-[#EFE7D8]">
            <Palette className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
            <span>桌布全桌共享</span>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-1.5 pt-0.5">
          {MEMBER_PLANS.map((plan) => (
            <div key={plan.label} className="rounded-xl bg-white border border-[#EFE7D8] py-1 text-center">
              <span className="block text-[10px] text-[#786B5D]">{plan.label}</span>
              <span className="block text-xs font-extrabold text-[#B45309]">{plan.price}</span>
            </div>
          ))}
        </div>
      </div>

      <div>
        <p className="text-xs font-medium text-[#786B5D] mb-2">选择聚会桌面外观（开房时全桌好友共享，不影响对战公平）</p>
        <div className="grid grid-cols-2 gap-2">
          {TABLE_THEMES.map((t) => {
            const locked = t.supporterOnly && !active;
            const selected = currentTheme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                disabled={locked || savingTheme !== null}
                onClick={() => void handleSelectTheme(t.id, locked)}
                className={`flex items-center gap-2.5 rounded-2xl border p-2.5 text-left transition ${
                  selected
                    ? 'border-[#D97706] bg-amber-50'
                    : locked
                      ? 'border-[#E7DFD1] bg-[#FAF6EE]/40 opacity-65'
                      : 'border-[#E7DFD1] bg-white hover:bg-[#FAF6EE]'
                }`}
              >
                <span
                  className="w-7 h-7 rounded-xl shrink-0 border border-black/10 shadow-inner"
                  style={{ backgroundColor: t.swatch }}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-bold text-[#2C241D]">{t.name}</span>
                    {selected && <Check className="w-3.5 h-3.5 text-amber-700 shrink-0" />}
                    {locked && <Lock className="w-3 h-3 text-[#8C7E6F] shrink-0" />}
                  </div>
                  <p className="text-[10px] text-[#786B5D] leading-snug mt-0.5">{t.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <form onSubmit={handleRedeem} className="pt-1 border-t border-[#EFE7D8] space-y-2">
        <label className="block text-xs font-medium text-[#786B5D]">
          <span className="inline-flex items-center gap-1">
            <Gift className="w-3.5 h-3.5 text-[#D97706]" />
            <span>兑换服务器维护会员码（用于分担主机与带宽成本）</span>
          </span>
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12))}
            placeholder="输入 6–12 位兑换码"
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            className="min-w-0 flex-1 rounded-xl border border-[#E7DFD1] bg-white px-3 py-2 text-xs font-mono font-semibold tracking-wider outline-none focus:border-[#D97706]"
          />
          <button
            type="submit"
            disabled={busy || code.length < 6}
            className="shrink-0 rounded-xl bg-[#D97706] hover:bg-[#B45309] disabled:opacity-55 text-white px-3.5 py-2 text-xs font-semibold transition"
          >
            {busy ? '兑换中…' : '激活'}
          </button>
        </div>
        {error && (
          <p role="alert" className="text-xs font-medium text-red-600 bg-red-50 rounded-xl px-3 py-2">
            {error}
          </p>
        )}
        {okMsg && (
          <p role="status" className="text-xs font-medium text-emerald-700 bg-emerald-50 rounded-xl px-3 py-2">
            {okMsg}
          </p>
        )}
      </form>
    </section>
  );
}
