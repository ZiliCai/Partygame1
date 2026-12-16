const MUTE_KEY = 'partygame_sound_muted';
const VOICE_MUTE_KEY = 'partygame_voice_muted';

/** Recorded effects in public/assets/sfx (CC0, see reviews/sfx/README.md). Several takes = picked at random. */
const SAMPLES = {
  dice: ['dice-1', 'dice-2', 'dice-3'],
  die: ['die-1', 'die-2'],
  tap: ['tap-1', 'tap-2', 'tap-3'],
  card: ['card-1', 'card-2'],
  capture: ['capture'],
  pop: ['pop'],
  coins: ['coins'],
  tomato: ['tomato'],
  egg: ['egg'],
  slipper: ['slipper'],
  flower: ['flower'],
  pot: ['pot'],
  champagne: ['champagne'],
  pennant: ['pennant'],
  confetti: ['pop'],
} as const;
export type SampleName = keyof typeof SAMPLES;

class SoundManager {
  private ctx: AudioContext | null = null;
  private buffers = new Map<string, AudioBuffer | 'loading' | 'failed'>();
  private muted = localStorage.getItem(MUTE_KEY) === '1';
  private voiceMuted = localStorage.getItem(VOICE_MUTE_KEY) === '1';
  private voiceNow: AudioBufferSourceNode | null = null;
  private voiceAsk = 0;

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(next: boolean): void {
    this.muted = next;
    if(next){this.voiceAsk++;this.stopVoice();}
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
    const ctx = this.ensureContext();
    // Fetch the common takes early so the first hit already sounds right.
    if (ctx) for (const n of ['dice', 'tap', 'pop', 'tomato'] as SampleName[]) for (const f of SAMPLES[n]) this.load(ctx, f);
  }

  private load(ctx: AudioContext, file: string): void {
    if (this.buffers.has(file)) return;
    this.buffers.set(file, 'loading');
    fetch(`/assets/sfx/${file}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((data) => ctx.decodeAudioData(data))
      .then((buf) => this.buffers.set(file, buf))
      .catch(() => this.buffers.set(file, 'failed'));
  }

  /**
   * Plays a recorded effect. False when it isn't loaded yet (it starts loading), so callers can fall
   * back to a synthesized tone. `rate` nudges pitch so repeats don't sound identical.
   */
  sample(name: SampleName, { gain = 0.8, delay = 0, rate }: { gain?: number; delay?: number; rate?: number } = {}): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return true;
    const takes = SAMPLES[name];
    const file = takes[Math.floor(Math.random() * takes.length)];
    const buf = this.buffers.get(file);
    if (!buf || buf === 'loading' || buf === 'failed') {
      if (!buf) this.load(ctx, file);
      return false;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate ?? 0.94 + Math.random() * 0.12;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g);
    g.connect(ctx.destination);
    src.start(ctx.currentTime + delay);
    return true;
  }

  /** Whether other players' voice packs are heard (sound itself can still be on). */
  private ownVoicePlaying = false;

  isVoiceMuted(): boolean {
    return this.voiceMuted;
  }

  setVoiceMuted(next: boolean): void {
    this.voiceMuted = next;
    localStorage.setItem(VOICE_MUTE_KEY, next ? '1' : '0');
    if (next && !this.ownVoicePlaying) this.stopVoice();
  }

  private stopVoice(): void {
    try {
      this.voiceNow?.stop();
    } catch {
      /* already ended */
    }
    this.voiceNow = null;
  }

  /**
   * Speaks a voice-pack clip, loading it first if needed. A newer line cuts the one playing, so a burst
   * of quick phrases never piles up. Resolves false when it can't be played (muted, or the clip is missing).
   * `force` plays even with voices muted: a shop preview or the sender’s own phrase.
   */
  async voice(url: string, { force = false }: { force?: boolean } = {}): Promise<boolean> {
    if (this.voiceMuted && !force) return false;
    const ctx = this.ensureContext();
    if (!ctx) return false;
    const ask = ++this.voiceAsk;
    let buf = this.buffers.get(url);
    if (!buf || buf === 'loading') {
      try {
        const data = await fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))));
        buf = await ctx.decodeAudioData(data);
        this.buffers.set(url, buf);
      } catch {
        this.buffers.set(url, 'failed');
        return false;
      }
    }
    if (this.muted || buf === 'failed' || ask !== this.voiceAsk || (this.voiceMuted && !force)) return false;
    this.stopVoice();
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = 0.95;
    src.connect(g);
    g.connect(ctx.destination);
    src.onended = () => {
      if (this.voiceNow === src) this.voiceNow = null;
    };
    src.start();
    this.ownVoicePlaying=force;
    this.voiceNow = src;
    return true;
  }

  /** Something thrown at a player lands. */
  playThrowHit(item: SampleName): void {
    if (!this.sample(item, { gain: 0.9 })) this.tone(180, 0.12, 'triangle', 0.08);
  }

  /** Coins come in. */
  playCoins(): void {
    if (!this.sample('coins', { gain: 0.7 })) this.tone(1320, 0.08, 'sine', 0.05);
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
    if (this.sample('dice')) return;
    this.tone(210, 0.05, 'square', 0.05, 0);
    this.tone(330, 0.04, 'triangle', 0.06, 0.01);
    this.tone(260, 0.04, 'triangle', 0.045, 0.07);
  }

  /** Smaller bounce. */
  playDiceHit(): void {
    if (this.sample('die', { gain: 0.45 })) return;
    this.tone(300, 0.035, 'triangle', 0.04, 0);
  }

  /** Soft tick for each tile a plane hops over. */
  playStep(): void {
    if (this.sample('tap', { gain: 0.35, rate: 1.05 + Math.random() * 0.15 })) return;
    this.tone(760, 0.045, 'sine', 0.035, 0);
  }

  playMove(): void {
    if (this.sample('card', { gain: 0.7 })) return;
    this.tone(520, 0.08, 'sine', 0.07, 0);
    this.tone(660, 0.09, 'sine', 0.06, 0.05);
  }

  playFlight(): void {
    this.tone(440, 0.09, 'sine', 0.08, 0);
    this.tone(660, 0.1, 'sine', 0.08, 0.07);
    this.tone(880, 0.14, 'sine', 0.08, 0.14);
  }

  playCapture(): void {
    if (this.sample('capture', { gain: 0.6 })) return;
    this.tone(220, 0.12, 'sawtooth', 0.07, 0);
    this.tone(150, 0.18, 'sawtooth', 0.07, 0.08);
  }

  playEmote(): void {
    if (this.sample('pop', { gain: 0.5 })) return;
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
