import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useBlocker, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, Volume2, VolumeX, Users, Ellipsis, ShoppingBag, Trophy } from 'lucide-react';
import {
  GAME_CATALOG,
  isStoryGame,
  normalizeRoomCode,
  voiceClipUrl,
  type PartyAction,
  type RoomState,
  type ConfettiBroadcast,
  type PrankBroadcast,
  type EmoteBroadcast,
} from '@partygame/shared';
import { useAuth } from '../context/AuthContext';
import { api, isAuthRejected, setStoredLastRoom } from '../lib/api';
import { ConnectionError, emitAck, getSocket, SocketAckError } from '../lib/socket';
import { sound } from '../lib/sound';
import { EmoteOverlay } from '../components/EmoteBar';
import { AuthModal } from '../components/AuthModal';
import { MembershipSheet, type MembershipSheetProps } from '../components/MembershipSheet';
import { SettlementModal } from '../components/SettlementModal';
import { ConfettiOverlay } from '../components/GrowthItems';
import { practiceGameOf, rememberGame, rememberPracticeRoom } from '../lib/recentGames';
import { PrankContext, ShopSheet, ThrowLayer, ThrowTaps, type PrankApi } from '../components/Pranks';
import { Board } from '../components/room/Board';
import { Lobby } from '../components/room/Lobby';
import { ReactionLayer } from '../components/room/Social';
import { PartyContext, type Panel } from '../components/room/partyContext';
import { RoomDialogs } from '../components/room/RoomDialogs';
import { Coach } from '../components/room/Coach';

