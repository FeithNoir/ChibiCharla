/**
 * Cozy Web Audio API synthesizer for ChibiCharla:
 * - Short UI pops & emote chimes (creator + room)
 * - Stamp collection music-box sparkle
 * - Continuous lo-fi café chord loop with soft vinyl texture & drifting chimes
 *
 * Strict zero persistence — audio state lives purely in memory.
 */
interface LofiChord {
  notes: readonly number[];
  topChimes: readonly number[];
}

const LOFI_PROGRESSION: readonly LofiChord[] = [
  // Fmaj9
  { notes: [174.61, 220.0, 261.63, 329.63, 392.0], topChimes: [523.25, 659.25, 783.99, 880.0] },
  // Em7
  { notes: [164.81, 196.0, 246.94, 293.66, 392.0], topChimes: [587.33, 659.25, 783.99, 987.77] },
  // Dm9
  { notes: [146.83, 220.0, 261.63, 329.63, 349.23], topChimes: [523.25, 659.25, 698.46, 880.0] },
  // Cmaj9
  { notes: [130.81, 196.0, 246.94, 293.66, 329.63], topChimes: [493.88, 587.33, 659.25, 783.99] },
];

class SoundFxManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private lofiGain: GainNode | null = null;
  private lofiFilter: BiquadFilterNode | null = null;
  private crackleSource: AudioBufferSourceNode | null = null;
  private crackleGain: GainNode | null = null;
  private lofiTimer: number | null = null;
  private chordIndex = 0;
  private lofiPlaying = false;
  private muted = false;
  private readonly lofiListeners = new Set<(playing: boolean) => void>();

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 1, now, 0.04);
    }
  }

  isLofiPlaying(): boolean {
    return this.lofiPlaying;
  }

  onLofiChange(listener: (playing: boolean) => void): () => void {
    this.lofiListeners.add(listener);
    return () => this.lofiListeners.delete(listener);
  }

  private emitLofiChange(): void {
    for (const listener of this.lofiListeners) {
      listener(this.lofiPlaying);
    }
  }

  private ensureContext(allowWhenMuted = false): AudioContext | null {
    if ((!allowWhenMuted && this.muted) || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 1;
      master.connect(ctx.destination);
      this.ctx = ctx;
      this.masterGain = master;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getOutputNode(ctx: AudioContext): AudioNode {
    return this.masterGain ?? ctx.destination;
  }

  playPop(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.06);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(now);
    osc.stop(now + 0.095);
  }

  playChime(pitch: 'wave' | 'celebrate' | 'chat' = 'chat'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes =
      pitch === 'celebrate' ? [523.25, 659.25, 783.99] : pitch === 'wave' ? [440, 587.33] : [659.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.055, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.getOutputNode(ctx));
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  playStamp(cardComplete = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = cardComplete
      ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
      : [659.25, 880.0, 1046.5];

    // Soft ink-pad thump
    const thumpOsc = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thumpOsc.type = 'sine';
    thumpOsc.frequency.setValueAtTime(160, now);
    thumpOsc.frequency.exponentialRampToValueAtTime(75, now + 0.08);
    thumpGain.gain.setValueAtTime(0.09, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    thumpOsc.connect(thumpGain);
    thumpGain.connect(this.getOutputNode(ctx));
    thumpOsc.start(now);
    thumpOsc.stop(now + 0.095);

    // Music-box sparkle chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + 0.03 + idx * 0.06;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.05, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.42);
      osc.connect(gain);
      gain.connect(this.getOutputNode(ctx));
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  playShutter(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Crisp dual-click mechanical shutter
    [0, 0.045].forEach((delay, idx) => {
      const len = Math.floor(ctx.sampleRate * 0.032);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = idx === 0 ? 2200 : 1600;
      bp.Q.value = 1.4;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(idx === 0 ? 0.14 : 0.1, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.035);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.getOutputNode(ctx));
      src.start(now + delay);
    });
  }

  private createVinylNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const seconds = 2;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      // Gentle hiss with occasional soft vinyl crackle pops
      const r = Math.random();
      let sample = (r * 2 - 1) * 0.08;
      if (Math.random() > 0.9985) {
        sample += (Math.random() * 2 - 1) * 0.65;
      }
      data[i] = sample;
    }
    return buf;
  }

  private scheduleNextChord(): void {
    if (!this.lofiPlaying || !this.ctx || !this.lofiFilter) return;
    const ctx = this.ctx;
    const filter = this.lofiFilter;
    const chord = LOFI_PROGRESSION[this.chordIndex % LOFI_PROGRESSION.length];
    this.chordIndex = (this.chordIndex + 1) % LOFI_PROGRESSION.length;

    const now = ctx.currentTime;
    const chordDur = 3.2;

    // Warm Rhodes-style electric piano pad
    chord.notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      // Tiny analog pitch warmth
      const detuneCents = (idx % 2 === 0 ? 1 : -1) * 3.5;
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime(detuneCents, now);

      const peak = idx === 0 ? 0.095 : 0.042;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.14 + idx * 0.025);
      env.gain.exponentialRampToValueAtTime(peak * 0.45, now + chordDur * 0.65);
      env.gain.exponentialRampToValueAtTime(0.0001, now + chordDur + 0.4);

      osc.connect(env);
      env.connect(filter);
      osc.start(now + idx * 0.018);
      osc.stop(now + chordDur + 0.45);
    });

    // Delicate drifting synthesizer chime notes (music box sparkle)
    const chimeCount = 2;
    for (let i = 0; i < chimeCount; i++) {
      const freq = chord.topChimes[Math.floor(Math.random() * chord.topChimes.length)];
      const offset = 0.55 + i * 1.15 + Math.random() * 0.35;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + offset);
      env.gain.setValueAtTime(0.0001, now + offset);
      env.gain.linearRampToValueAtTime(0.028, now + offset + 0.025);
      env.gain.exponentialRampToValueAtTime(0.0001, now + offset + 1.1);
      osc.connect(env);
      env.connect(filter);
      osc.start(now + offset);
      osc.stop(now + offset + 1.15);
    }

    this.lofiTimer = window.setTimeout(() => {
      this.scheduleNextChord();
    }, chordDur * 1000);
  }

  startLofi(): void {
    if (this.lofiPlaying) return;
    if (this.muted) {
      this.setMuted(false);
    }
    const ctx = this.ensureContext(true);
    if (!ctx) return;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 920;
    filter.Q.value = 0.65;

    const lofiGain = ctx.createGain();
    lofiGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    lofiGain.gain.linearRampToValueAtTime(0.85, ctx.currentTime + 0.6);

    filter.connect(lofiGain);
    lofiGain.connect(this.getOutputNode(ctx));

    // Gentle filtered vinyl crackle bed
    const crackleSource = ctx.createBufferSource();
    crackleSource.buffer = this.createVinylNoiseBuffer(ctx);
    crackleSource.loop = true;

    const crackleHp = ctx.createBiquadFilter();
    crackleHp.type = 'highpass';
    crackleHp.frequency.value = 1800;

    const crackleGain = ctx.createGain();
    crackleGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    crackleGain.gain.linearRampToValueAtTime(0.045, ctx.currentTime + 0.8);

    crackleSource.connect(crackleHp);
    crackleHp.connect(crackleGain);
    crackleGain.connect(this.getOutputNode(ctx));
    crackleSource.start(ctx.currentTime);

    this.lofiFilter = filter;
    this.lofiGain = lofiGain;
    this.crackleSource = crackleSource;
    this.crackleGain = crackleGain;
    this.lofiPlaying = true;
    this.chordIndex = 0;

    this.scheduleNextChord();
    this.emitLofiChange();
  }

  stopLofi(): void {
    if (!this.lofiPlaying) return;
    this.lofiPlaying = false;

    if (this.lofiTimer !== null) {
      window.clearTimeout(this.lofiTimer);
      this.lofiTimer = null;
    }

    const ctx = this.ctx;
    if (ctx && this.lofiGain) {
      const now = ctx.currentTime;
      const g = this.lofiGain;
      g.gain.cancelScheduledValues(now);
      g.gain.setTargetAtTime(0.0001, now, 0.08);
      window.setTimeout(() => {
        try {
          g.disconnect();
        } catch {
          // ignore
        }
      }, 320);
    }
    this.lofiGain = null;
    this.lofiFilter = null;

    if (this.crackleSource) {
      const src = this.crackleSource;
      const cg = this.crackleGain;
      if (ctx && cg) {
        cg.gain.cancelScheduledValues(ctx.currentTime);
        cg.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.06);
      }
      window.setTimeout(() => {
        try {
          src.stop();
          src.disconnect();
          cg?.disconnect();
        } catch {
          // ignore
        }
      }, 260);
      this.crackleSource = null;
      this.crackleGain = null;
    }

    this.emitLofiChange();
  }

  toggleLofi(): boolean {
    if (this.lofiPlaying) {
      this.stopLofi();
    } else {
      this.startLofi();
    }
    return this.lofiPlaying;
  }
}

export const soundFx = new SoundFxManager();
