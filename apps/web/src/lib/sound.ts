const MUTE_KEY = 'partygame_sound_muted';

class SoundManager {
  private ctx: AudioContext | null = null;
  private muted = localStorage.getItem(MUTE_KEY) === '1';

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(next: boolean): void {
    this.muted = next;
    localStorage.setItem(MUTE_KEY, next ? '1' : '0');
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock(): void {
    this.ensureContext();
  }

  private tone(freq: number, duration: number, type: OscillatorType = 'sine', gain = 0.08, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  /** Dice lands on the board: a short wooden clack plus a quick rattle. */
  playDice(): void {
    this.tone(210, 0.05, 'square', 0.05, 0);
    this.tone(330, 0.04, 'triangle', 0.06, 0.01);
    this.tone(260, 0.04, 'triangle', 0.045, 0.07);
  }

  /** Smaller bounce. */
  playDiceHit(): void {
    this.tone(300, 0.035, 'triangle', 0.04, 0);
  }

  /** Soft tick for each tile a plane hops over. */
  playStep(): void {
    this.tone(760, 0.045, 'sine', 0.035, 0);
  }

  playMove(): void {
    this.tone(520, 0.08, 'sine', 0.07, 0);
    this.tone(660, 0.09, 'sine', 0.06, 0.05);
  }

  playFlight(): void {
    this.tone(440, 0.09, 'sine', 0.08, 0);
    this.tone(660, 0.1, 'sine', 0.08, 0.07);
    this.tone(880, 0.14, 'sine', 0.08, 0.14);
  }

  playCapture(): void {
    this.tone(220, 0.12, 'sawtooth', 0.07, 0);
    this.tone(150, 0.18, 'sawtooth', 0.07, 0.08);
  }

  playEmote(): void {
    this.tone(740, 0.07, 'sine', 0.05, 0);
  }

  /** Two low thumps: someone at match point is about to act. */
  playHeartbeat(): void {
    this.tone(72, 0.13, 'sine', 0.22, 0);
    this.tone(58, 0.16, 'sine', 0.17, 0.2);
    this.tone(72, 0.13, 'sine', 0.2, 0.9);
    this.tone(58, 0.16, 'sine', 0.15, 1.1);
  }

  /** Rising alarm when a player reaches match point. */
  playTension(): void {
    this.tone(196, 0.16, 'sawtooth', 0.05, 0);
    this.tone(247, 0.16, 'sawtooth', 0.055, 0.14);
    this.tone(311, 0.18, 'sawtooth', 0.06, 0.28);
    this.tone(392, 0.32, 'square', 0.05, 0.42);
    this.tone(98, 0.5, 'sine', 0.14, 0.42);
  }

  /** Drum roll and a gong: the final round begins. */
  playFinalRound(): void {
    for (let i = 0; i < 10; i++) this.tone(110 + (i % 2) * 8, 0.05, 'triangle', 0.05 + i * 0.006, i * 0.06);
    this.tone(98, 1.4, 'sine', 0.2, 0.62);
    this.tone(147, 1.1, 'sine', 0.09, 0.62);
    this.tone(196, 0.9, 'triangle', 0.05, 0.64);
  }

  playWin(): void {
    this.tone(523.25, 0.14, 'triangle', 0.09, 0);
    this.tone(659.25, 0.14, 'triangle', 0.09, 0.12);
    this.tone(783.99, 0.16, 'triangle', 0.09, 0.24);
    this.tone(1046.5, 0.35, 'triangle', 0.1, 0.38);
  }
}

export const sound = new SoundManager();
