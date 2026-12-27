import { AgeNumber } from '../data/types';

/**
 * Procedural Web Audio API sound & dynamic Era music engine (Chapter 9.7):
 * - Age I: desert lyre (warm pentatonic)
 * - Age II: shofar / fifths
 * - Age III: David's harp arpeggios
 * - Age IV: Assyrian low drums & tense minor
 * - Age V: Persian court scale
 * Music warmth shifts subtly with the Trouw meter (-100..+100).
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;
  public musicEnabled = true;
  private musicTimer: number | null = null;
  private currentAge: AgeNumber = 1;
  private currentTrouw = 20;
  private noteStep = 0;

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public startMusic(age: AgeNumber, trouw: number): void {
    this.currentAge = age;
    this.currentTrouw = trouw;
    if (this.musicTimer !== null) return;
    this.musicTimer = window.setInterval(() => this.playMusicBeat(), 1850);
  }

  public updateMusicState(age: AgeNumber, trouw: number): void {
    this.currentAge = age;
    this.currentTrouw = trouw;
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playMusicBeat(): void {
    if (this.muted || !this.musicEnabled) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Scales shift slightly darker when in Schuld (trouw < 0)
    const inDebt = this.currentTrouw < 0;
    const scales: Record<AgeNumber, number[]> = {
      1: inDebt ? [220, 247, 261, 330, 349] : [220, 261, 293, 330, 392], // Lyre pentatonic
      2: inDebt ? [196, 207, 261, 293, 311] : [196, 247, 293, 330, 392], // Shofar & wilderness
      3: inDebt ? [247, 261, 330, 370, 392] : [261, 293, 330, 392, 440, 523], // David's harp
      4: [146, 174, 220, 233, 293], // Assyrian tension
      5: inDebt ? [196, 220, 233, 293, 311] : [220, 261, 293, 349, 440], // Persian court
    };
    const scale = scales[this.currentAge];
    const freq = scale[this.noteStep % scale.length];
    this.noteStep++;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = this.currentAge === 4 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.022, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 1.55);

    // Subtle low drum pulse in Age IV
    if (this.currentAge === 4 && this.noteStep % 2 === 0) {
      const drum = ctx.createOscillator();
      const dGain = ctx.createGain();
      drum.type = 'sine';
      drum.frequency.setValueAtTime(92, now);
      drum.frequency.exponentialRampToValueAtTime(48, now + 0.25);
      dGain.gain.setValueAtTime(0.035, now);
      dGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      drum.connect(dGain);
      dGain.connect(ctx.destination);
      drum.start(now);
      drum.stop(now + 0.3);
    }
  }

  public playCue(
    cue: 'build' | 'attack' | 'ageup' | 'trouw' | 'warn' | 'ability' | 'victory' | 'defeat' | 'alarm'
  ): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const tone = (freq: number, dur: number, type: OscillatorType, vol = 0.08, delay = 0) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + delay);
      gain.gain.setValueAtTime(0.001, now + delay);
      gain.gain.exponentialRampToValueAtTime(vol, now + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    };

    switch (cue) {
      case 'build':
        tone(190, 0.14, 'triangle', 0.09);
        tone(260, 0.12, 'sine', 0.06, 0.08);
        break;
      case 'attack':
        tone(140, 0.16, 'sawtooth', 0.05);
        break;
      case 'alarm':
        // Shofar warning blast!
        tone(293, 0.28, 'sawtooth', 0.08, 0);
        tone(440, 0.42, 'sawtooth', 0.09, 0.24);
        break;
      case 'trouw':
        tone(330, 0.35, 'sine', 0.07, 0);
        tone(440, 0.35, 'sine', 0.07, 0.09);
        tone(554, 0.45, 'sine', 0.08, 0.18);
        break;
      case 'ageup':
        tone(220, 0.45, 'sawtooth', 0.06, 0);
        tone(330, 0.55, 'triangle', 0.09, 0.18);
        tone(440, 0.85, 'triangle', 0.1, 0.36);
        break;
      case 'ability':
        tone(392, 0.3, 'triangle', 0.08, 0);
        tone(587, 0.5, 'sine', 0.09, 0.12);
        break;
      case 'warn':
        tone(165, 0.25, 'sawtooth', 0.07, 0);
        tone(146, 0.35, 'sawtooth', 0.07, 0.16);
        break;
      case 'victory':
        [262, 330, 392, 523].forEach((f, i) => tone(f, 0.55, 'triangle', 0.09, i * 0.14));
        break;
      case 'defeat':
        [246, 220, 196, 164].forEach((f, i) => tone(f, 0.5, 'sawtooth', 0.06, i * 0.16));
        break;
    }
  }
}
