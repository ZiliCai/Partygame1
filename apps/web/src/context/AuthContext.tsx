import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  DEFAULT_FREE_DAILY_FRIEND_MATCHES,
  isSupporter,
  type DailyFriendQuota,
  type GameType,
  type TableThemeId,
  type UserProfile,
} from '@partygame/shared';
import {
  api,
  clearPendingInvite,
  getPendingInvite,
  getStoredToken,
  isAuthRejected,
  isInviteRequired,
  setStoredLastRoom,
  setStoredToken,
  type ProfileUpdate,
} from '../lib/api';
import { resetSocket } from '../lib/socket';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  ensureAuth: () => Promise<UserProfile>;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string, nickname?: string) => Promise<void>;
  updateProfile: (updates: ProfileUpdate) => Promise<void>;
  tryMembership: () => Promise<void>;
  redeemCode: (code: string) => Promise<void>;
  /** Spends coins on one pack of an item; throws with the reason when it can't. */
  buyItem: (itemId: string) => Promise<void>;
  /** Buys a voice pack (and starts using it), or switches which one quick phrases are spoken in. */
  buyVoicePack: (packId: string) => Promise<void>;
  chooseVoicePack: (packId: string | null) => Promise<void>;
  /** Games hidden from lobby and blocked on room creation. */
  disabledGames: GameType[];
  /** Daily free multi-human matches allowed per non-member host (0 = unlimited). */
  freeDailyFriendMatches: number;
  /** Whether hard bots require at least one seated member. */
  hardBotMembersOnly: boolean;
  /** Current user's daily friend match quota usage. */
  friendQuota: DailyFriendQuota | null;
  refreshQuota: () => Promise<void>;
  /** Temporary theme shared by a seated member while inside a room. */
  setRoomThemeOverride: (theme: TableThemeId | null) => void;
  /** Signs out on this device. On an open site a fresh guest takes over. */
  logout: () => Promise<void>;
  /** Invite-only site and this device is not in yet: show the gate instead of the pages. */
  needsInvite: boolean;
  inviteRequired:boolean;
  /** Why the last invite code was turned down, for the gate. */
  inviteError: string | null;
  enterWithInvite: (code: string) => Promise<void>;
  deleteAccount: (password?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [inviteRequired,setInviteRequired]=useState(false);
  const [needsInvite, setNeedsInvite] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [disabledGames, setDisabledGames] = useState<GameType[]>([]);
  const [freeDailyFriendMatches, setFreeDailyFriendMatches] = useState<number>(DEFAULT_FREE_DAILY_FRIEND_MATCHES);
  const [hardBotMembersOnly, setHardBotMembersOnly] = useState<boolean>(true);
  const [friendQuota, setFriendQuota] = useState<DailyFriendQuota | null>(null);
  const [roomThemeOverride, setRoomThemeOverride] = useState<TableThemeId | null>(null);

  useEffect(() => {
    api
      .getConfig()
      .then((cfg) => {
        setInviteRequired(cfg.inviteRequired);
        if (Array.isArray(cfg.disabledGames)) setDisabledGames(cfg.disabledGames);
        if (typeof cfg.freeDailyFriendMatches === 'number') setFreeDailyFriendMatches(cfg.freeDailyFriendMatches);
        if (typeof cfg.hardBotMembersOnly === 'boolean') setHardBotMembersOnly(cfg.hardBotMembersOnly);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const ownTheme: TableThemeId = user && isSupporter(user) && user.tableTheme ? user.tableTheme : 'classic';
    document.documentElement.dataset.theme = roomThemeOverride ?? ownTheme;
  }, [user, roomThemeOverride]);

  // Strict Mode mounts effects twice. A one-use invitation must produce one guest and one token.
  const creating=React.useRef<ReturnType<typeof api.createGuest>|null>(null);
  /** Creates a guest, spending the invite code from the link if there is one. */
  const newGuest = useCallback(async (code?: string): Promise<UserProfile> => {
    const invite = code ?? getPendingInvite();
    try {
      const guest = await (creating.current??=api.createGuest(invite).finally(()=>{creating.current=null;}));
      setStoredToken(guest.token);
      clearPendingInvite();
      resetSocket();
      setNeedsInvite(false);
      setInviteError(null);
      setUser(guest.user);
      setFriendQuota(guest.quota??{used:0,limit:DEFAULT_FREE_DAILY_FRIEND_MATCHES});
      return guest.user;
    } catch (err) {
      if (isInviteRequired(err)) {
        clearPendingInvite();
        setNeedsInvite(true);
        setInviteError(invite && err instanceof Error ? err.message : null);
        setUser(null);
        setFriendQuota(null);
      }
      throw err;
    }
  }, []);

  const bootstrap = useCallback(async () => {
    setLoading(true);
    // Keep the saved identity through outages: only a 401 means the session is really gone.
    // Network errors / 5xx (server restarting, deploys) are retried instead of minting a new guest.
    for (let attempt = 0; ; attempt++) {
      try {
        const token = getStoredToken();
        if (token) {
          try {
            const res = await api.me();
            clearPendingInvite();
            setUser(res.user);
            if (res.quota) setFriendQuota(res.quota);
            return;
          } catch (err) {
            if (!isAuthRejected(err)) throw err;
            setStoredToken(null);
          }
        }
        await newGuest();
        return;
      } catch (err) {
        if (isInviteRequired(err)) return;
        await new Promise((r) => setTimeout(r, Math.min(8000, 1000 * 2 ** Math.min(attempt, 3))));
      } finally {
        setLoading(false);
      }
    }
  }, [newGuest]);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  const ensureAuth = useCallback(async (): Promise<UserProfile> => {
    if (user && getStoredToken()) return user;
    const token = getStoredToken();
    if (token) {
      try {
        const res = await api.me();
        setUser(res.user);
        if (res.quota) setFriendQuota(res.quota);
        return res.user;
      } catch (err) {
        // Server unreachable: keep the identity and let the caller retry
        if (!isAuthRejected(err)) throw err;
        setStoredToken(null);
      }
    }
    return newGuest();
  }, [newGuest, user]);

  const refreshQuota = useCallback(async () => {
    try {
      const res = await api.me();
      setUser(res.user);
      if (res.quota) setFriendQuota(res.quota);
    } catch {
      // ignore transient errors
    }
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const res = await api.login({ username, password });
    clearPendingInvite();
    setStoredToken(res.token);
    resetSocket();
    setNeedsInvite(false);
    setUser(res.user);
    void refreshQuota();
  }, [refreshQuota]);

  const register = useCallback(async (username: string, password: string, nickname?: string) => {
    const res = await api.register({ username, password, nickname });
    clearPendingInvite();
    setStoredToken(res.token);
    resetSocket();
    setUser(res.user);
  }, []);

  const updateProfile = useCallback(async (updates: ProfileUpdate) => {
    const res = await api.updateProfile(updates);
    setUser(res.user);
  }, []);

  const tryMembership = useCallback(async () => {
    const res = await api.trial();
    setUser(res.user);
    void refreshQuota();
  }, [refreshQuota]);

  const redeemCode = useCallback(async (code: string) => {
    const res = await api.redeemCode(code);
    setUser(res.user);
    if (res.quota) setFriendQuota(res.quota);
  }, []);

  const buyItem = useCallback(async (itemId: string) => {
    const res = await api.buyItem(itemId);
    setUser(res.user);
  }, []);

  const buyVoicePack = useCallback(async (packId: string) => {
    const res = await api.buyVoicePack(packId);
    setUser(res.user);
  }, []);

  const chooseVoicePack = useCallback(async (packId: string | null) => {
    const res = await api.chooseVoicePack(packId);
    setUser(res.user);
  }, []);

  /** After this device's identity is gone: become a new guest, or land on the invite gate. */
  const startOver = useCallback(async () => {
    setStoredToken(null);
    setStoredLastRoom(null);
    resetSocket();
    try {
      await newGuest();
    } catch (err) {
      if (!isInviteRequired(err)) throw err;
    }
  }, [newGuest]);

  const logout = useCallback(async () => {
    // Offline is fine: the token is forgotten here either way.
    await api.logout().catch(() => {});
    await startOver();
  }, [startOver]);

  const deleteAccount = useCallback(
    async (password?: string) => {
      await api.deleteAccount(password);
      await startOver();
    },
    [startOver],
  );

  const enterWithInvite = useCallback(
    async (code: string) => {
      await newGuest(code);
    },
    [newGuest],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        refreshUser: bootstrap,
        ensureAuth,
        login,
        register,
        updateProfile,
        tryMembership,
        redeemCode,
        disabledGames,
        freeDailyFriendMatches,
        hardBotMembersOnly,
        friendQuota,
        refreshQuota,
        buyItem,
        buyVoicePack,
        chooseVoicePack,
        setRoomThemeOverride,
        logout,
        needsInvite,
        inviteRequired,
        inviteError,
        enterWithInvite,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