export function RoomPage() {
  const { code: rawCode = '' } = useParams<{ code: string }>();
  // Links may be typed or shared in lowercase / with dashes; always work with the canonical code
  const code = normalizeRoomCode(rawCode);
  const navigate = useNavigate();

  useEffect(() => {
    if (rawCode && rawCode !== code) navigate(`/room/${code}`, { replace: true });
  }, [rawCode, code, navigate]);
  const {
    user,
    loading: authLoading,
    refreshUser,

    refreshQuota,
    setRoomThemeOverride,
  } = useAuth();

  const [room, setRoom] = useState<RoomState | null>(null);
  const [role, setRole] = useState<'player' | 'spectator'>('player');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [panel, open] = useState<Panel>(null);
  const [coaching, setCoach] = useState(false);
  const userId = user?.id;
  const currentSeat = useRef<number | undefined>(undefined);
  currentSeat.current = room?.seats.find((s) => s.userId === userId)?.seatIndex;
  const [binding, setBinding] = useState(false);
  const leaving = useRef(false);
  const navigation = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !!room && !error && !leaving.current && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    leaving.current = false;
  }, [code]);
  useEffect(() => {
    if (navigation.state !== 'blocked') return;
    setMemberSheet(null);
    setBinding(false);
    setShopOpen(false);
    open(null);
  }, [navigation.state]);
  const [memberSheet, setMemberSheet] = useState<{
    reason: MembershipSheetProps['reason'];
    message?: string;
  } | null>(null);

  const [showSettlement, setShowSettlement] = useState(false);
  const [muted, setMuted] = useState(sound.isMuted());
  const [emotes, setEmotes] = useState<EmoteBroadcast[]>([]);
  const [confetti, setConfetti] = useState<ConfettiBroadcast[]>([]);
  /** Throws in flight; each removes itself when its scene ends. */
  const [pranks, setPranks] = useState<PrankBroadcast[]>([]);
  const [shopOpen, setShopOpen] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  const syncRoom = useCallback(async (timeoutMs?: number) => {
    if (!code || !userId) return;
    const socket = getSocket();
    try {
      const res = await emitAck<{ room: RoomState; role: 'player' | 'spectator' }>((cb) =>
        socket.emit('room:join', { code }, cb),
        timeoutMs,
      );
      setRoom(res.room);

      setRole(res.role);
      setStoredLastRoom(res.room.code);
      setError(null);
      setLoading(false);
    } catch (err) {
      // A shaky network says nothing about the room: keep the table, and join again on reconnect.
      if (err instanceof ConnectionError) {
        setOffline(!socket.connected);
        return;
      }
      setError(err instanceof Error ? err.message : '无法加入该房间');
      setStoredLastRoom(null);
      setLoading(false);
    }
  }, [code, userId]);

  useEffect(() => {
    if (authLoading || !userId) return;
    const socket = getSocket();

    const onRoomState = (nextRoom: RoomState) => {
      if (nextRoom.code !== code) return;
      setRoom(nextRoom);
      const isSeated = nextRoom.seats.some((s) => s.userId === userId);
      setRole(isSeated ? 'player' : 'spectator');
    };

    const onEmote = (emote: EmoteBroadcast) => {
      if (emote.roomCode !== code || (emote.userId !== userId && localStorage.getItem('club-quiet') === '1'))
        return;
      // Spoken in the sender's voice pack; the plain pop when it can't be (voices off, clip missing).
      if (emote.voice)
        void sound
          .voice(voiceClipUrl(emote.voice, emote.emoteId), { force: emote.userId === userId })
          .then((ok) => ok || sound.playEmote());
      else sound.playEmote();
      setEmotes((prev) => [...prev.slice(-3), emote]);
      setTimeout(() => {
        setEmotes((prev) => prev.filter((item) => item.id !== emote.id));
      }, 2800);
    };

    const onConfetti = (c: ConfettiBroadcast) => {
      if (c.roomCode !== code || (c.userId !== userId && localStorage.getItem('club-quiet') === '1')) return;
      sound.playEmote();
      setConfetti((prev) => [...prev.slice(-2), c]);
      setTimeout(() => setConfetti((prev) => prev.filter((x) => x.id !== c.id)), 4000);
    };

    const onPrank = (p: PrankBroadcast) => {
      if (
        p.roomCode !== code ||
        (p.fromSeat !== currentSeat.current && localStorage.getItem('club-quiet') === '1')
      )
        return;
      // A storm of throws stays playable: the oldest scenes give way.
      setPranks((prev) => [...prev.slice(-11), p]);
    };

    const onConnect = () => {
      setOffline(false);
      void syncRoom();
    };

    const onClosed = (payload: { code: string; reason: string }) => {
      if (payload.code !== code) return;
      setStoredLastRoom(null);
      setRoom(null);
      setError(payload.reason);
    };

    const onNotice = (payload: { code: string; text: string }) => {
      if (payload.code === code) showToast(payload.text);
    };

    let left = false;
    // The server hung up on purpose, so socket.io will not reconnect by itself. Either it is restarting
    // (try again until it is back) or this login is no longer valid (find out who we are now).
    const recover = async () => {
      while (!left && !socket.connected) {
        try {
          await api.me();
          if (!left) socket.connect();
          return;
        } catch (err) {
          if (isAuthRejected(err)) {
            if (!left) void refreshUser();
            return;
          }
        }
        await new Promise((r) => setTimeout(r, 1500));
      }
    };

    const onDisconnect = (reason: string) => {
      setOffline(true);
      if (reason === 'io server disconnect') void recover();
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        if (!socket.connected) socket.connect();
        // Back from another app the connection is often dead without knowing it: find out quickly.
        void syncRoom(3500);
      }
    };

    socket.on('room:state', onRoomState);
    socket.on('room:emote', onEmote);
    socket.on('room:confetti', onConfetti);
    socket.on('room:prank', onPrank);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room:closed', onClosed);
    socket.on('room:notice', onNotice);
    document.addEventListener('visibilitychange', onVisibility);

    void syncRoom();

    return () => {
      left = true;
      socket.off('room:state', onRoomState);
      socket.off('room:emote', onEmote);
      socket.off('room:confetti', onConfetti);
      socket.off('room:prank', onPrank);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room:closed', onClosed);
      socket.off('room:notice', onNotice);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [authLoading, code, refreshUser, showToast, syncRoom, userId, user?.isGuest]);

  // Let the last move animation finish before the settlement modal pops up
  useEffect(() => {
    if (room?.status !== 'finished') {
      setShowSettlement(false);
      return;
    }
    const id = setTimeout(() => setShowSettlement(true), 2600);
    return () => clearTimeout(id);
  }, [room?.status]);

  useEffect(() => {
    const theme = room?.tableTheme ?? null;
    setRoomThemeOverride(theme);
    return () => setRoomThemeOverride(null);
  }, [room?.tableTheme, setRoomThemeOverride]);

  // Starting uses quota; finishing can use a treat card and level-ups give items.
  useEffect(() => {
    if (room?.status === 'playing' || room?.status === 'finished') void refreshQuota();
  }, [room?.status, refreshQuota]);

  const mySeat = useMemo(() => room?.seats.find((s) => s.userId === user?.id) ?? null, [room, user]);

  const handleLeave = async () => {
    if (leaving.current) return;
    leaving.current = true;
    try {
      const socket = getSocket();
      await emitAck((cb) => socket.emit('room:leave', { code }, cb));
    } catch {
      // ignore
    }
    setStoredLastRoom(room?.status === 'playing' && mySeat ? code : null);
    if (navigation.state === 'blocked') navigation.proceed();
    else navigate('/', { replace: true });
  };

  const sendRoomCommand = async (fn: () => Promise<unknown>) => {
    sound.unlock();
    try {
      await fn();
    } catch (err) {
      if (err instanceof SocketAckError && err.code === 'QUOTA_EXCEEDED') {
        setMemberSheet({ reason: 'quota', message: err.message });
        return;
      }
      if (err instanceof SocketAckError && err.code === 'MEMBER_REQUIRED') {
        setMemberSheet({ reason: 'hard_bot', message: err.message });
        return;
      }
      showToast(err instanceof Error ? err.message : '操作失败');
    }
  };

  const sendGameAction = async (action: unknown) => {
    if (!room) return;
    sound.unlock();
    try {
      const socket = getSocket();
      await emitAck((cb) => socket.emit('game:action', { code: room.code, action }, cb));
    } catch (err) {
      showToast(err instanceof Error ? err.message : '操作失败');
      throw err;
    }
  };

  const guideKey = 'party-guide:' + userId + ':' + room?.gameType;
  useEffect(() => {
    if (!room) return;
    open((prev) => (prev === 'leave' ? 'leave' : null));
    setShopOpen(false);
    if (room.status !== 'waiting') {
      setMemberSheet(null);
      setBinding(false);
    }
    setPranks([]);
    setEmotes([]);
    setConfetti([]);
    setToast(null);
    if (room.status === 'playing') {
      rememberGame(room.gameType);
      if (room.party?.practice) rememberPracticeRoom(code, room.gameType);
      setCoach(!!room.party?.practice || localStorage.getItem(guideKey) !== 'seen');
    }
    if (room.status === 'finished') localStorage.setItem(guideKey, 'seen');
  }, [code, room?.gameType, room?.status, room?.party?.picking, guideKey]);
  useEffect(() => {
    if (!mySeat || room?.status !== 'playing') return;
    const warn = (e: BeforeUnloadEvent) => {
      if (leaving.current) return;
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [room?.status, mySeat?.seatIndex]);
  const toggle = () => {
    localStorage.setItem(guideKey, coaching ? 'seen' : 'show');
    setCoach(!coaching);
  };
  const toggleSound = () => {
    sound.setMuted(!muted);
    if (muted) sound.unlock();
    setMuted(!muted);
  };
  const act = async (action: PartyAction) => {
    sound.unlock();
    try {
      await emitAck((cb) => getSocket().emit('room:party', { code, action }, cb));
      return true;
    } catch (e) {
      showToast(e instanceof Error ? e.message : '操作未完成');
      return false;
    }
  };
  if (loading || authLoading) {
    return (
      <div className="app-shell flex items-center justify-center text-sm text-[#574C41]">
        <div className="flex flex-col items-center gap-3 px-4 text-center">
          <span className="on-table rounded-full px-4 py-2" role="status">
            {offline ? '网络不太稳，正在重新连接…' : `正在进入房间 #${code}...`}
          </span>
          {offline && (
            <button
              type="button"
              onClick={() => navigate('/')}
              className="rounded-xl bg-white border border-[#E7DFD1] text-[#2C241D] px-5 py-2.5 text-sm font-semibold"
            >
              返回首页
            </button>
          )}
        </div>
      </div>
    );
  }

  if (error || !room) {
    // A 教我玩 room closes when the learner leaves: say so, and offer another round of the same game.
    const practiced = practiceGameOf(code);
    const practicedName = practiced && GAME_CATALOG.find((g) => g.id === practiced)?.name;
    return (
      <div className="app-shell max-w-md mx-auto px-4 flex flex-col items-center justify-center text-center">
        <p className="text-base font-bold text-[#2C241D] mb-2">
          {practicedName ? `这局「${practicedName}」练习已经结束` : error ?? '房间不存在'}
        </p>
        <p className="text-xs text-[#786B5D] mb-5">
          {practicedName ? '练习局在你离开后会自动收起，可以马上再练一局。' : '请确认房间号是否正确，或返回大厅重新开房。'}
        </p>
        <div className="flex gap-2">
          {practiced && (
            <button
              type="button"
              onClick={() => navigate('/?game=' + practiced)}
              className="rounded-xl bg-[#D97706] text-white px-5 py-2.5 text-sm font-semibold fx-ripple"
            >
              再练一局
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('/')}
            className={
              practiced
                ? 'rounded-xl bg-white border border-[#E7DFD1] text-[#2C241D] px-5 py-2.5 text-sm font-semibold'
                : 'rounded-xl bg-[#D97706] text-white px-5 py-2.5 text-sm font-semibold fx-ripple'
            }
          >
            返回首页
          </button>
        </div>
      </div>
    );
  }

  const gameName = room.party?.picking ? '好友聚会' : GAME_CATALOG.find((g) => g.id === room.gameType)?.name;
  const awaySeats = room.seats.filter((s) => !s.isBot && !s.connected && s.userId !== userId);
  const rematch = () =>
    void sendRoomCommand(() => emitAck((cb) => getSocket().emit('room:rematch', { code }, cb)));
  const onEmote = (emoteId: string) =>
    void sendRoomCommand(() => emitAck((cb) => getSocket().emit('room:emote', { code, emoteId }, cb)));
  const prankApi: PrankApi = {
    room,
    meId: user?.id ?? null,
    prank: async (item, target, opts) => {
      sound.unlock();
      await emitAck((cb) => getSocket().emit('room:prank', { code: room.code, item, target, ...opts }, cb));
      if (!opts?.free) void refreshQuota();
    },
    notify: showToast,
    card: (id) => open({ player: id }),
  };
  const confettiFrom = (p: PrankBroadcast) => {
    const c: ConfettiBroadcast = {
      id: p.id,
      roomCode: p.roomCode,
      userId: '',
      nickname: p.fromSeat === p.toSeat ? p.fromName : `${p.fromName} 给 ${p.toName}`,
    };
    sound.playEmote();
    setConfetti((prev) => [...prev.slice(-2), c]);
    setTimeout(() => setConfetti((prev) => prev.filter((x) => x.id !== c.id)), 4000);
  };

  return (
    <PartyContext.Provider
      value={{
        room,
        me: mySeat,
        open: (next) => {
          if (!next && navigation.state === 'blocked') navigation.reset();
          open(next);
        },
        act,
        command: sendRoomCommand,
        notify: showToast,
      }}
    >
      <PrankContext.Provider value={prankApi}>
        <ReactionLayer />
        <div
          data-coaching={(coaching && room.status === 'playing') || undefined}
          data-club-game={room.gameType}
          className={`app-shell flex flex-col mx-auto px-2 pt-2.5 pb-4 ${
            // In a game, tablets and desktops get the full width; lobby pages stay phone-width.
            room.status !== 'waiting' ? 'max-w-lg md:max-w-[1680px] md:px-4' : 'party-room'
          }`}
        >
          <EmoteOverlay emotes={emotes} />
          <ConfettiOverlay bursts={confetti} />
          <ThrowLayer
            pranks={pranks}
            mySeatIndex={mySeat?.seatIndex ?? null}
            onConfetti={confettiFrom}
            onDone={(id) => setPranks((prev) => prev.filter((x) => x.id !== id))}
          />
          <ThrowTaps openShop={() => setShopOpen(true)} />
          {shopOpen && <ShopSheet onClose={() => setShopOpen(false)} />}

          {toast && !panel && (
            <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[290] rounded-2xl bg-[#2C241D] text-white text-xs font-medium px-4 py-2 shadow-lg">
              {toast}
            </div>
          )}

          <header className="room-bar">
            <button onClick={() => open('leave')} aria-label="离开房间">
              <ArrowLeft size={17} />
              离开
            </button>
            <b>
              {gameName}
              {room.status !== 'waiting' && ' · ' + room.code}
              {role === 'spectator' ? ' · 旁观' : ''}
            </b>
            {room.status !== 'waiting' && (
              <button aria-label="玩法指南" onClick={() => open('guide')}>
                <BookOpen size={17} />
              </button>
            )}
            {room.status !== 'waiting' && (
              <button aria-label="桌友互动" onClick={() => open('social')}>
                <Users size={17} />
              </button>
            )}
            {room.status === 'finished' && (
              <button aria-label="聚会战报" onClick={() => open('report')}>
                <Trophy size={17} />
              </button>
            )}
            {room.status === 'waiting' ? (
              <button onClick={() => open('more')}>
                <Ellipsis size={17} />
                更多
              </button>
            ) : (
              <>
                <button aria-label="商店" onClick={() => setShopOpen(true)}>
                  <ShoppingBag size={17} />
                </button>
                <button onClick={toggleSound} aria-pressed={!muted} aria-label="音效开关">
                  {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
                </button>
              </>
            )}
          </header>
          {offline && (
            <p
              role="status"
              className="mb-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-800"
            >
              连接断开了，正在重连… 牌局已经保存，不用担心。
            </p>
          )}

          {room.status === 'playing' && !offline && awaySeats.length > 0 && (
            <div
              role="status"
              className="mb-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-medium text-amber-900 [overflow-wrap:anywhere]"
            >
              {/* One line per state, so a big table that drops at once stays one or two lines. */}
              {[true, false].map((auto) => {
                const group = awaySeats.filter((s) => !!s.autoPlay === auto);
                if (!group.length) return null;
                const text = auto ? ' 掉线了，电脑正在代打，回来就能接着玩' : ' 掉线了，等一会儿还没回来，就由电脑先代打';
                const names = group.map((s) => s.nickname).join('、');
                return group.length <= 3 ? (
                  <p key={String(auto)}>
                    <b>{names}</b>
                    {text}
                  </p>
                ) : (
                  <details key={String(auto)}>
                    <summary className="cursor-pointer">
                      <b>{group.length} 位桌友</b>
                      {text}
                    </summary>
                    <p className="mt-1 text-amber-800">{names}</p>
                  </details>
                );
              })}
            </div>
          )}

          {room.status === 'waiting' ? (
            <Lobby membership={(reason) => setMemberSheet({ reason })} />
          ) : (
            room.game != null && (
              <>
                <Coach enabled={coaching} stop={toggle} />
                <Board
                  key={room.code + '-' + room.gameType}
                  room={room}
                  coaching={coaching && !!mySeat}
                  mySeatIndex={mySeat?.seatIndex ?? null}
                  onAction={sendGameAction}
                  onEmote={onEmote}
                  onError={showToast}
                  onLeave={() => open('leave')}
                  onRematch={rematch}
                />
              </>
            )
          )}
          <RoomDialogs
            panel={navigation.state === 'blocked' ? 'leave' : panel}
            leave={() => void handleLeave()}
            toast={toast}
            coaching={coaching}
            toggle={toggle}
            tools={{
              shop: () => setShopOpen(true),
              membership: () => setMemberSheet({ reason: 'info' }),
              muted,
              toggleSound,
            }}
          />
          <MembershipSheet
            open={memberSheet !== null && !binding}
            bind={() => setBinding(true)}
            reason={memberSheet?.reason ?? 'info'}
            message={memberSheet?.message}
            allowance={room.allowance}
            onClose={() => setMemberSheet(null)}
            onActivated={() => {
              void syncRoom();
              void refreshQuota();
            }}
          />

          {binding && <AuthModal open onClose={() => setBinding(false)} />}
          {room.status === 'finished' &&
            !isStoryGame(room.gameType) &&
            !['railway', 'avalon', 'citadels', 'arknova'].includes(room.gameType) &&
            room.result &&
            showSettlement && (
              <SettlementModal
                roomCode={room.code}
                result={room.result}
                isSpectator={role === 'spectator'}
                onRematch={rematch}
                onLeave={() => open('leave')}
              />
            )}
        </div>
      </PrankContext.Provider>
    </PartyContext.Provider>
  );
}
