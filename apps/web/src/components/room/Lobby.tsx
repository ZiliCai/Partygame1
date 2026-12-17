import { useState } from 'react';
import {
  ArrowLeftRight,
  BookOpenCheck,
  ChevronRight,
  CircleMinus,
  Crown,
  Eye,
  Palette,
  Play,
  Plus,
  Settings2,
  Share2,
  Trophy,
  UserPlus,
  Users,
  Vote,
  X,
} from 'lucide-react';
import {
  allowanceText,
  BOT_LEVEL_NAMES,
  GAME_CATALOG,
  gameAllowsBots,
  gameSupportsBotLevels,
  seatedPeople,
  startBlock,
  TABLE_THEMES,
  type BotLevel,
} from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { AiMark } from '../AiMark';
import { BotLevelSheet } from '../AddBotButton';
import { TitleTag, LevelTag } from '../GrowthBits';
import { TreatBar } from '../GrowthItems';
import { EmoteButton } from '../EmoteBar';
import { GameInfo, Primer } from '../club/GameIntro';
import { coverOf } from '../GameCoverArt';
import { getSocket, emitAck } from '../../lib/socket';
import { useAuth } from '../../context/AuthContext';
import { Choices } from './Choices';
import { useParty } from './partyContext';
import { BOT_HINTS } from './botHints';
import { PartyRules } from './PartyRules';
import { HouseRules } from './HouseRules';

