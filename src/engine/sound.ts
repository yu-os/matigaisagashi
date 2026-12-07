const MUTE_STORAGE_KEY = 'oekaki-matigai-muted';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
    } catch {
      this.muted = false;
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(value: boolean): void {
    this.muted = value;
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, String(value));
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    delaySec = 0,
    gainPeak = 0.14
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const start = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    osc.stop(start + durationSec + 0.02);
  }

  /** Soft wooden button tap */
  playTap(): void {
    this.playTone(440, 0.06, 'triangle', 0, 0.07);
  }

  /** Bright chime ascending as more spots are found */
  playFound(foundIndex: number, _total: number): void {
    const scale = [523.25, 587.33, 659.25, 698.46, 783.99, 880, 987.77, 1046.5];
    const base = scale[Math.min(foundIndex, scale.length - 1)];
    this.playTone(base, 0.14, 'triangle', 0, 0.15);
    this.playTone(base * 1.25, 0.2, 'sine', 0.07, 0.14);
    this.playTone(base * 1.5, 0.24, 'sine', 0.13, 0.11);
  }

  /** Gentle soft boop on miss — never harsh or scary */
  playMiss(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const start = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, start);
    osc.frequency.exponentialRampToValueAtTime(195, start + 0.13);

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(0.08, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.15);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.17);
  }

  /** Twinkle sound for hint */
  playHint(): void {
    this.playTone(783.99, 0.12, 'sine', 0, 0.1);
    this.playTone(1046.5, 0.18, 'sine', 0.09, 0.12);
    this.playTone(1318.5, 0.22, 'sine', 0.18, 0.09);
  }

  /** Joyful storybook fanfare on stage clear */
  playClear(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.22, 'triangle', idx * 0.09, 0.14);
    });
    this.playTone(1046.5, 0.45, 'sine', 0.38, 0.16);
    this.playTone(1318.5, 0.45, 'sine', 0.38, 0.12);
    this.playTone(1567.98, 0.48, 'sine', 0.42, 0.1);
  }
}

export const sound = new SoundEngine();
