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
    transports: ['websocket', 'polling'],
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

function formatConnectError(err: Error): string {
  if (err.message === 'UNAUTHORIZED') {
    return '身份校验失败，请刷新页面重试';
  }
  if (err.message === 'TOO_MANY') {
    return '连接太频繁，或同时打开的页面太多，请稍后再试';
  }
  return '无法连接游戏服务器，请检查服务是否正常运行';
}

export function ensureConnected(socket: GameSocket, timeoutMs = 5000): Promise<void> {
  if (socket.connected) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('连接服务器超时，请检查服务是否正常运行'));
    }, timeoutMs);

    const onConnect = () => {
      cleanup();
      resolve();
    };
    const onError = (err: Error) => {
      cleanup();
      reject(new Error(formatConnectError(err)));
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

export function emitAck<T = unknown>(
  fn: (cb: (ack: { ok: boolean; data?: T; error?: string; code?: string }) => void) => void,
  timeoutMs = 6000,
): Promise<T> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const socket = socketInstance;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('连接服务器超时，请检查服务是否正常运行'));
    }, timeoutMs);

    const onConnectError = (err: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(formatConnectError(err)));
    };

    const cleanup = () => {
      clearTimeout(timer);
      socket?.off('connect_error', onConnectError);
    };

    socket?.on('connect_error', onConnectError);

    fn((ack) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (ack.ok) {
        resolve(ack.data as T);
      } else {
        reject(new SocketAckError(ack.error ?? '操作失败', ack.code));
      }
    });
  });
}
