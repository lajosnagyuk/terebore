import { palette } from "./palette";

// Open pentatonic voicing. Clay anchors the bass and Light floats above it.
export const notes = [261.63, 293.66, 329.63, 392, 440, 523.25, 196];
// Keep the low C and G a fifth apart. Let the plucks carry the bright register.
const bass = [65.4075, 293.66, 164.815, 98, 220, 261.625, 49];
export interface MusicalMarble {
  color: number;
  lights: number;
  clearingAt: number;
  body: {
    position: { x: number; y: number; z: number };
    velocity: { lengthSquared(): number };
  };
}
const clamp = (n: number) => Math.max(0, Math.min(1, n));
export function readPile(balls: readonly MusicalMarble[]) {
  const chord = palette.map(() => ({ weight: 0, pan: 0 }));
  const steps = Array.from({ length: 8 }, () => ({
    weight: 0,
    color: 0,
    pan: 0,
    high: false,
  }));
  let total = 0,
    depth = 0;
  for (const b of balls) {
    if (b.clearingAt >= 0) continue;
    const { x, y, z } = b.body.position;
    const settled = clamp(1 - b.body.velocity.lengthSquared() / 1.44);
    if (!settled) continue;
    const weight = settled * (1 + 0.1 * b.lights);
    const across = clamp(0.5 + (x - z) / 10);
    const pan = 1.6 * (across - 0.5);
    const voice = chord[b.color];
    voice.weight += weight;
    voice.pan += pan * weight;
    total += weight;
    depth += weight * clamp((x + z + 5.36) / 6);
    const slot = steps[Math.min(7, Math.floor(across * 8))];
    const accent = weight * (0.8 + y);
    if (accent > slot.weight) {
      slot.color = b.color;
      slot.weight = accent;
      slot.high = y > 0.92;
      slot.pan = pan;
    }
  }
  for (const voice of chord) {
    if (voice.weight) voice.pan /= voice.weight;
    voice.weight /= Math.max(3, total);
  }
  return { chord, steps, tempo: 62 + (18 * depth) / Math.max(1, total), total };
}

function sustained(ctx: AudioContext, hz: number) {
  const osc = ctx.createOscillator(),
    gain = ctx.createGain(),
    pan = ctx.createStereoPanner();
  osc.frequency.value = hz;
  gain.gain.value = 0;
  osc.connect(gain).connect(pan).connect(ctx.destination);
  osc.start();
  osc.onended = () => {
    osc.disconnect();
    gain.disconnect();
    pan.disconnect();
  };
  return { osc, gain: gain.gain, pan: pan.pan };
}

// One soft voice per colour, independent of the number of marbles. The audio
// clock carries the pattern through the slower idle rendering cadence.
export class PileMusic {
  private voices: ReturnType<typeof sustained>[] = [];
  private nextStep = 0;
  private index = 0;
  private refresh = 0;
  private emptySince?: number;
  stop() {
    if (!this.voices.length) return;
    for (const { osc, gain } of this.voices) {
      const now = osc.context.currentTime;
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(0, now, 0.012);
      osc.stop(now + 0.08);
    }
    this.voices = [];
    this.refresh = this.nextStep = this.index = 0;
    this.emptySince = undefined;
  }
  play(
    ctx: AudioContext,
    balls: readonly MusicalMarble[],
    energy: number,
    pluck: (hz: number, volume: number, pan: number, delay: number) => void,
  ) {
    const now = ctx.currentTime;
    if (now < this.refresh) return;
    this.refresh = now + 0.055;
    const { chord, steps, tempo, total } = readPile(balls);
    if (!total) {
      if (!this.voices.length) return;
      this.emptySince ??= now;
      if (now - this.emptySince > 1.6) {
        this.stop();
        return;
      }
    } else {
      this.emptySince = undefined;
      if (!this.voices.length)
        this.voices = bass.map((hz) => sustained(ctx, hz));
    }
    const beat = 60 / tempo;
    if (this.nextStep < now) this.nextStep = now + 0.04;
    if (this.nextStep <= now + 0.16) {
      const step = steps[this.index];
      if (step.weight) {
        pluck(
          notes[step.color] * (step.high ? 2 : 1),
          (0.005 + 0.003 * energy) * Math.min(1, step.weight),
          step.pan,
          this.nextStep - now,
        );
      }
      this.index = (this.index + 1) % steps.length;
      this.nextStep += beat / 2;
    }
    const phase =
      ((this.index + ((now - this.nextStep) * 2) / beat) * Math.PI) / 4;
    this.voices.forEach((voice, i) => {
      const { weight, pan } = chord[i];
      const swell = 0.66 + 0.34 * Math.cos(phase - pan * 2);
      const level = 0.015 * Math.min(1, 130 / bass[i]);
      voice.gain.setTargetAtTime(
        level * Math.sqrt(weight) * swell,
        now,
        total ? 0.38 : 0.39,
      );
      voice.pan.setTargetAtTime(pan, now, 0.31);
    });
  }
}
