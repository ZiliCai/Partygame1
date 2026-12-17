import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@partygame/shared';
import { getStoredToken } from './api';

export type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socketInstance: GameSocket | null = null;
let connectedToken: string | null = null;

export function getSocket(): GameSocket {
  const token = getStoredToken();
  if (socketInstance && connectedToken === token) {
    return socketInstance;
  }

  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }

  connectedToken = token;
  socketInstance = io({
    autoConnect: true,
    auth: { token },
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 600,
    reconnectionDelayMax: 4000,
    // A handshake can hang for good on a bad mobile network; the default waits 20 s before the next try.
    timeout: 8000,
    transports: ['websocket', 'polling'],
    // Without this the list is only a preference: networks that block WebSocket would never reach polling.
    tryAllTransports: true,
  });

  // Turned away for connecting too often: socket.io treats that as final, so try again a little later.
  const socket = socketInstance;
  socket.on('connect_error', (err) => {
    if (err.message !== 'TOO_MANY' || socket.active) return;
    setTimeout(() => {
      if (socket === socketInstance && !socket.connected) socket.connect();
    }, 5000);
  });

  return socketInstance;
}

export function resetSocket(): void {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
    connectedToken = null;
  }
}

/** The server could not be reached or did not answer. It may still work once the connection is back. */
export class ConnectionError extends Error {}

const UNREACHABLE = '网络不太稳，没连上服务器，请稍后再试';

function connectFailure(err: Error): Error {
  if (err.message === 'UNAUTHORIZED') return new Error('身份校验失败，请刷新页面重试');
  if (err.message === 'TOO_MANY') return new ConnectionError('连接太频繁，或同时打开的页面太多，请稍后再试');
  return new ConnectionError(UNREACHABLE);
}

export function ensureConnected(socket: GameSocket, timeoutMs = 5000): Promise<void> {
  if (socket.connected) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new ConnectionError(UNREACHABLE));
    }, timeoutMs);

    const onConnect = () => {
      cleanup();
      resolve();
    };
    const onError = (err: Error) => {
      cleanup();
      reject(connectFailure(err));
    };
    const cleanup = () => {
      clearTimeout(timer);
      socket.off('connect', onConnect);
      socket.off('connect_error', onError);
    };

    socket.on('connect', onConnect);
    socket.on('connect_error', onError);
    if (!socket.active) {
      socket.connect();
    }
  });
}

export class SocketAckError extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}

/**
 * Sends one request and waits for the answer. Once this has reported a failure the request is never sent
 * later: the player has moved on, and a move replayed after reconnecting would come as a surprise.
 */
export function emitAck<T = unknown>(
  fn: (cb: (ack: { ok: boolean; data?: T; error?: string; code?: string }) => void) => void,
  timeoutMs = 6000,
): Promise<T> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const socket = getSocket();
    const wasConnected = socket.connected;
    const engine = socket.io.engine;

    const timer = setTimeout(() => {
      if (settled) return;
      fail(new ConnectionError(UNREACHABLE));
      // Sent on an open connection and never answered: it is dead (typical after a phone wakes up).
      // Drop it now; waiting for the heartbeat to notice takes up to 45 seconds.
      if (wasConnected && socket.connected && socket.io.engine === engine) engine.close();
    }, timeoutMs);

    const onConnectError = (err: Error) => {
      if (!settled) fail(connectFailure(err));
    };

    const cleanup = () => {
      settled = true;
      clearTimeout(timer);
      socket.off('connect_error', onConnectError);
    };

    const fail = (err: Error) => {
      cleanup();
      socket.sendBuffer = socket.sendBuffer.filter((packet) => !queued.includes(packet));
      reject(err);
    };

    socket.on('connect_error', onConnectError);

    const before = socket.sendBuffer.length;
    fn((ack) => {
      if (settled) return;
      cleanup();
      if (ack.ok) {
        resolve(ack.data as T);
      } else {
        reject(new SocketAckError(ack.error ?? '操作失败', ack.code));
      }
    });
    const queued = socket.sendBuffer.slice(before);
  });
}
