import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Dices } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AuthModal } from './AuthModal';

/** Shown instead of every page on an invite-only site until this device has been let in. */
export function InviteGate() {
  const { enterWithInvite, inviteError } = useAuth();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(inviteError);
  const [authOpen, setAuthOpen] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await enterWithInvite(code);
    } catch (err) {
      setError(err instanceof Error ? err.message : '没能进去，请重试');
      setBusy(false);
    }
  };

  return (
    <div className="app-shell max-w-md mx-auto px-4 flex flex-col items-center justify-center">
      <div className="w-full rounded-3xl bg-[#FFFDF9] border border-[#E7DFD1] p-6 shadow-sm">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#EA580C] to-[#D97706] text-white flex items-center justify-center">
            <Dices className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-[#2C241D] leading-tight">partygame</h1>
            <p className="text-xs text-[#786B5D]">这里是熟人局，凭邀请码进</p>
          </div>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <label className="block">
            <span className="block text-xs font-medium text-[#786B5D] mb-1">邀请码（8 位）</span>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))}
              placeholder="找邀请你的朋友要"
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              className="w-full rounded-xl border border-[#E7DFD1] bg-white px-3.5 py-2.5 text-base font-mono font-semibold tracking-widest outline-none focus:border-[#D97706]"
            />
          </label>
          {error && (
            <p role="alert" className="text-xs font-medium text-red-600 bg-red-50 rounded-xl px-3 py-2">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={busy || code.length !== 8}
            className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] disabled:opacity-60 text-white h-12 text-sm font-bold transition fx-ripple press-soft"
          >
            <span>{busy ? '正在进入…' : code.length === 8 ? '进去玩' : '先填 8 位邀请码'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
        <div className="mt-4 flex items-center justify-between text-xs">
          <button type="button" onClick={() => setAuthOpen(true)} className="py-2 font-semibold text-[#B45309]">
            已有账号，直接登录
          </button>
          <Link to="/privacy" className="py-2 text-[#8C7E6F]">
            隐私说明
          </Link>
        </div>
      </div>
      <AuthModal open={authOpen} initialMode="login" loginOnly onClose={() => setAuthOpen(false)} />
    </div>
  );
}
