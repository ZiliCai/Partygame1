import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, CheckCircle2, Crown, Gift, Palette, ShieldCheck, Users, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export interface MembershipSheetProps {
  open: boolean;
  reason: 'quota' | 'hard_bot' | 'info';
  message?: string;
  quotaUsed?: number;
  quotaLimit?: number;
  onClose: () => void;
  onActivated?: () => void;
}

const PERKS = [
  { icon: Users, text: '一人付费，全桌无限次开局好友房' },
  { icon: Bot, text: '房主专属高算力「高手 AI」陪练' },
  { icon: Palette, text: '原创桌布皮肤全桌好友自动共享' },
  { icon: ShieldCheck, text: '全部游戏平等开放 · 零广告 · 零数值加成' },
] as const;

const PLANS = [
  { label: '月卡', price: '¥6', sub: '服务器维护' },
  { label: '季卡', price: '¥15', sub: '省 17%' },
  { label: '年卡', price: '¥48', sub: '合 ¥4 / 月' },
  { label: '创始永久', price: '¥98', sub: '早鸟限量' },
] as const;

/** In-room upgrade & redeem modal triggered by daily friend quota or hard-bot host gates. */
export function MembershipSheet({
  open,
  reason,
  message,
  quotaUsed,
  quotaLimit,
  onClose,
  onActivated,
}: MembershipSheetProps) {
  const { redeemCode } = useAuth();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setOkMsg(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const title =
    reason === 'quota'
      ? '今日免费好友开局额度已用完'
      : reason === 'hard_bot'
        ? '「高手 AI」为桌友会员房主权益'
        : '升级桌友会员 · 全桌无限畅玩';

  const subtitle =
    message ??
    (reason === 'quota' && quotaLimit
      ? `今日免费 ${quotaUsed ?? quotaLimit} / ${quotaLimit} 局好友联机已完成。本桌任意一位好友或房主激活会员，即可全桌继续无限开局。`
      : '全部游戏一律平等免费开放，会员仅用于分摊联机房间资源、高算力 AI 与服务器带宽维护成本。');

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length < 6 || busy) return;
    setBusy(true);
    setError(null);
    setOkMsg(null);
    try {
      await redeemCode(code);
      setCode('');
      setOkMsg('激活成功！已为你解锁全桌无限好友开局与房主专属权益');
      onActivated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : '兑换失败，请重试');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/45 backdrop-blur-[2px] md:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="member-sheet-title"
        className="relative w-full max-w-md rounded-t-3xl md:rounded-3xl bg-[#FFFDF9] border border-[#E7DFD1] p-5 pb-6 safe-bottom shadow-2xl animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭"
          className="absolute top-3.5 right-3.5 grid size-9 place-items-center rounded-full bg-[#F3EDE2] text-[#574C41] hover:bg-[#E7DFD1]"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2 pr-9">
          <span className="grid size-9 shrink-0 place-items-center rounded-2xl bg-amber-100 text-[#B45309]">
            <Crown className="w-5 h-5" />
          </span>
          <div>
            <h2 id="member-sheet-title" className="text-base font-extrabold text-[#2C241D] leading-snug">
              {title}
            </h2>
            <p className="text-[11px] font-medium text-[#786B5D] mt-0.5">
              桌友会员 · 一人付费，全桌好友免激活蹭玩
            </p>
          </div>
        </div>

        <p className="mt-3 rounded-2xl bg-[#FAF6EE] border border-[#E7DFD1] px-3 py-2.5 text-xs leading-relaxed text-[#3B2F25]">
          {subtitle}
        </p>

        <ul className="mt-3 grid grid-cols-1 gap-1.5">
          {PERKS.map((p) => {
            const Icon = p.icon;
            return (
              <li key={p.text} className="flex items-center gap-2 text-xs text-[#2C241D]">
                <Icon className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                <span>{p.text}</span>
              </li>
            );
          })}
        </ul>

        <div className="mt-3.5 grid grid-cols-4 gap-1.5">
          {PLANS.map((plan, idx) => (
            <div
              key={plan.label}
              className={`rounded-2xl border px-2 py-2 text-center ${
                idx === 0 ? 'border-[#D97706] bg-amber-50' : 'border-[#E7DFD1] bg-white'
              }`}
            >
              <p className="text-[10px] font-semibold text-[#786B5D]">{plan.label}</p>
              <p className="text-sm font-extrabold text-[#2C241D] mt-0.5">{plan.price}</p>
              <p className="text-[10px] text-[#8C7E6F]">{plan.sub}</p>
            </div>
          ))}
        </div>

        <form onSubmit={handleRedeem} className="mt-4 pt-3 border-t border-[#EFE7D8] space-y-2">
          <label className="block text-xs font-semibold text-[#574C41]">
            <span className="inline-flex items-center gap-1">
              <Gift className="w-3.5 h-3.5 text-[#D97706]" />
              <span>已有兑换码？直接激活继续本局</span>
            </span>
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12))}
              placeholder="输入 6–12 位会员兑换码"
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              className="min-w-0 flex-1 rounded-xl border border-[#E7DFD1] bg-white px-3 py-2 text-xs font-mono font-semibold tracking-wider outline-none focus:border-[#D97706]"
            />
            <button
              type="submit"
              disabled={busy || code.length < 6}
              className="shrink-0 rounded-xl bg-[#D97706] hover:bg-[#B45309] disabled:opacity-55 text-white px-4 py-2 text-xs font-bold transition"
            >
              {busy ? '激活中…' : '立即激活'}
            </button>
          </div>
          {error && (
            <p role="alert" className="text-xs font-medium text-red-600 bg-red-50 rounded-xl px-3 py-2">
              {error}
            </p>
          )}
          {okMsg && (
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-emerald-700 bg-emerald-50 rounded-xl px-3 py-2">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{okMsg}</span>
              </span>
              <button
                type="button"
                onClick={onClose}
                className="shrink-0 rounded-lg bg-emerald-600 text-white px-2.5 py-1 text-[11px] font-bold"
              >
                回到牌桌
              </button>
            </div>
          )}
        </form>

        <div className="mt-3 flex items-center justify-between text-[11px] text-[#8C7E6F]">
          <span>单人 + AI 试玩始终免费不限量</span>
          <Link to="/profile" onClick={onClose} className="font-semibold text-[#D97706] hover:underline">
            个人中心挑桌布 →
          </Link>
        </div>
      </div>
    </div>
  );
}
