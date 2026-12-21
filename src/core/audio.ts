import { progress } from './progress';

class ProceduralAudio {
  private ctx: AudioContext | null = null;
  private muted: boolean = progress.isMuted();

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      try {
        this.ctx = new AudioCtor();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.getContext();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    progress.setMuted(this.muted);
    return this.muted;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'square',
    peak = 0.055,
    delay = 0
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart), t0);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + duration);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  private noise(duration: number, peak = 0.045, filterFreq = 820): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.2;

    const gain = ctx.createGain();
    const t0 = ctx.currentTime;
    gain.gain.setValueAtTime(peak, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t0);
    src.stop(t0 + duration + 0.02);
  }

  public step(lunar = false): void {
    this.tone(lunar ? 112 : 150, 72, 0.04, 'triangle', 0.024);
  }

  public jump(lunar = false): void {
    if (lunar) {
      this.tone(175, 430, 0.21, 'sine', 0.06);
    } else {
      this.tone(195, 460, 0.11, 'square', 0.032);
    }
  }

  public land(lunar = false): void {
    this.tone(lunar ? 92 : 132, 54, 0.065, 'triangle', 0.04);
  }

  public pickup(): void {
    this.tone(310, 540, 0.075, 'square', 0.032);
  }

  public drop(): void {
    this.tone(330, 175, 0.075, 'triangle', 0.042);
  }

  public splash(): void {
    this.noise(0.19, 0.06, 620);
    this.tone(240, 92, 0.14, 'sine', 0.042);
  }

  public winch(): void {
    this.tone(240, 340, 0.06, 'triangle', 0.035, 0);
    this.tone(340, 440, 0.06, 'triangle', 0.035, 0.06);
  }

  public couple(): void {
    this.tone(420, 620, 0.065, 'square', 0.036);
    this.tone(620, 760, 0.075, 'triangle', 0.036, 0.045);
  }

  public switchClick(): void {
    this.tone(540, 880, 0.085, 'square', 0.042);
  }

  public radioBeep(): void {
    this.tone(940, 940, 0.038, 'square', 0.02);
    this.tone(1200, 1200, 0.045, 'square', 0.02, 0.052);
  }

  public overload(): void {
    this.tone(190, 115, 0.15, 'sawtooth', 0.045, 0);
    this.tone(150, 95, 0.18, 'sawtooth', 0.045, 0.1);
  }

  public success(): void {
    this.tone(523.25, 523.25, 0.1, 'triangle', 0.06, 0);
    this.tone(659.25, 659.25, 0.1, 'triangle', 0.06, 0.09);
    this.tone(783.99, 783.99, 0.12, 'triangle', 0.06, 0.18);
    this.tone(1046.5, 1046.5, 0.24, 'triangle', 0.072, 0.28);
  }
}

export const sfx = new ProceduralAudio();
