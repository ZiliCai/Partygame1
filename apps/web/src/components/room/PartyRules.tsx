import { useState } from 'react';
import { PARTY_TARGETS, PARTY_REMINDERS, type PartyRules as Rules } from '@partygame/shared';
import { Bookmark, Flag } from 'lucide-react';
import { useParty } from './partyContext';

function read(key: string): { rules: Rules; config: unknown } | null {
  try {
    const item = JSON.parse(localStorage.getItem(key) ?? 'null');
    return item &&
      item.rules &&
      PARTY_TARGETS.includes(item.rules.target) &&
      PARTY_REMINDERS.includes(item.rules.remindSeconds)
      ? item
      : null;
  } catch {
    return null;
  }
}

export function PartyRules({ update }: { update: (config: unknown) => void }) {
  const { room, act, me, notify } = useParty();
  const key = 'club:rules:' + me?.userId + ':' + room.gameType;
  const [saved, setSaved] = useState(() => read(key));
  const [busy, setBusy] = useState(false);
  const rules = room.party?.rules ?? { target: 0, remindSeconds: 0 };
  const change = async (values: Partial<Rules>) => {
    setBusy(true);
    try {
      return await act({ type: 'rules', rules: { ...rules, ...values } });
    } finally {
      setBusy(false);
    }
  };
  if (!room.tableHasMember)
    return <p className="party-hint">桌上有会员时，房主还可设置聚会局数目标、行动提醒，并保存常用房规。</p>;
  const disabled = !me?.isHost || busy;
  return (
    <section className="party-rules">
      <h4>
        <Flag size={15} />
        整场聚会
      </h4>
      <div className="grid grid-cols-2 gap-3">
        <label>
          累计目标
          <select
            aria-label="累计目标"
            disabled={disabled}
            value={rules.target}
            onChange={(e) => void change({ target: Number(e.target.value) as Rules['target'] })}
          >
            {PARTY_TARGETS.map((n) => (
              <option key={n} value={n}>
                {n ? n + ' 局' : '不限制'}
              </option>
            ))}
          </select>
        </label>
        <label>
          每步提醒
          <select
            aria-label="每步提醒"
            disabled={disabled}
            value={rules.remindSeconds}
            onChange={(e) => void change({ remindSeconds: Number(e.target.value) as Rules['remindSeconds'] })}
          >
            {PARTY_REMINDERS.map((n) => (
              <option key={n} value={n}>
                {n ? n + ' 秒' : '关闭'}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="party-hint">换游戏后继续累计。提醒只提示当前玩家，达到目标也可以继续玩。</p>
      {me?.isHost && (
        <>
          <div className="flex flex-wrap gap-3">
            <button
              className="party-link"
              disabled={busy}
              onClick={() => {
                try {
                  const item = { rules, config: room.config };
                  localStorage.setItem(key, JSON.stringify(item));
                  setSaved(item);
                  notify('已把本游戏的房规和聚会设置存到这台设备。');
                } catch {
                  notify('设备无法保存，请检查浏览器存储。');
                }
              }}
            >
              <Bookmark size={15} />
              {saved ? '更新本机模板' : '保存本机模板'}
            </button>
            {saved && (
              <button
                className="party-link"
                disabled={busy}
                onClick={async () => {
                  if (await change(saved.rules)) update(saved.config);
                }}
              >
                套用模板
              </button>
            )}
          </div>
          <small>每款游戏各存一份。更改游戏房规后，桌友需重新准备。</small>
        </>
      )}
    </section>
  );
}
