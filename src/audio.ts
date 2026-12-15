export type Surface =
  "floor" | "left" | "right" | "pane" | "rail" | "felt" | "glass";
const notes = [261.63, 293.66, 329.63, 392, 440, 523.25, 196];
// Pitch multiplier, upper partial, decay and brightness.
const voices: Record<Surface, number[]> = {
  floor: [1, 4, 0.17, 0.14],
  pane: [2, 2.97, 0.37, 0.085],
  left: [1, 2.73, 0.21, 0.2],
  right: [2, 2.4, 0.26, 0.13],
  rail: [0.5, 5, 0.085, 0.32],
  felt: [0.5, 2, 0.075, 0.06],
  glass: [2, 3, 0.3, 0.11],
};

export class GameAudio {
  constructor(private readonly mode: "playback" | "ambient" = "playback") {}
  muted = true;
  private context?: AudioContext;
  private live = new Set<OscillatorNode>();
  setMuted(muted: boolean) {
    this.muted = muted;
    // Request media routing only when the player explicitly enables sound.
    try {
      const session = (
        navigator as Navigator & { audioSession?: { type: string } }
      ).audioSession;
      if (session) session.type = muted ? "auto" : this.mode;
    } catch {
      // Web Audio still works on browsers without session control.
    }
    if (muted) this.silence();
    else this.unlock();
  }
  // Resume from the player's gesture, even if old voices filled the pool
  // while the audio clock was interrupted by another app.
  unlock() {
    if (this.muted) return;
    try {
      if (!this.context || this.context.state === "closed") {
        this.live.clear();
        this.context = new AudioContext();
      }
      if (this.context.state !== "running") {
        this.silence();
        void this.context.resume().catch(() => {});
      }
    } catch {
      // A later tap can retry if the browser denied access.
    }
  }
  silence() {
    for (const voice of this.live) voice.stop();
    this.live.clear();
  }
  tone(freq: number, volume = 0.035, duration = 0.15, pan = 0, delay = 0) {
    if (this.muted || this.live.size >= 24) return;
    try {
      const ctx = (this.context ??= new AudioContext());

      const now = ctx.currentTime + delay,
        osc = ctx.createOscillator(),
        gain = ctx.createGain();
      const stereo = pan && ctx.createStereoPanner?.();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.00001, now + duration);
      osc.connect(gain);
      if (stereo) {
        stereo.pan.value = Math.max(-0.75, Math.min(0.75, pan));
        gain.connect(stereo).connect(ctx.destination);
      } else gain.connect(ctx.destination);
      osc.onended = () => {
        this.live.delete(osc);
        osc.disconnect();
        gain.disconnect();
        if (stereo) stereo.disconnect();
      };
      osc.start(now);
      osc.stop(now + duration);
      this.live.add(osc);
    } catch {
      /* Sound is optional, including on restricted mobile browsers. */
    }
  }
  impact(
    speed: number,
    color: number,
    surface: Surface,
    volume: number,
    pan = 0,
    immersion = 0,
    answer = false,
  ) {
    if (this.muted) return;
    const [pitch, partial, decay, brightness] = voices[surface];
    const root = notes[color] * pitch;
    this.tone(root, volume, decay * (1 + 0.36 * immersion), pan);
    if (immersion > 0.01)
      this.tone(notes[color] * 0.5, volume * 0.29 * immersion, 0.44, pan);
    if (answer) this.tone(notes[color] * 1.5, volume * 0.37, 0.62, pan * 0.5);
    this.tone(root * partial, volume * brightness, decay * 0.47, pan);
    this.tone(
      root * 2,
      volume * Math.min(0.18, speed * 0.024),
      decay * 0.68,
      pan,
    );
  }
  kiss(color: number, pan: number) {
    this.tone(notes[color] * 3, 0.0038, 0.135, pan);
  }
  bodyNote(color: number, volume: number, pan: number, alone: boolean) {
    this.tone(notes[color] * 0.5, volume * 0.42, alone ? 0.75 : 0.19, pan);
    if (alone) this.tone(notes[color] * 1.5, volume * 0.26, 0.9, -pan, 0.045);
  }
  rattle(color: number, pan: number) {
    this.tone(notes[color] * 2, 0.006, 0.105, pan, 0.029);
    this.tone(notes[color] * 3, 0.003, 0.085, pan, 0.076);
  }
  flourish(color: number, banks: number, returned: boolean, sweep: boolean) {
    const root = notes[color];
    if (banks >= 2) {
      this.tone(root * 2, 0.014, 0.46, -0.28, 0.105);
      this.tone(root * 2.5, 0.011, 0.55, 0.28, 0.21);
      if (banks >= 3) this.tone(root * 3, 0.009, 0.72, 0, 0.315);
    }
    if (returned) {
      this.tone(root * 0.75, 0.013, 0.55, 0.15, 0.17);
      this.tone(root * 1.5, 0.012, 0.8, -0.15, 0.36);
    }
    if (sweep) {
      this.tone(root * 0.75, 0.021, 1.75, -0.23, 0.12);
      this.tone(root * 1.25, 0.016, 1.9, 0.23, 0.26);
      this.tone(root * 2, 0.012, 2.4, 0, 0.44);
    }
  }
  resolve(color: number, chain: number, corner: boolean) {
    const root = notes[color] * (chain > 1 ? 2 : 1);
    this.tone(root, 0.028, 0.7);
    this.tone(root * 1.5, 0.017, 0.55);
    if (corner) this.tone(root * 0.5, 0.032, 1.1);
  }
}
