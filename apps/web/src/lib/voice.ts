/**
 * Room voice channel — reserved interface, not wired to any transport yet.
 *
 * Games decide *when* a seat may talk (e.g. 阿瓦隆 opens the mic only for the player holding
 * the floor) and render speaking indicators from `onSpeaking`. A real implementation would
 * use WebRTC with Socket.IO signalling; note browsers only grant the microphone on
 * localhost or HTTPS, so LAN play over plain http needs a certificate first.
 */
export interface VoiceChannel {
  /** False until a transport exists; UI shows `unavailableReason` instead of a live mic. */
  readonly available: boolean;
  readonly unavailableReason: string;
  join(roomCode: string, seatIndex: number | null): Promise<void>;
  leave(): void;
  /** Whether this client's microphone is currently sending. */
  setMicOpen(open: boolean): void;
  /** Called whenever a seat starts or stops producing audio. Returns an unsubscribe fn. */
  onSpeaking(cb: (seatIndex: number, speaking: boolean) => void): () => void;
}

function createUnavailableVoice(): VoiceChannel {
  return {
    available: false,
    unavailableReason: '语音还没接入',
    async join() {},
    leave() {},
    setMicOpen() {},
    onSpeaking() {
      return () => {};
    },
  };
}

export const voice: VoiceChannel = createUnavailableVoice();
