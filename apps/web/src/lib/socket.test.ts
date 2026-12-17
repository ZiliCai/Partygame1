import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Listener = (...args: any[]) => void;

/** Just enough of a socket.io client: packets wait in `sendBuffer` until connected, like the real one. */
class FakeSocket {
  connected = true;
  active = true;
  sendBuffer: unknown[] = [];
  sent: unknown[][] = [];
  engine = { close: vi.fn() };
  io = { engine: this.engine };
  connect = vi.fn();
  private listeners = new Map<string, Listener[]>();
  on(event: string, fn: Listener) {
    this.listeners.set(event, [...(this.listeners.get(event) ?? []), fn]);
  }
  off(event: string, fn: Listener) {
    this.listeners.set(event, (this.listeners.get(event) ?? []).filter((x) => x !== fn));
  }
  fire(event: string, ...args: unknown[]) {
    for (const fn of this.listeners.get(event) ?? []) fn(...args);
  }
  emit(...packet: unknown[]) {
    (this.connected ? this.sent : this.sendBuffer).push(packet);
  }
  reconnect() {
    this.connected = true;
    this.sent.push(...(this.sendBuffer as unknown[][]));
    this.sendBuffer = [];
  }
}

let fake: FakeSocket;
const options = vi.fn();
vi.mock('socket.io-client', () => ({
  io: (opts: unknown) => {
    options(opts);
    return fake;
  },
}));

describe('emitAck', () => {
  let lib: typeof import('./socket');
  const request = (timeoutMs?: number) =>
    lib.emitAck((cb) => lib.getSocket().emit('room:ready', { code: 'ABCDEF', ready: true }, cb as never), timeoutMs);

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.stubGlobal('localStorage', { getItem: () => 'token', setItem: () => {}, removeItem: () => {} });
    vi.resetModules();
    fake = new FakeSocket();
    lib = await import('./socket');
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('falls back to polling where WebSocket is blocked', () => {
    lib.getSocket();
    expect(options).toHaveBeenLastCalledWith(
      expect.objectContaining({ transports: ['websocket', 'polling'], tryAllTransports: true }),
    );
  });

  it('never sends a request later once it was reported as failed', async () => {
    fake.connected = false;
    fake.sendBuffer = [['someone else’s packet']];
    const result = expect(request()).rejects.toBeInstanceOf(lib.ConnectionError);
    expect(fake.sendBuffer).toHaveLength(2);
    fake.fire('connect_error', new Error('websocket error'));
    await result;
    fake.reconnect();
    expect(fake.sent).toEqual([['someone else’s packet']]);
  });

  it('still delivers a request that waited out a short gap', async () => {
    fake.connected = false;
    const result = request();
    fake.reconnect();
    (fake.sent[0].at(-1) as Listener)({ ok: true, data: 1 });
    await expect(result).resolves.toBe(1);
  });

  it('drops a connection that swallowed a request', async () => {
    const result = expect(request(3500)).rejects.toBeInstanceOf(lib.ConnectionError);
    await vi.advanceTimersByTimeAsync(3500);
    await result;
    expect(fake.engine.close).toHaveBeenCalledOnce();
  });

  it('leaves a connection alone that only just opened', async () => {
    fake.connected = false;
    const result = expect(request()).rejects.toBeInstanceOf(lib.ConnectionError);
    await vi.advanceTimersByTimeAsync(5900);
    fake.reconnect();
    await vi.advanceTimersByTimeAsync(100);
    await result;
    expect(fake.engine.close).not.toHaveBeenCalled();
  });

  it('keeps refusals by the server apart from network trouble', async () => {
    const result = request();
    (fake.sent[0].at(-1) as Listener)({ ok: false, error: '房间不存在或已解散' });
    await expect(result).rejects.toBeInstanceOf(lib.SocketAckError);
  });

  it('tries again later after being turned away for connecting too often', async () => {
    lib.getSocket();
    fake.connected = false;
    fake.active = false;
    fake.fire('connect_error', new Error('TOO_MANY'));
    await vi.advanceTimersByTimeAsync(5000);
    expect(fake.connect).toHaveBeenCalledOnce();
  });
});
