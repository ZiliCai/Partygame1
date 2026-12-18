import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AlertCircle, ArrowRight, DoorOpen } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { SITE_ICP, SITE_POLICE } from '../lib/site';
import { AuthModal } from './AuthModal';
import { Brand } from './club/Sheet';
import '../styles/gate.css';

const LENGTH = 8;
// Phones would pop the keyboard over the picture before anyone has read the page.
const finePointer = typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches;

/** Shown instead of every page on an invite-only site until this device has been let in. */
export function InviteGate() {
  const { enterWithInvite, inviteError } = useAuth();
  const { pathname } = useLocation();
  const room = /^\/room\/([A-Za-z0-9]+)/.exec(pathname)?.[1]?.toUpperCase();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(inviteError);
  const [focused, setFocused] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const full = code.length === LENGTH;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!full || busy) return;
    setBusy(true);
    setError(null);
    try {
      await enterWithInvite(code);
    } catch (err) {
      setError(err instanceof Error ? err.message : '没能进去，请重试');
      setBusy(false);
    }
  };

  // Typing always lands at the end, so the drawn boxes match what was typed.
  const toEnd = (el: HTMLInputElement) => el.setSelectionRange(el.value.length, el.value.length);

  const cell = (i: number) => (
    <span
      key={i}
      className="gate-cell"
      data-filled={code[i] ? '' : undefined}
      data-active={focused && !busy && i === Math.min(code.length, LENGTH - 1) ? '' : undefined}
    >
      {code[i] ?? ''}
    </span>
  );

  return (
    <main className="gate">
      <div className="gate-top">
        <Brand />
      </div>
      <section className="gate-card">
        <div className="gate-hero">
          <div>
            <p className="club-kicker">
              <span /> 好友桌游俱乐部
            </p>
            {room ? (
              <h1>
                朋友在等你<em>凑一桌</em>
              </h1>
            ) : (
              <h1>
                今晚，<em>凑一桌</em>
                <i>！</i>
              </h1>
            )}
            <p className="gate-desc">这里是熟人局，凭朋友给的邀请码进。</p>
          </div>
        </div>
        <form onSubmit={handleSubmit} className="gate-form">
          {room && (
            <p className="gate-room">
              <DoorOpen size={16} />
              <span>
                房间 <b>{room}</b>，填好邀请码直接进房
              </span>
            </p>
          )}
          <label htmlFor="gate-code" className="gate-label">
            邀请码
          </label>
          <div className="gate-cells" data-error={error ? '' : undefined}>
            <span className="gate-group">{[0, 1, 2, 3].map(cell)}</span>
            <span className="gate-group">{[4, 5, 6, 7].map(cell)}</span>
            <input
              id="gate-code"
              type="text"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, LENGTH));
                if (error) setError(null);
              }}
              onFocus={(e) => {
                setFocused(true);
                toEnd(e.currentTarget);
              }}
              onBlur={() => setFocused(false)}
              onSelect={(e) => toEnd(e.currentTarget)}
              aria-describedby="gate-hint"
              aria-invalid={error ? true : undefined}
              autoFocus={!room && finePointer}
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
              readOnly={busy}
            />
          </div>
          <p id="gate-hint" className="gate-hint">
            找拉你来的朋友要，8 位字母或数字，大小写都行
          </p>
          {error && (
            <p role="alert" className="gate-error">
              <AlertCircle size={16} />
              <span>{error}</span>
            </p>
          )}
          <button type="submit" className="club-btn gate-go" disabled={busy || !full} data-ready={full ? '' : undefined}>
            <span>{busy ? '正在进入…' : full ? (room ? '进房间' : '进去玩') : `还差 ${LENGTH - code.length} 位`}</span>
            {full && !busy && <ArrowRight size={18} />}
          </button>
          <div className="gate-links">
            <button type="button" onClick={() => setAuthOpen(true)}>
              已有账号？<b>直接登录</b>
            </button>
            <Link to="/privacy">隐私说明</Link>
          </div>
        </form>
      </section>
      {(SITE_ICP || SITE_POLICE) && (
        <footer className="gate-foot">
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
      )}
      <AuthModal open={authOpen} initialMode="login" loginOnly onClose={() => setAuthOpen(false)} />
    </main>
  );
}
