import type {
  DailyFriendQuota,
  GameType,
  MatchHistoryPage,
  OpenTable,
  PlayTrend,
  RoomState,
  TableThemeId,
  UserProfile,
  UserStats,
  WeeklyLeaderboard,
} from '@partygame/shared';

export interface ProfileUpdate {
  nickname?: string;
  avatarId?: string;
  tableTheme?: TableThemeId;
  titleId?: string | null;
  frameId?: string | null;
  leaderboardHidden?: boolean;
  hideAwards?: boolean;
  entrance?: boolean;
}

const TOKEN_KEY = 'partygame_session_token';
const LAST_ROOM_KEY = 'partygame_last_room';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function getStoredLastRoom(): string | null {
  return localStorage.getItem(LAST_ROOM_KEY);
}

export function setStoredLastRoom(code: string | null): void {
  if (code) localStorage.setItem(LAST_ROOM_KEY, code);
  else localStorage.removeItem(LAST_ROOM_KEY);
}

/** An HTTP error from our API; `status` is 0 when the server could not be reached. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** Machine-readable reason, when the server gives one. */
    readonly code?: string,
  ) {
    super(message);
  }
}

/** True when the site is invite-only and this device has not been let in yet. */
export function isInviteRequired(err: unknown): boolean {
  return err instanceof ApiError && err.code === 'INVITE_REQUIRED';
}

const INVITE_KEY = 'partygame_invite';

/** Takes `?invite=XXXX` off the address bar and keeps it for this tab until it has been used. */
export function captureInviteFromUrl(): void {
  const url = new URL(window.location.href);
  const fragment = new URLSearchParams(url.hash.slice(1));
  const code = fragment.get('invite') ?? url.searchParams.get('invite');
  if(fragment.has('invite')){fragment.delete('invite');url.hash=fragment.toString();}
  if (code === null) return;
  try {
    sessionStorage.setItem(INVITE_KEY, code.slice(0, 64));
  } catch {
    // Private mode without storage: the code can still be typed in
  }
  url.searchParams.delete('invite');
  window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
}

export function getPendingInvite(): string | undefined {
  try {
    return sessionStorage.getItem(INVITE_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

export function clearPendingInvite(): void {
  try {
    sessionStorage.removeItem(INVITE_KEY);
  } catch {
    // ignore
  }
}

/** True only when the server says the session is no longer valid. */
export function isAuthRejected(err: unknown): boolean {
  return err instanceof ApiError && err.status === 401;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let res: Response;
  try {
    res = await fetch(path, { ...init, headers });
  } catch {
    throw new ApiError('无法连接游戏服务器', 0);
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: string; code?: string };
  if (!res.ok) {
    throw new ApiError(data.error ?? `请求失败 (${res.status})`, res.status, data.code);
  }
  return data;
}

export const api = {
  getConfig() {
    return request<{
      inviteRequired: boolean;
      disabledGames?: GameType[];
      freeDailyFriendMatches?: number;
      hardBotMembersOnly?: boolean;
    }>('/api/config');
  },
  createGuest(invite?: string) {
    return request<{ token: string; user: UserProfile; quota?:DailyFriendQuota }>('/api/auth/guest', {
      method: 'POST',
      body: JSON.stringify({ invite }),
    });
  },
  register(payload: { username: string; password: string; nickname?: string }) {
    return request<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  login(payload: { username: string; password: string }) {
    return request<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  logout() {
    return request<{ ok: true }>('/api/auth/logout', { method: 'POST', body: '{}' });
  },
  changePassword(oldPassword: string, newPassword: string) {
    return request<{ ok: true }>('/api/account/password', {
      method: 'POST',
      body: JSON.stringify({ oldPassword, newPassword }),
    });
  },
  deleteAccount(password?: string) {
    return request<{ ok: true }>('/api/account/delete', { method: 'POST', body: JSON.stringify({ password }) });
  },
  buyItem(itemId: string) {
    return request<{ user: UserProfile }>('/api/shop/buy', { method: 'POST', body: JSON.stringify({ itemId }) });
  },
  buyVoicePack(packId: string) {
    return request<{ user: UserProfile }>('/api/shop/voice', { method: 'POST', body: JSON.stringify({ packId }) });
  },
  chooseVoicePack(packId: string | null) {
    return request<{ user: UserProfile }>('/api/voice/use', { method: 'POST', body: JSON.stringify({ packId }) });
  },
  redeemCode(code: string) {
    return request<{ user: UserProfile; quota?: DailyFriendQuota }>('/api/account/redeem', {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
  },
  me() {
    return request<{ user: UserProfile; quota?: DailyFriendQuota }>('/api/auth/me');
  },
  updateProfile(payload: ProfileUpdate) {
    return request<{ user: UserProfile }>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  getStats() {
    return request<{ stats: UserStats }>('/api/profile/stats');
  },
  getMatches(before?: number) {
    return request<MatchHistoryPage>('/api/profile/matches' + (before ? '?before=' + before : ''));
  },
  getTrend() {
    return request<{ trend: PlayTrend }>('/api/profile/trend');
  },
  trial(){
    return request<{user:UserProfile}>('/api/account/trial',{method:'POST',body:'{}'});
  },
  checkInvite(code:string,invite:string){
    return request<{ok:true}>('/api/rooms/invite',{method:'POST',body:JSON.stringify({code,invite})});
  },
  getLeaderboard() {
    return request<{ board: WeeklyLeaderboard }>('/api/leaderboard');
  },
  getMyTables() {
    return request<{ tables: OpenTable[] }>('/api/rooms/mine');
  },
  getRoom(code: string) {
    return request<{ room: RoomState }>(`/api/rooms/${encodeURIComponent(code)}`);
  },
};
