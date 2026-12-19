import { useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  BookOpenCheck,
  Check,
  Crown,
  Play,
  Plus,
  Settings2,
  Share2,
  X,
} from 'lucide-react';
import {
  BOT_LEVEL_NAMES,
  GAME_CATALOG,
  gameAllowsBots,
  gameSupportsBotLevels,
  seatedPeople,
  startBlock,
  type BotLevel,
  type RoomSeat,
} from '@partygame/shared';
import { AvatarBadge } from '../AvatarBadge';
import { AiMark } from '../AiMark';
import { MemberMark } from '../MemberMark';
import { BotLevelSheet } from '../AddBotButton';
import { TreatBar } from '../GrowthItems';
import { EmoteButton } from '../EmoteBar';
import { GameInfo } from '../club/GameIntro';
import { coverOf } from '../GameCoverArt';
import { getSocket, emitAck } from '../../lib/socket';
import { useAuth } from '../../context/AuthContext';
import { Choices } from './Choices';
import { useParty } from './partyContext';
import { BOT_HINTS } from './botHints';
import { PartyRules } from './PartyRules';
import { HouseRules } from './HouseRules';

const memberNames = (seats: RoomSeat[]) => {
  const names = seats.filter((s) => !s.isBot && s.isMember).map((s) => s.nickname);
  return names.length > 3 ? names.length + ' 位会员' : '会员 ' + names.join('、');
};

function Seats({ upgrade }: { upgrade: () => void }) {
  const { room, me, act, command, open } = useParty();
  const { hardBotMembersOnly } = useAuth();
  const [levelSeat, setLevel] = useState<number | null>(null);
  const { seats, code, maxSeats, gameType, party } = room;
  const editing = levelSeat !== null ? seats[levelSeat] : null;
  const levels = gameSupportsBotLevels(gameType);
  const host = me?.isHost;
  const game = GAME_CATALOG.find((g) => g.id === gameType)!;
  const hasVacancy = seats.length < maxSeats;
  const bot = (level?: BotLevel) =>
    void command(() => emitAck((cb) => getSocket().emit('room:add_bot', { code, level }, cb)));
  const canAddBot = host && !party?.picking && gameAllowsBots(gameType) && seats.length < game.maxPlayers;
  const status = (s: RoomSeat) => {
    if (s.isBot) return levels ? BOT_LEVEL_NAMES[s.botLevel ?? 'normal'] : '电脑';
    if (!s.connected) return '已离线';
    if (s.isHost) return '房主';
    if (party?.picking) return '在桌';
    return s.ready ? '已准备' : '待准备';
  };
  return (
    <section className="party-panel">
      <div className="party-choice-title">
        <h3>
          {party?.picking ? '已到场' : '桌上玩家'}{' '}
          <small>
            {seats.length}/{maxSeats}
          </small>
        </h3>
      </div>
      {room.tableHasMember && (
        <p className="party-member-note">
          <MemberMark height={13} />
          <span>
            {memberNames(seats)} 在座：全桌不限局数，可以选高手电脑和主题桌布
            {/* 你画我猜 runs on a clock and finishes without its players. */}
            {gameType !== 'draw' && '，打到一半能留房 7 天'}。
          </span>
        </p>
      )}
      <div className="party-people">
        {seats.map((s) => (
          <div
            key={s.userId}
            data-party-seat={s.seatIndex}
            className={'party-person' + (!s.connected ? ' absent' : '') + (party?.picking || s.ready || s.isHost || s.isBot ? '' : ' waiting')}
          >
            <button
              className="party-person-main"
              onClick={() => (s.isBot && host && levels ? setLevel(s.seatIndex) : open({ player: s.userId }))}
              aria-label={s.isBot && host && levels ? '调整 ' + s.nickname + ' 的水平' : '查看 ' + s.nickname + ' 的名片'}
            >
              <AvatarBadge avatarId={s.avatarId} size="md" frameId={s.frameId} />
              <strong>
                {s.nickname}
                {s.userId === me?.userId && <small>（我）</small>}
              </strong>
              <small className="party-status">
                {s.isBot ? <AiMark size={13} /> : s.isHost ? <Crown size={12} /> : s.ready && <Check size={12} />}
                {status(s)}
                {!s.isBot && s.isMember && <MemberMark height={11} />}
              </small>
            </button>
            {s.isBot && host && (
              <button
                className="party-remove"
                aria-label={'移除 ' + s.nickname}
                onClick={() =>
                  void command(() =>
                    emitAck((cb) => getSocket().emit('room:remove_bot', { code, seatIndex: s.seatIndex }, cb)),
                  )
                }
              >
                <X size={14} />
              </button>
            )}
          </div>
        ))}
        {canAddBot && (
          <button className="party-invite" onClick={() => bot()}>
            <Plus size={20} />
            加电脑
          </button>
        )}
      </div>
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
  const { room, me, open, command } = useParty();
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
  const preview = coverOf(game.id);
  const votes = party?.votes ?? [];
  return (
    <div className="party-lobby">
      <section className="party-banner">
        <div>
          <span>房间码</span>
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
          {room.treat && (
            <TreatBar
              treat={room.treat}
              isHost={!!me?.isHost}
              cards={user?.items?.treat ?? 0}
              humans={people.length}
              onToggle={(on) =>
                void command(() => emitAck((cb) => getSocket().emit('room:treat', { code, on }, cb)))
              }
            />
          )}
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
            <div className="party-game-tools">
              <button onClick={() => open('guide')}>
                <BookOpen size={17} />
                怎么玩
              </button>
              <button onClick={() => open('rules')}>
                <Settings2 size={17} />
                房规
              </button>
              <button onClick={() => open('choose')}>
                <ArrowLeftRight size={17} />
                换游戏{votes.length > 0 && ' · ' + votes.length + ' 票'}
              </button>
            </div>
          </section>
        )}
      </div>
      <div className="party-dock">
        <EmoteButton
          onSend={(emoteId) =>
            void command(() => emitAck((cb) => getSocket().emit('room:emote', { code, emoteId }, cb)))
          }
        />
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
