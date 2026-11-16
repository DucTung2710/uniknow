// Module 1: Global Sound Controller & Mute/Unmute Engine
// Synthesized Web Audio feedback with persistent localStorage mute toggle

const SOUND_MUTE_STORAGE_KEY = 'g10_sound_muted';

class SoundController {
  private isMuted: boolean = false;
  private audioCtx: AudioContext | null = null;

  constructor() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        this.isMuted = window.localStorage.getItem(SOUND_MUTE_STORAGE_KEY) === 'true';
      }
    } catch {
      this.isMuted = false;
    }
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(SOUND_MUTE_STORAGE_KEY, String(muted));
      }
    } catch {
      // Ignore storage errors in restricted environments
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.isMuted);
    return this.isMuted;
  }

  private getAudioContext(): AudioContext | null {
    if (this.isMuted) return null;
    if (typeof window === 'undefined') return null;

    if (!this.audioCtx) {
      const AudioCtxClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtxClass) {
        try {
          this.audioCtx = new AudioCtxClass();
        } catch {
          return null;
        }
      }
    }

    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      try {
        void this.audioCtx.resume();
      } catch {
        // Ignore autoplay suspension errors
      }
    }

    return this.audioCtx;
  }

  // Mechanical keycap click sound
  public playClick(): void {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.042);

      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.042);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.045);
    } catch {
      // Audio context unavailable
    }
  }

  // Celebratory C-major arpeggio chime
  public playSuccessChime(): void {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];

      notes.forEach((freq, idx) => {
        const noteTime = now + idx * 0.085;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, noteTime);

        gain.gain.setValueAtTime(0.0001, noteTime);
        gain.gain.linearRampToValueAtTime(0.11, noteTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, noteTime + 0.36);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(noteTime);
        osc.stop(noteTime + 0.38);
      });
    } catch {
      // Audio context unavailable
    }
  }

  // Anti-cheat / wrong-answer warning tone
  public playWarningBuzzer(): void {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.linearRampToValueAtTime(110, now + 0.22);

      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.24);
    } catch {
      // Audio context unavailable
    }
  }
}

export const soundManager = new SoundController();

export function setSoundEnabled(enabled: boolean): void {
  soundManager.setMuted(!enabled);
}

export function isSoundEnabled(): boolean {
  return !soundManager.getMuted();
}

export function playMechanicalClick(): void {
  soundManager.playClick();
}

export function playSuccessChime(): void {
  soundManager.playSuccessChime();
}

export function playWarningBuzzer(): void {
  soundManager.playWarningBuzzer();
}
