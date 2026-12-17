import {
  ChevronRight,
  Crown,
  Eye,
  Minus,
  Palette,
  Plus,
  ShoppingBag,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Vote,
} from 'lucide-react';
import { allowanceText, GAME_CATALOG, seatedPeople, TABLE_THEMES } from '@partygame/shared';
import { useAuth } from '../../context/AuthContext';
import { emitAck, getSocket } from '../../lib/socket';
import { TreatBar } from '../GrowthItems';
import { useParty } from './partyContext';

export type RoomTools = {
  shop: () => void;
  membership: () => void;
  muted: boolean;
  toggleSound: () => void;
};

/** Everything in the lobby that isn't needed to get a game started. */
export function More({ shop, membership, muted, toggleSound }: RoomTools) {
  const { room, me, open, act, command } = useParty();
  const { user } = useAuth();
  const { code, party, seats, maxSeats, tableHasMember, allowance } = room;
  const game = GAME_CATALOG.find((g) => g.id === room.gameType)!;
  const people = seatedPeople(seats);
  const host = !!me?.isHost;
  const setSeats = (count: number) =>
    void command(() => emitAck((cb) => getSocket().emit('room:set_seats', { code, count }, cb)));
  // Opens something outside this sheet, or changes the room behind it.
  const leaveFor = (fn: () => void) => () => {
    open(null);
    fn();
  };
  return (
    <div className="party-links">
      {host && !party?.picking && (
        <>
          {game.maxPlayers > game.minPlayers && (
            <div className="party-seat-count">
              <Users />
              座位数
              <button
                aria-label="减少座位"
                disabled={maxSeats <= Math.max(game.minPlayers, seats.length)}
                onClick={() => setSeats(maxSeats - 1)}
              >
                <Minus />
              </button>
              <b>{maxSeats}</b>
              <button
                aria-label="增加座位"
                disabled={maxSeats >= game.maxPlayers}
                onClick={() => setSeats(maxSeats + 1)}
              >
                <Plus />
              </button>
            </div>
          )}
          <button onClick={leaveFor(() => void act({ type: 'pick' }))}>
            <Vote />
            回到投票选游戏
            <ChevronRight />
          </button>
        </>
      )}
      {me && people.length > 1 && (
        <button onClick={leaveFor(() => void act({ type: 'rest' }))}>
          <Eye />
          {host ? '交出房主并旁观' : '暂离旁观'}
          <ChevronRight />
        </button>
      )}
      <button onClick={() => open('social')}>
        <Users />
        桌友互动
        <ChevronRight />
      </button>
      <button onClick={() => open('report')}>
        <Trophy />
        聚会战报
        <span>
          {party?.report.games ?? 0}
          {party?.rules?.target ? ' / ' + party.rules.target : ''} 局
        </span>
        <ChevronRight />
      </button>
      <button onClick={() => open('appearance')}>
        <Palette />
        房间桌布<span>{TABLE_THEMES.find((t) => t.id === room.tableTheme)?.name}</span>
        <ChevronRight />
      </button>
      <button onClick={leaveFor(membership)}>
        <Crown />
        {tableHasMember ? '会员同桌 · 不限局数' : allowanceText(allowance) || '桌友会员'}
        <ChevronRight />
      </button>
      <button onClick={leaveFor(shop)}>
        <ShoppingBag />
        商店
        <ChevronRight />
      </button>
      <button aria-pressed={!muted} onClick={toggleSound}>
        {muted ? <VolumeX /> : <Volume2 />}
        音效<span>{muted ? '已关' : '已开'}</span>
      </button>
      {!room.treat && (
        <TreatBar
          treat={null}
          isHost={host}
          cards={user?.items?.treat ?? 0}
          humans={people.length}
          onToggle={(on) => void command(() => emitAck((cb) => getSocket().emit('room:treat', { code, on }, cb)))}
        />
      )}
    </div>
  );
}