function Seats({ upgrade }: { upgrade: () => void }) {
  const { room, me, act, command, open } = useParty();
  const { hardBotMembersOnly } = useAuth();
  const [levelSeat, setLevel] = useState<number | null>(null);
  const { seats, code, maxSeats, gameType, party } = room;
  const editing = levelSeat !== null ? seats[levelSeat] : null;
  const levels = gameSupportsBotLevels(gameType);
  const host = me?.isHost;
  const game = GAME_CATALOG.find((g) => g.id === gameType)!;
  const setSeats = (count: number) =>
    void command(() => emitAck((cb) => getSocket().emit('room:set_seats', { code, count }, cb)));
  const hasVacancy = seats.length < maxSeats;
  const bot = (level?: BotLevel) =>
    void command(() => emitAck((cb) => getSocket().emit('room:add_bot', { code, level }, cb)));
  const people = seatedPeople(seats);
  return (
    <section className="party-panel">
      <div className="party-choice-title">
        <h3>
          <Users size={19} />
          {party?.picking ? '已到场' : '桌上玩家'}{' '}
          <small>
            {seats.length}/{maxSeats}
          </small>
        </h3>
        {host && !party?.picking && gameAllowsBots(gameType) && seats.length < game.maxPlayers && (
          <button className="party-link" onClick={() => bot()}>
            <Plus size={15} />
            加电脑
          </button>
        )}
      </div>
      <div className="party-people">
        {seats.map((s) => (
          <div
            key={s.userId}
            data-party-seat={s.seatIndex}
            className={'party-person' + (!s.connected ? ' absent' : '')}
          >
            <button
              className="party-person-main"
              onClick={() => open({ player: s.userId })}
              aria-label={'查看 ' + s.nickname + ' 的名片'}
            >
              <AvatarBadge avatarId={s.avatarId} size="md" frameId={s.frameId} />
              <span>
                <strong>
                  {s.nickname}
                  {s.userId === me?.userId && <small>（我）</small>}
                </strong>
                {!s.isBot && (
                  <span className="party-level">
                    <LevelTag level={s.level} />
                    <TitleTag titleId={s.titleId} />
                  </span>
                )}
                {s.isBot ? (
                  <small className="inline-flex items-center gap-1">
                    <AiMark size={13} />
                    {levels ? BOT_LEVEL_NAMES[s.botLevel ?? 'normal'] : '电脑'}
                  </small>
                ) : (
                  <small className="party-status">
                    {s.isHost && <Crown size={12} />}
                    {!s.connected
                      ? '已离线'
                      : s.isHost
                        ? '房主'
                        : party?.picking
                          ? '在桌'
                          : s.ready
                            ? '已准备'
                            : '待准备'}
                  </small>
                )}
              </span>
            </button>
            {s.isBot && host && (
              <div className="party-bot-buttons">
                {levels && (
                  <button aria-label={'调整 ' + s.nickname + ' 的水平'} onClick={() => setLevel(s.seatIndex)}>
                    <Settings2 size={16} />
                  </button>
                )}
                <button
                  aria-label="移除人机"
                  onClick={() =>
                    void command(() =>
                      emitAck((cb) => getSocket().emit('room:remove_bot', { code, seatIndex: s.seatIndex }, cb)),
                    )
                  }
                >
                  <X size={16} />
                </button>
              </div>
            )}
          </div>
        ))}
        {hasVacancy && (
          <button className="party-invite" onClick={() => open('invite')}>
            <UserPlus size={20} />
            邀请好友<small>还有 {maxSeats - seats.length} 个空位</small>
          </button>
        )}
      </div>
      {host && !party?.picking && seats.some((s) => s.connected && !s.ready && !s.isBot && !s.isHost) && (
        <p className="party-hint">
          等{' '}
          {seats
            .filter((s) => s.connected && !s.ready && !s.isBot && !s.isHost)
            .map((s) => s.nickname)
            .join('、')}{' '}
          准备
        </p>
      )}
      {room.spectators.length > 0 && (
        <p className="party-hint">旁观中 · {room.spectators.map((s) => s.nickname).join('、')}</p>
      )}
      <div className="party-seat-tools">
        {!me && (
          <button disabled={!hasVacancy} onClick={() => void act({ type: 'sit' })}>
            <Plus size={15} />
            {hasVacancy ? '重新入座' : '暂无空位'}
          </button>
        )}
        {me && people.length > 1 && (
          <button onClick={() => void act({ type: 'rest' })}>
            <Eye size={15} />
            {host ? '交棒并旁观' : '暂离旁观'}
          </button>
        )}
        {host && !party?.picking && maxSeats < game.maxPlayers && (
          <button onClick={() => setSeats(maxSeats + 1)}>
            <Plus size={15} />
            增加座位
          </button>
        )}
        {host && !party?.picking && maxSeats > Math.max(game.minPlayers, seats.length) && (
          <button onClick={() => setSeats(maxSeats - 1)}>
            <CircleMinus size={15} />
            减少座位
          </button>
        )}
        {host && seats.some((s) => !s.connected) && (
          <button onClick={() => void act({ type: 'release' })}>清理离线座位</button>
        )}
        {me && !host && !seats.some((s) => s.connected && s.isHost) && (
          <button onClick={() => void act({ type: 'claim' })}>接任房主</button>
        )}
      </div>
      {editing?.isBot && host && (
        <BotLevelSheet
          title={'调整 ' + editing.nickname + ' 的水平'}
          current={editing.botLevel ?? 'normal'}
          descriptions={BOT_HINTS[gameType]}
          hardLocked={hardBotMembersOnly && !room.tableHasMember}
          onRequireMember={() => {
            setLevel(null);
            upgrade();
          }}
          onClose={() => setLevel(null)}
          onSelect={(level) => {
            setLevel(null);
            void command(() =>
              emitAck((cb) =>
                getSocket().emit('room:set_bot_level', { code, seatIndex: editing.seatIndex, level }, cb),
              ),
            );
          }}
        />
      )}
    </section>
  );
}

export function RoomSettings() {
  const { room, me, command } = useParty();
  const update = (config: unknown) =>
    void command(() => emitAck((cb) => getSocket().emit('room:update_config', { code: room.code, config }, cb)));
  return (
    <div className="space-y-3">
      {!me?.isHost && <p className="party-hint">仅房主可以调整房规。</p>}
      <HouseRules room={room} isHost={!!me?.isHost} update={update} />
      <PartyRules update={update} />
    </div>
  );
}

