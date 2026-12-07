import type { PartRuntimeState, PlacedWorkbenchPart } from './workbench3dEngine';
import { getMokxiPartById } from './mokxiPartsCatalog';

/** One audio context for the lab. Signals are updated with the simulator, never a timer. */
export class WorkbenchAudio {
  private context: AudioContext | null = null;
  private voices = new Map<string, { oscillator: OscillatorNode; gain: GainNode }>();
  private enabled = false;

  async enable(): Promise<boolean> {
    try {
      this.context ??= new AudioContext();
      await this.context.resume();
      this.enabled = this.context.state === 'running';
      return this.enabled;
    } catch {
      this.enabled = false;
      return false;
    }
  }

  mute() {
    this.enabled = false;
    this.stopVoices();
  }

  update(parts: PlacedWorkbenchPart[], states: Record<string, PartRuntimeState>, running: boolean) {
    const context = this.context;
    if (!context || !this.enabled || !running) {
      this.stopVoices();
      return;
    }
    const sounding = new Set<string>();
    for (const part of parts) {
      if (getMokxiPartById(part.partId)?.visualKind !== 'buzzer') continue;
      const state = states[part.uid];
      if (!state?.active || state.level <= 0) continue;
      sounding.add(part.uid);
      let voice = this.voices.get(part.uid);
      if (!voice) {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = 'square';
        gain.gain.value = 0;
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start();
        voice = { oscillator, gain };
        this.voices.set(part.uid, voice);
      }
      const frequency = (state as PartRuntimeState & { frequencyHz?: number }).frequencyHz ?? 880;
      voice.oscillator.frequency.setTargetAtTime(Math.max(20, Math.min(20000, frequency)), context.currentTime, 0.008);
      voice.gain.gain.setTargetAtTime(Math.min(1, state.level) * 0.035, context.currentTime, 0.008);
    }
    for (const [uid, voice] of this.voices) {
      if (sounding.has(uid)) continue;
      voice.oscillator.stop();
      voice.oscillator.disconnect();
      voice.gain.disconnect();
      this.voices.delete(uid);
    }
  }

  private stopVoices() {
    for (const voice of this.voices.values()) {
      voice.oscillator.stop();
      voice.oscillator.disconnect();
      voice.gain.disconnect();
    }
    this.voices.clear();
  }

  dispose() {
    this.mute();
    void this.context?.close();
    this.context = null;
  }
}
