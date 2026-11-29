import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'register';
  onClose: () => void;
  /** Hides registration: on the invite gate people get in with a code first, then bind an account. */
  loginOnly?: boolean;
}

export function AuthModal({ open, initialMode = 'register', onClose, loginOnly = false }: AuthModalProps) {
  const { user, login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState(user?.nickname ?? '');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const isUpgrade = mode === 'register' && Boolean(user?.isGuest);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(username, password);
      } else {
        await register(username, password, nickname);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[2px] p-0 sm:p-4">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#FFFDF9] border border-[#E7DFD1] p-6 shadow-xl safe-bottom">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-[#2C241D]">
            {mode === 'login' ? '登录已有账号' : isUpgrade ? '升级绑定正式账号' : '注册新账号'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-black/5 text-[#786B5D]"
            aria-label="关闭"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className={`flex gap-2 p-1 rounded-xl bg-[#F3EDE2] mb-4 ${loginOnly ? 'hidden' : ''}`}>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`flex-1 py-2 text-sm font-semibold rounded-lg transition ${
              mode === 'register'
                ? 'bg-white text-[#2C241D] shadow-xs'
                : 'text-[#786B5D]'
            }`}
          >
            {isUpgrade ? '绑定升级' : '注册'}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`flex-1 py-2 text-sm font-semibold rounded-lg transition ${
              mode === 'login'
                ? 'bg-white text-[#2C241D] shadow-xs'
                : 'text-[#786B5D]'
            }`}
          >
            登录
          </button>
        </div>

        {isUpgrade && (
          <p className="text-xs text-[#9A5B13] bg-[#FEF3C7] rounded-xl px-3 py-2 mb-4">
            当前为游客身份，绑定后将完整保留你的历史战绩与对局记录。
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-[#786B5D] mb-1">
              用户名（3~20位字母/数字/下划线）
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="例如 player_01"
              required
              autoCapitalize="none"
              autoComplete="username"
              className="w-full rounded-xl border border-[#E7DFD1] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#D97706]"
            />
          </div>

          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-[#786B5D] mb-1">
                显示昵称
              </label>
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                maxLength={16}
                placeholder="局内展示的名称"
                className="w-full rounded-xl border border-[#E7DFD1] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#D97706]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#786B5D] mb-1">
              密码{mode === 'register' && '（至少 8 位）'}
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="请输入密码"
              required
              minLength={mode === 'register' ? 8 : undefined}
              maxLength={64}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              className="w-full rounded-xl border border-[#E7DFD1] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#D97706]"
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-red-600 bg-red-50 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <p className="text-[11px] leading-relaxed text-[#8C7E6F]">
            {mode === 'register' ? (
              <>
                没有找回邮箱，请记好密码。注册即表示看过
                <a href="/privacy" target="_blank" rel="noreferrer" className="font-semibold text-[#B45309] underline">
                  隐私说明
                </a>
                。
              </>
            ) : (
              '忘了密码？请联系邀请你来的人或站长重置。'
            )}
          </p>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-[#D97706] hover:bg-[#B45309] disabled:opacity-60 text-white font-semibold text-sm shadow-sm transition fx-ripple press-soft"
          >
            {submitting ? '提交中...' : mode === 'login' ? '立即登录' : isUpgrade ? '确认绑定' : '创建账号'}
          </button>
        </form>
      </div>
    </div>
  );
}