export function Lobby({ membership }: { membership: (reason: 'info' | 'hard_bot' | 'quota') => void }) {
  const { user } = useAuth();
  const { room, me, open, command, act } = useParty();
  const { code, gameType, party, tableHasMember, allowance } = room;
  const [starting, setStarting] = useState(false);
  const people = seatedPeople(room.seats);
  const game = GAME_CATALOG.find((g) => g.id === gameType)!;
  const picking = party?.picking;
  const reason = startBlock(room);
  const usedUp =
    people.length >= 2 &&
    !tableHasMember &&
    allowance &&
    allowance.limit > 0 &&
    !allowance.remaining &&
    !allowance.covered;
  const activeTheme = TABLE_THEMES.find((t) => t.id === room.tableTheme);
  const preview = coverOf(game.id);
  const votes = party?.votes ?? [];
  return (
    <div className="party-lobby">
      <section className="party-banner">
        <div>
          <span>{picking ? '聚会房间' : '房间码'}</span>
          <b>{code}</b>
        </div>
        <button className="club-btn subtle" onClick={() => open('invite')}>
          <Share2 size={16} />
          邀请好友
        </button>
      </section>
      <div className="party-cols">
        <div className="party-stack">
          <Seats upgrade={() => membership('hard_bot')} />
          <TreatBar
            treat={room.treat}
            isHost={!!me?.isHost}
            cards={user?.items?.treat ?? 0}
            humans={people.length}
            onToggle={(on) =>
              void command(() => emitAck((cb) => getSocket().emit('room:treat', { code, on }, cb)))
            }
          />
          <div className="party-panel party-links">
            <button onClick={() => open('report')}>
              <Trophy />
              聚会战报<span>{party?.report.games ?? 0} 局</span>
              <ChevronRight />
            </button>
            {!!party?.rules?.target && (
              <p className="party-hint">
                聚会目标 · {party.report.games} / {party.rules.target} 局
                {party.report.games >= party.rules.target ? ' · 已达成' : ''}
              </p>
            )}
            <button onClick={() => open('appearance')}>
              <Palette />
              房间桌布<span>{activeTheme?.name}</span>
              <ChevronRight />
            </button>
            {tableHasMember ? (
              <p className="party-hint">
                会员同桌 · 不限局数{party?.themeBy ? ' · ' + party.themeBy + ' 提供桌布' : ''}
              </p>
            ) : (
              <button onClick={() => membership('info')}>
                <Crown />
                {allowanceText(allowance) || '桌友会员'}
                <ChevronRight />
              </button>
            )}
          </div>
        </div>
        {picking ? (
          <section className="party-panel">
            <Choices />
          </section>
        ) : (
          <section className="party-panel game-config">
            <div className="party-game">
              <img src={preview.src} alt={preview.alt} />
              <div>
                <h2>{game.name}</h2>
                <GameInfo game={game} />
              </div>
            </div>
            <div className="club-actions">
              <button className="club-btn subtle" onClick={() => open('rules')}>
                <Settings2 size={17} />
                房规设置
              </button>
              <button className="club-btn subtle" onClick={() => open('choose')}>
                <ArrowLeftRight size={17} />
                换游戏{votes.length > 0 && ' (' + votes.length + ' 票)'}
              </button>
            </div>
            <Primer game={game} />
            {me?.isHost && (
              <button className="party-link" onClick={() => void act({ type: 'pick' })}>
                <Vote size={15} />
                回到投票大厅
              </button>
            )}
          </section>
        )}
      </div>
      <div className="party-dock">
        <EmoteButton
          onSend={(emoteId) =>
            void command(() => emitAck((cb) => getSocket().emit('room:emote', { code, emoteId }, cb)))
          }
        />
        <button className="club-icon" title="桌友互动" aria-label="桌友互动" onClick={() => open('social')}>
          <Users size={18} />
        </button>
        {picking ? (
          <span className="party-hint grow">
            {me?.isHost ? '选定游戏后，大家就能准备开局。' : '投一票，等房主选定游戏。'}
          </span>
        ) : me?.isHost ? (
          <button
            className="club-btn grow"
            disabled={!!reason || starting}
            onClick={async () => {
              setStarting(true);
              await command(() => emitAck((cb) => getSocket().emit('room:start', { code }, cb)));
              setStarting(false);
            }}
          >
            {!reason && <Play size={16} />}
            {reason ?? (usedUp ? '查看开局额度' : starting ? '开局中…' : '开始对局')}
          </button>
        ) : me ? (
          <button
            className={'club-btn grow' + (me.ready ? ' subtle' : '')}
            onClick={() =>
              void command(() => emitAck((cb) => getSocket().emit('room:ready', { code, ready: !me.ready }, cb)))
            }
          >
            <BookOpenCheck size={16} />
            {me.ready ? '已准备 · 点击取消' : '点击准备'}
          </button>
        ) : (
          <span className="party-hint grow">旁观中 · 在座位区可重新入座</span>
        )}
      </div>
    </div>
  );
}
