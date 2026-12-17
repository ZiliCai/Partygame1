import { useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';
import { GAME_CATALOG } from '@partygame/shared';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import { useParty } from './partyContext';

export function Invitation() {
  const { room, me } = useParty();
  const { inviteRequired } = useAuth();
  const [invite, setInvite] = useState('');
  const [verified, setVerified] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const game = room.party?.picking ? '一起投票选游戏' : GAME_CATALOG.find((g) => g.id === room.gameType)?.name;
  const url = window.location.origin + '/room/' + room.code + (verified ? '#invite=' + verified : '');
  const invitation =
    '凑一桌 · ' +
    game +
    '，房间码 ' +
    room.code +
    '。' +
    (inviteRequired && !verified ? '新朋友需先输入站点邀请码。' : '') +
    '\n' +
    url;
  async function verify() {
    setBusy(true);
    setFeedback('');
    try {
      await api.checkInvite(room.code, invite);
      setVerified(invite);
      setCopied(false);
      setFeedback('邀请码已加入链接，实际入站时才会消耗名额。');
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : '请检查邀请码');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <div className="party-code">
        <small>本桌房间码</small>
        <strong>{room.code}</strong>
        <span>在同一桌换游戏，链接始终有效</span>
      </div>
      {inviteRequired && (
        <div className="primer">
          <b className="!bg-transparent !text-[#3a4937] !block !text-sm">邀请制已开启</b>
          {me?.isHost ? (
            <>
              <p className="party-hint">
                邀请新朋友，可附上管理员发给你的有效邀请码。只发给信任的桌友。老朋友直接使用房间链接。
              </p>
              <div className="flex items-center gap-2">
                <input
                  aria-label="站点邀请码"
                  className="club-field min-w-0"
                  placeholder="8 位邀请码"
                  autoComplete="off"
                  value={invite}
                  onChange={(e) => {
                    setInvite(
                      e.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9]/g, '')
                        .slice(0, 8),
                    );
                    setVerified('');
                    setCopied(false);
                    setFeedback('');
                  }}
                />
                <button
                  className="club-btn shrink-0"
                  disabled={busy || invite.length !== 8 || !!verified}
                  onClick={() => void verify()}
                >
                  {verified ? '已附上' : '附到链接'}
                </button>
              </div>
            </>
          ) : (
            <p>新朋友首次访问请找房主获取带站点邀请码的链接。</p>
          )}
        </div>
      )}
      <textarea
        className="invite-text"
        readOnly
        aria-label="邀请内容"
        onFocus={(e) => e.currentTarget.select()}
        value={invitation}
      />
      {feedback && (
        <p role="status" className="party-hint">
          {feedback}
        </p>
      )}
      <div className="club-actions">
        <button
          className="club-btn"
          disabled={!!invite && !verified}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(invitation);
              setCopied(true);
              setFeedback('已复制，粘贴给好友即可。');
            } catch {
              document.querySelector<HTMLTextAreaElement>('.invite-text')?.select();
              setFeedback('请长按上面的文字复制。');
            }
          }}
        >
          {copied ? <Check size={17} /> : <Copy size={17} />}
          {copied ? '已复制' : '复制邀请链接'}
        </button>
        {!!navigator.share && (
          <button
            disabled={!!invite && !verified}
            className="club-btn subtle"
            onClick={() =>
              void navigator.share({ title: '凑一桌', text: invitation.split('\n')[0], url }).catch(() => {})
            }
          >
            <Share2 size={16} />
            分享
          </button>
        )}
      </div>
    </div>
  );
}
