import { GAME_CATALOG, GUIDES, TABLE_THEMES, isStoryGame, isSupporter } from '@partygame/shared';
import { ThemeSample } from '../SupporterPanel';
import { Check, DoorOpen } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Sheet } from '../club/Sheet';
import { Primer } from '../club/GameIntro';
import { Report } from '../club/Report';
import { useParty, type Panel } from './partyContext';
import { Choices } from './Choices';
import { Invitation } from './Invitation';
import { RoomSettings } from './Lobby';
import { Social } from './Social';
import { More, type RoomTools } from './More';
import { StoryHandbook } from '../story/StoryRules';

function Appearance() {
  const { room, act, me } = useParty();
  const { user } = useAuth();
  const canChange = !!me && isSupporter(user);
  return (
    <>
      <p className="party-hint">
        {canChange
          ? '选择一张桌布，与在座的朋友共享。落日流金和月光海湾自带动态背景与配套牌背。'
          : '可请任一在座会员选择全桌桌布。'}
        个人常用桌布可在个人中心设置。
      </p>
      <div className="grid grid-cols-2 gap-3">
        {TABLE_THEMES.map((t) => (
          <button
            className="party-theme"
            key={t.id}
            aria-pressed={room.tableTheme === t.id}
            disabled={!canChange}
            onClick={() => void act({ type: 'theme', theme: t.id })}
          >
            <ThemeSample theme={t.id} color={t.swatch} />
            <b>
              {t.name}
              {room.tableTheme === t.id && <Check size={14} />}
            </b>
          </button>
        ))}
      </div>
    </>
  );
}

const titles = {
  leave: '离开房间？',
  choose: '下一局玩什么？',
  report: '聚会战报',
  social: '桌友互动',
  appearance: '房间桌布',
  invite: '邀请好友',
  rules: '房规设置',
  more: '更多',
  guide: '玩法指南',
};
export function RoomDialogs({
  panel,
  leave,
  toast,
  coaching,
  toggle,
  tools,
}: {
  panel: Panel;
  leave: () => void;
  toast: string | null;
  coaching: boolean;
  toggle: () => void;
  tools: RoomTools;
}) {
  const { room, me, open } = useParty();
  if (!panel) return null;
  const game = GAME_CATALOG.find((g) => g.id === room.gameType)!;
  const close = () => open(null);
  return (
    <Sheet
      title={typeof panel === 'string' ? titles[panel] : '桌友名片'}
      onClose={close}
      wide={panel === 'choose' || panel === 'rules'}
      notice={toast}
    >
      {panel === 'leave' && (
        <>
          <p className="text-sm mb-5 leading-relaxed">
            {room.status === 'playing'
              ? me
                ? '对局仍在进行。你的座位会保留，可以从首页回桌。多人局中电脑可能暂时代打。'
                : '你正在旁观。离开后还可以用原链接回房。'
              : room.status === 'finished'
                ? '战报已保存。想和原班好友换游戏，可以留在房间。'
                : me?.isHost
                  ? '离开后房主将交给另一位玩家。若已没有其他玩家，房间会解散。'
                  : '离开会释放你的座位。'}
          </p>
          <div className="club-actions">
            <button className="club-btn subtle" onClick={close}>
              留在桌上
            </button>
            <button className="club-btn shuffle" onClick={leave}>
              <DoorOpen size={16} />
              确认离开
            </button>
          </div>
        </>
      )}
      {panel === 'guide' && (
        <>
          <h3 className="text-lg font-extrabold">{game.name}</h3>
          <Primer game={game} />
          <p className="party-hint">{GUIDES[game.id].hint}</p>
          {isStoryGame(game.id) && (
            <details className="party-handbook">
              <summary>完整规则</summary>
              <StoryHandbook id={game.id} />
            </details>
          )}
          {me && room.status !== 'waiting' && (
            <button
              className="club-btn w-full"
              onClick={() => {
                toggle();
                close();
              }}
            >
              {coaching ? '关闭引导' : '开启操作引导'}
            </button>
          )}
        </>
      )}
      {panel === 'more' && <More {...tools} />}
      {panel === 'choose' && <Choices />}
      {panel === 'rules' && <RoomSettings />}
      {panel === 'invite' && <Invitation />}
      {panel === 'report' && room.party && (
        <>
          <Report report={room.party.report} />
          <button className="party-link mt-4" onClick={close}>
            回到聚会
          </button>
        </>
      )}
      {panel === 'appearance' && <Appearance />}
      {(panel === 'social' || typeof panel === 'object') && (
        <Social player={typeof panel === 'object' ? panel.player : undefined} />
      )}
    </Sheet>
  );
}
