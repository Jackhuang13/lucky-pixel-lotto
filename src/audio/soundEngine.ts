/**
 * Cozy 8-bit Pixel Chiptune BGM + Tactile SFX + Haptic Vibration Engine
 * Pure Web Audio API (zero external audio files needed)
 */

const NOTE_FREQ: Record<string, number> = {
  C3: 130.81,
  D3: 146.83,
  E3: 164.81,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  Bb3: 233.08,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  Bb4: 466.16,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
  C6: 1046.5,
};

// Cheerful cozy pixel shop melody (32 eighth-note steps, C Major / F Major warmth)
const MELODY_SEQ: Array<string | null> = [
  'E5', null, 'G5', 'A5', 'G5', null, 'E5', 'D5',
  'C5', null, 'D5', 'E5', 'D5', null, null, null,
  'F5', null, 'A5', 'G5', 'F5', null, 'E5', 'D5',
  'E5', null, 'G5', 'E5', 'C5', null, null, null,
  'A5', null, 'G5', 'E5', 'F5', null, 'D5', 'E5',
  'G5', null, 'E5', 'C5', 'D5', null, 'G4', null,
  'C5', 'D5', 'E5', 'G5', 'A5', null, 'G5', 'E5',
  'D5', null, 'E5', 'D5', 'C5', null, null, null,
];

const BASS_SEQ: Array<string | null> = [
  'C3', null, 'G3', null, 'C3', null, 'G3', null,
  'A3', null, 'E3', null, 'G3', null, 'D3', null,
  'F3', null, 'C4', null, 'D3', null, 'A3', null,
  'G3', null, 'D3', null, 'C3', null, 'G3', null,
  'F3', null, 'C4', null, 'D3', null, 'A3', null,
  'E3', null, 'A3', null, 'G3', null, 'D3', null,
  'F3', null, 'G3', null, 'A3', null, 'E3', null,
  'D3', null, 'G3', null, 'C3', null, 'G3', null,
];

class CozySoundEngine {
  private ctx: AudioContext | null = null;
  private bgmEnabled = true;
  private sfxEnabled = true;
  private vibrateEnabled = true;
  private bgmTimer: number | null = null;
  private stepIdx = 0;
  private isUnlocked = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlockAndStartBgm(): void {
    this.isUnlocked = true;
    this.ensureContext();
    if (this.bgmEnabled) {
      this.startBgmLoop();
    }
  }

  public setBgmEnabled(enabled: boolean): void {
    this.bgmEnabled = enabled;
    if (enabled && this.isUnlocked) {
      this.ensureContext();
      this.startBgmLoop();
    } else {
      this.stopBgmLoop();
    }
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
  }

  public setVibrateEnabled(enabled: boolean): void {
    this.vibrateEnabled = enabled;
  }

  public vibrate(pattern: number | number[]): void {
    if (!this.vibrateEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore on unsupported browsers
      }
    }
  }

  private startBgmLoop(): void {
    if (this.bgmTimer !== null) return;
    const stepMs = 240; // Relaxed ~125 BPM eighth notes
    this.bgmTimer = window.setInterval(() => {
      if (!this.bgmEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const melodyNote = MELODY_SEQ[this.stepIdx % MELODY_SEQ.length];
      const bassNote = BASS_SEQ[this.stepIdx % BASS_SEQ.length];

      if (melodyNote && NOTE_FREQ[melodyNote]) {
        this.playTone(NOTE_FREQ[melodyNote], 'square', 0.16, 0.032, now, 1800);
      }
      if (bassNote && NOTE_FREQ[bassNote]) {
        this.playTone(NOTE_FREQ[bassNote], 'triangle', 0.21, 0.055, now, 900);
      }
      this.stepIdx = (this.stepIdx + 1) % MELODY_SEQ.length;
    }, stepMs);
  }

  public stopBgmLoop(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private playTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    volume: number,
    startTime: number,
    filterHz = 2600,
    endFreq?: number
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterHz, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  public playClick(): void {
    this.vibrate(10);
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(580, 'triangle', 0.055, 0.11, now, 2200, 760);
  }

  public playToggle(active: boolean): void {
    this.vibrate(12);
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(active ? 520 : 420, 'square', 0.06, 0.065, now, 1800, active ? 780 : 310);
  }

  public playLeverPull(): void {
    this.vibrate([25, 25, 35]);
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Chunky mechanical crank clack
    this.playTone(220, 'square', 0.07, 0.12, now, 1100, 140);
    this.playTone(340, 'triangle', 0.09, 0.14, now + 0.075, 1600, 520);
  }

  public playTumbleTick(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const base = 320 + Math.random() * 260;
    this.playTone(base, 'triangle', 0.04, 0.06, now, 1500, base * 0.78);
  }

  public playBallPop(index: number, isSpecial = false): void {
    if (isSpecial) {
      this.vibrate([35, 30, 65]);
    } else {
      this.vibrate(22);
    }
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const scale = [523.25, 587.33, 659.25, 698.46, 783.99, 880.0, 1046.5];
    if (isSpecial) {
      // Ruby power ball sparkle chord
      this.playTone(659.25, 'square', 0.12, 0.09, now, 2600);
      this.playTone(783.99, 'square', 0.14, 0.09, now + 0.06, 2800);
      this.playTone(1046.5, 'triangle', 0.28, 0.14, now + 0.12, 3200);
    } else {
      const freq = scale[index % scale.length];
      this.playTone(freq * 0.75, 'triangle', 0.05, 0.12, now, 2200, freq);
      this.playTone(freq, 'square', 0.12, 0.07, now + 0.03, 2400);
    }
  }

  public playDrawComplete(): void {
    this.vibrate([30, 40, 50]);
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this.playTone(f, 'square', 0.15, 0.07, now + i * 0.075, 2500);
      this.playTone(f / 2, 'triangle', 0.16, 0.08, now + i * 0.075, 1400);
    });
  }

  public playSaveTicket(): void {
    this.vibrate([18, 25, 25]);
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(659.25, 'triangle', 0.09, 0.11, now, 2400);
    this.playTone(987.77, 'square', 0.14, 0.075, now + 0.07, 2800);
  }

  public playPrizeWin(): void {
    this.vibrate([50, 40, 80, 40, 120]);
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const fanfare = [
      { f: 523.25, t: 0, d: 0.11 },
      { f: 659.25, t: 0.1, d: 0.11 },
      { f: 783.99, t: 0.2, d: 0.11 },
      { f: 1046.5, t: 0.32, d: 0.22 },
      { f: 783.99, t: 0.54, d: 0.1 },
      { f: 1046.5, t: 0.65, d: 0.36 },
    ];
    fanfare.forEach(({ f, t, d }) => {
      this.playTone(f, 'square', d, 0.08, now + t, 3000);
      this.playTone(f / 2, 'triangle', d, 0.1, now + t, 1400);
    });
  }
}

export const soundEngine = new CozySoundEngine();
