import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { isSupporter, normalizeRoomCode, type GameType } from '@partygame/shared';
import { InviteError, RedeemError, ShopError, type AppDatabase } from '../db/database.js';
import type { Limits } from '../lib/rateLimit.js';
import type { RoomManager } from '../rooms/roomManager.js';

export function extractBearerToken(req: FastifyRequest): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  return auth.slice('Bearer '.length).trim() || null;
}

export interface ApiOptions {
  limits: Limits;
  /** When on, new guests and accounts need an invite code. */
  inviteRequired: boolean;
  /** Games hidden from lobby and blocked from room creation. */
  disabledGames: GameType[];
  /** Free daily multi-human matches per host (0 disables the quota). */
  freeDailyFriendMatches: number;
  /** Whether hard bots require host membership. */
  hardBotMembersOnly: boolean;
}

const TOO_MANY = '操作太频繁了，请稍后再试';

function bodyOf(req: FastifyRequest): Record<string, unknown> {
  const b = req.body;
  return b && typeof b === 'object' && !Array.isArray(b) ? (b as Record<string, unknown>) : {};
}

export function registerApiRoutes(
  app: FastifyInstance,
  db: AppDatabase,
  roomManager: RoomManager,
  { limits, inviteRequired, disabledGames, freeDailyFriendMatches, hardBotMembersOnly }: ApiOptions,
): void {
  const tooMany = (reply: FastifyReply) => reply.code(429).send({ error: TOO_MANY });

  app.addHook('onRequest', async (req, reply) => {
    if (!req.url.startsWith('/api/') || req.url === '/api/health') return;
    reply.header('Cache-Control', 'no-store');
    if (!limits.api.hit(req.ip)) return tooMany(reply);
  });

  app.get('/api/health', async () => {
    db.ping();
    return { ok: true, service: 'partygame', time: Date.now() };
  });

  app.get('/api/config', async () => ({
    inviteRequired,
    disabledGames,
    freeDailyFriendMatches,
    hardBotMembersOnly,
  }));

  const sendInviteError = (reply: FastifyReply, req: FastifyRequest, message: string) => {
    limits.inviteMiss.hit(req.ip);
    return reply.code(403).send({ error: message, code: 'INVITE_REQUIRED' });
  };

  app.post('/api/auth/guest', async (req, reply) => {
    const body = bodyOf(req);
    if (inviteRequired) {
      if (!body.invite) return reply.code(403).send({ error: '需要邀请码才能进来', code: 'INVITE_REQUIRED' });
      if (limits.inviteMiss.blocked(req.ip)) return tooMany(reply);
    }
    if (!limits.guest.hit(req.ip)) return tooMany(reply);
    try {
      const guest=db.createGuest(body.nickname, body.avatarId, inviteRequired ? { code: body.invite } : undefined);
      return {...guest,quota:roomManager.profileQuota(guest.user.id)};
    } catch (err) {
      if (err instanceof InviteError) return sendInviteError(reply, req, err.message);
      return reply.code(400).send({ error: err instanceof Error ? err.message : '创建游客失败' });
    }
  });

  app.post('/api/auth/register', async (req, reply) => {
    const body = bodyOf(req);
    if (!body.username || !body.password) {
      return reply.code(400).send({ error: '请填写用户名和密码' });
    }
    if (inviteRequired && limits.inviteMiss.blocked(req.ip)) return tooMany(reply);
    if (!limits.register.hit(req.ip)) return tooMany(reply);
    const existingUser = db.getUserByToken(extractBearerToken(req));
    try {
      const result = await db.registerUser({
        username: body.username,
        password: body.password,
        nickname: body.nickname,
        upgradeGuestUserId: existingUser?.isGuest ? existingUser.id : undefined,
        invite: inviteRequired ? { code: body.invite } : undefined,
      });
      return result;
    } catch (err) {
      if (err instanceof InviteError) return sendInviteError(reply, req, err.message);
      return reply.code(400).send({ error: err instanceof Error ? err.message : '注册失败' });
    }
  });

  app.post('/api/auth/login', async (req, reply) => {
    const body = bodyOf(req);
    if (typeof body.username !== 'string' || typeof body.password !== 'string' || !body.username || !body.password) {
      return reply.code(400).send({ error: '请填写用户名和密码' });
    }
    const account = body.username.trim().toLowerCase().slice(0, 64);
    const pair = `${req.ip}|${account}`;
    // Counted before the (async) check, so parallel guesses cannot slip past the limit.
    if (!limits.login.hit(req.ip) || !limits.loginFail.hit(pair) || !limits.loginFailAccount.hit(account)) {
      return tooMany(reply);
    }
    try {
      const result = await db.loginUser(account, body.password);
      limits.loginFail.reset(pair);
      return result;
    } catch (err) {
      return reply.code(401).send({ error: err instanceof Error ? err.message : '登录失败' });
    }
  });

  app.post('/api/auth/logout', async (req) => {
    const token = extractBearerToken(req);
    if (token) {
      db.deleteSession(token);
      roomManager.dropSessions((t) => t === token);
    }
    return { ok: true };
  });

  app.get('/api/auth/me', async (req, reply) => {
    const token = extractBearerToken(req);
    const user = db.getUserByToken(token);
    if (!user) {
      return reply.code(401).send({ error: '未登录或会话已过期' });
    }
    return {
      user,
      quota: roomManager.profileQuota(user.id),
    };
  });

  app.post('/api/account/password', async (req, reply) => {
    const token = extractBearerToken(req);
    const user = db.getUserByToken(token);
    if (!user || user.isGuest) return reply.code(401).send({ error: '请先登录账号' });
    const body = bodyOf(req);
    const key = `pw|${user.id}`;
    if (!limits.loginFail.hit(key)) return tooMany(reply);
    if (!(await db.checkUserPassword(user.id, body.oldPassword))) {
      return reply.code(400).send({ error: '原密码不对' });
    }
    try {
      await db.setPassword(user.id, body.newPassword, token);
    } catch (err) {
      return reply.code(400).send({ error: err instanceof Error ? err.message : '修改失败' });
    }
    limits.loginFail.reset(key);
    roomManager.dropSessions((t, id) => id === user.id && t !== token);
    return { ok: true };
  });

  app.post('/api/account/delete', async (req, reply) => {
    const token = extractBearerToken(req);
    const user = db.getUserByToken(token);
    if (!user) return reply.code(401).send({ error: '未登录' });
    if (!user.isGuest) {
      const key = `pw|${user.id}`;
      if (!limits.loginFail.hit(key)) return tooMany(reply);
      if (!(await db.checkUserPassword(user.id, bodyOf(req).password))) {
        return reply.code(400).send({ error: '密码不对' });
      }
    }
    db.deleteUser(user.id);
    roomManager.forgetUser(user.id);
    return { ok: true };
  });

  app.post('/api/account/trial', async (req,reply)=>{
    const user=db.getUserByToken(extractBearerToken(req));
    if(!user) return reply.code(401).send({error:'未登录'});
    try{
      const updated=db.tryMembership(user.id);
      roomManager.syncUserInRooms(user.id);
      return {user:updated};
    }catch(err){ return reply.code(400).send({error:err instanceof Error?err.message:'暂时无法体验'}); }
  });

  // The host can attach a known, unspent site code. Never mint one or reveal stored codes here.
  app.post('/api/rooms/invite', async(req,reply)=>{
    const user=db.getUserByToken(extractBearerToken(req));
    if(!user) return reply.code(401).send({error:'未登录'});
    if(limits.inviteMiss.blocked(req.ip)) return tooMany(reply);
    const body=bodyOf(req);
    const room=roomManager.getRoomSummary(normalizeRoomCode(body.code),user.id);
    if(!room?.seats.some(s=>s.userId===user.id && s.isHost && s.connected)) return reply.code(403).send({error:'请房主分享含邀请码的链接'});
    if(!db.inviteUsable(body.invite)){
      limits.inviteMiss.hit(req.ip);
      return reply.code(400).send({error:'邀请码无效、已用完或过期'});
    }
    return {ok:true};
  });

  app.post('/api/account/redeem', async (req, reply) => {
    const token = extractBearerToken(req);
    const user = db.getUserByToken(token);
    if (!user) return reply.code(401).send({ error: '未登录' });
    if (limits.redeemMiss.blocked(req.ip) || limits.redeemMiss.blocked(user.id)) {
      return tooMany(reply);
    }
    try {
      const updated = db.redeemCode(user.id, bodyOf(req).code);
      roomManager.syncUserInRooms(user.id);
      return {
        user: updated,
        quota: roomManager.profileQuota(user.id),
      };
    } catch (err) {
      if (err instanceof RedeemError) {
        limits.redeemMiss.hit(req.ip);
        limits.redeemMiss.hit(user.id);
        return reply.code(400).send({ error: err.message });
      }
      return reply.code(400).send({ error: '兑换失败，请重试' });
    }
  });

  app.post('/api/shop/buy', async (req, reply) => {
    const user = db.getUserByToken(extractBearerToken(req));
    if (!user) return reply.code(401).send({ error: '未登录' });
    try {
      return { user: db.buyItem(user.id, bodyOf(req).itemId) };
    } catch (err) {
      if (err instanceof ShopError) return reply.code(400).send({ error: err.message });
      throw err;
    }
  });

  app.post('/api/shop/voice', async (req, reply) => {
    const user = db.getUserByToken(extractBearerToken(req));
    if (!user) return reply.code(401).send({ error: '未登录' });
    try {
      return { user: db.buyVoicePack(user.id, bodyOf(req).packId) };
    } catch (err) {
      if (err instanceof ShopError) return reply.code(400).send({ error: err.message });
      throw err;
    }
  });

  app.post('/api/voice/use', async (req, reply) => {
    const user = db.getUserByToken(extractBearerToken(req));
    if (!user) return reply.code(401).send({ error: '未登录' });
    try {
      return { user: db.setVoicePack(user.id, bodyOf(req).packId ?? null) };
    } catch (err) {
      if (err instanceof ShopError) return reply.code(400).send({ error: err.message });
      throw err;
    }
  });

  app.patch('/api/profile', async (req, reply) => {
    const token = extractBearerToken(req);
    const user = db.getUserByToken(token);
    if (!user) {
      return reply.code(401).send({ error: '未登录' });
    }
    const body = bodyOf(req);
    try {
      const updated = db.updateProfile(user.id, {
        nickname: body.nickname,
        avatarId: body.avatarId,
        tableTheme: body.tableTheme,
        titleId: body.titleId,
        frameId: body.frameId,
        leaderboardHidden: body.leaderboardHidden,
        hideAwards: body.hideAwards,
        entrance: body.entrance,
      });
      roomManager.syncUserInRooms(user.id);
      return { user: updated };
    } catch (err) {
      return reply.code(400).send({ error: err instanceof Error ? err.message : '保存失败' });
    }
  });

  app.get('/api/profile/stats', async (req, reply) => {
    const token = extractBearerToken(req);
    const user = db.getUserByToken(token);
    if (!user) {
      return reply.code(401).send({ error: '未登录' });
    }
    return { stats: db.getUserStats(user.id) };
  });

  app.get('/api/profile/matches', async (req, reply) => {
    const user = db.getUserByToken(extractBearerToken(req));
    if (!user) return reply.code(401).send({ error: '未登录' });
    const q = req.query as { before?: string; limit?: string };
    const before = Number(q.before);
    const limit = Math.min(50, Math.max(1, Math.floor(Number(q.limit)) || 20));
    return db.getMatchHistory(user.id, Number.isFinite(before) && before > 0 ? before : undefined, limit);
  });

  app.get('/api/profile/trend', async (req, reply) => {
    const user = db.getUserByToken(extractBearerToken(req));
    if (!user) return reply.code(401).send({ error: '未登录' });
    if (!isSupporter(user)) return reply.code(403).send({ error: '桌友会员可以看战绩走势', code: 'MEMBERS_ONLY' });
    return { trend: db.getPlayTrend(user.id) };
  });

  app.get('/api/leaderboard', async (req, reply) => {
    const user = db.getUserByToken(extractBearerToken(req));
    if (!user) return reply.code(401).send({ error: '未登录' });
    return { board: db.getWeeklyLeaderboard(user.id) };
  });

  app.get('/api/rooms/mine', async (req, reply) => {
    const user = db.getUserByToken(extractBearerToken(req));
    if (!user) return reply.code(401).send({ error: '未登录' });
    return { tables: roomManager.openTablesOf(user.id) };
  });

  app.get('/api/rooms/:code', async (req, reply) => {
    const params = req.params as { code: string };
    const user = db.getUserByToken(extractBearerToken(req));
    if (!user) return reply.code(401).send({ error: '未登录' });
    if (roomManager.tooManyMisses(user.id)) {
      return reply.code(429).send({ error: '尝试次数过多，请稍后再试' });
    }
    const room = roomManager.getRoomSummary(normalizeRoomCode(params.code), user.id);
    if (!room) {
      roomManager.recordMiss(user.id);
      return reply.code(404).send({ error: '房间不存在' });
    }
    return { room };
  });
}
