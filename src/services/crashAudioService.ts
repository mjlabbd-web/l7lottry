// Spribe-style Web Audio Synthesizer for L7 Crash (Ambient Background Music + Takeoff + Crash + Cashout)

class CrashAudioEngine {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private musicGain: GainNode | null = null;
  private stepIdx = 0;
  private enabled = true;
  private mounted = false;

  // Chill Spribe-style electronic chord progression (Am9 -> Fmaj7 -> Dm9 -> Em7)
  private readonly chords: number[][] = [
    [220.0, 261.63, 329.63, 392.0, 493.88], // Am9
    [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj7
    [146.83, 174.61, 220.0, 261.63, 329.63], // Dm9
    [164.81, 196.0, 246.94, 293.66, 392.0], // Em7
  ];

  private ensureContext(): AudioContext | null {
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      if (!this.ctx) {
        this.ctx = new Ctx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public unlock(): void {
    if (!this.enabled || !this.mounted) return;
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'running' && this.musicTimer === null) {
      this.startMusicLoop();
    }
  }

  public setMounted(isMounted: boolean): void {
    this.mounted = isMounted;
    if (isMounted && this.enabled) {
      this.startMusicLoop();
    } else {
      this.stopMusicLoop();
    }
  }

  public setEnabled(isEnabled: boolean): void {
    this.enabled = isEnabled;
    if (isEnabled && this.mounted) {
      this.startMusicLoop();
    } else {
      this.stopMusicLoop();
    }
  }

  private playChordStep(): void {
    if (!this.enabled || !this.mounted) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    if (!this.musicGain) {
      this.musicGain = ctx.createGain();
      this.musicGain.gain.setValueAtTime(0.055, ctx.currentTime);
      this.musicGain.connect(ctx.destination);
    }

    const chordIdx = Math.floor(this.stepIdx / 4) % this.chords.length;
    const beatInBar = this.stepIdx % 4;
    const chord = this.chords[chordIdx];
    const now = ctx.currentTime;

    // Warm atmospheric pad on beat 0 of every bar
    if (beatInBar === 0) {
      chord.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const env = ctx.createGain();

        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(880, now);

        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(i === 0 ? 0.22 : 0.11, now + 0.35);
        env.gain.exponentialRampToValueAtTime(0.001, now + 2.15);

        osc.connect(filter);
        filter.connect(env);
        env.connect(this.musicGain!);

        osc.start(now);
        osc.stop(now + 2.2);
      });
    }

    // Gentle Spribe lounge sub-pulse + soft pluck every beat
    const bassFreq = chord[0] / 2;
    const pulseOsc = ctx.createOscillator();
    const pulseEnv = ctx.createGain();
    pulseOsc.type = 'sine';
    pulseOsc.frequency.setValueAtTime(beatInBar % 2 === 0 ? bassFreq : bassFreq * 1.5, now);
    pulseEnv.gain.setValueAtTime(0.001, now);
    pulseEnv.gain.linearRampToValueAtTime(beatInBar === 0 ? 0.24 : 0.12, now + 0.04);
    pulseEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    pulseOsc.connect(pulseEnv);
    pulseEnv.connect(this.musicGain);
    pulseOsc.start(now);
    pulseOsc.stop(now + 0.45);

    // Subtle arpeggio bell note on off-beats
    if (beatInBar === 1 || beatInBar === 3) {
      const arpFreq = chord[(beatInBar + 1) % chord.length] * 2;
      const arpOsc = ctx.createOscillator();
      const arpEnv = ctx.createGain();
      arpOsc.type = 'triangle';
      arpOsc.frequency.setValueAtTime(arpFreq, now);
      arpEnv.gain.setValueAtTime(0.001, now);
      arpEnv.gain.linearRampToValueAtTime(0.06, now + 0.02);
      arpEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      arpOsc.connect(arpEnv);
      arpEnv.connect(this.musicGain);
      arpOsc.start(now);
      arpOsc.stop(now + 0.38);
    }

    this.stepIdx += 1;
  }

  private startMusicLoop(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.musicGain) {
      try {
        this.musicGain.gain.cancelScheduledValues(ctx.currentTime);
        this.musicGain.gain.setValueAtTime(0.055, ctx.currentTime);
      } catch {
        // Ignore
      }
    }
    if (this.musicTimer !== null) return;
    this.playChordStep();
    this.musicTimer = window.setInterval(() => {
      this.playChordStep();
    }, 550);
  }

  private stopMusicLoop(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx && this.musicGain) {
      try {
        this.musicGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
      } catch {
        // Ignore
      }
    }
  }

  // Spribe-style airplane takeoff rev-up swoop
  public playTakeoff(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.36);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + 0.36);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.44);
  }

  // Spribe-style "Flew Away!" descending jet whoosh + crash thud
  public playCrash(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Descending turbo fly-away whistle
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.52);

    const oscFilter = ctx.createBiquadFilter();
    oscFilter.type = 'lowpass';
    oscFilter.frequency.setValueAtTime(1800, now);
    oscFilter.frequency.exponentialRampToValueAtTime(220, now + 0.52);

    oscGain.gain.setValueAtTime(0.09, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.54);

    osc.connect(oscFilter);
    oscFilter.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.56);

    // 2. Filtered jet-air whoosh noise
    const bufLen = Math.floor(ctx.sampleRate * 0.48);
    const buffer = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.5));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(1400, now);
    noiseFilter.frequency.exponentialRampToValueAtTime(240, now + 0.45);
    noiseFilter.Q.value = 1.4;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.14, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);

    // 3. Low impact sub-thud
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(110, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.25);
    subGain.gain.setValueAtTime(0.12, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.28);
  }

  // Crisp Spribe cashout coin chime
  public playCashout(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [880, 1174.66, 1567.98].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const startAt = now + idx * 0.055;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startAt);
      gain.gain.setValueAtTime(0.08, startAt);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt);
      osc.stop(startAt + 0.24);
    });
  }

  public playBetPlace(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }
}

export const crashAudio = new CrashAudioEngine();
