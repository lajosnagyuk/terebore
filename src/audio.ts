import { notes, PileMusic, type MusicalMarble } from "./pile-music";
import { campfire } from "./campfire";
export type Surface =
  "floor" | "left" | "right" | "pane" | "rail" | "felt" | "glass";

// Register, overtone ratio, ringing time and overtone strength.
const instruments: Record<string, number[]> = {
  Nook: [1, 4, 0.92, 0.16],
  Kitchen: [1, 2.73, 1.55, 0.23],
  Courtyard: [1, 1.98, 0.78, 0.32],
  Pavilion: [2, 1.51, 2.4, 0.21],
  Workshop: [1, 3.76, 1.18, 0.31],
  Starship: [1, 2.005, 2.55, 0.24],
  Warship: [0.5, 2.37, 2.2, 0.32],
  Midnight: [2, 2.01, 1.75, 0.13],
  "Dark Forest": [0.5, 1.56, 1.38, 0.36],
  Solarium: [1, 3.01, 1.75, 0.17],
  "Christmas Eve": [2, 2.02, 1.8, 0.15],
};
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
  room = "Nook";
  energy = 0;
  private readonly music = new PileMusic();
  backing(active: boolean, balls: readonly MusicalMarble[]) {
    if (!active || this.muted || this.context?.state !== "running") {
      this.music.stop();
      return;
    }
    const [register, partial, ring, brightness] = instruments[this.room];
    this.music.play(
      this.context,
      balls,
      this.energy,
      (hz, volume, pan, delay) => {
        this.tone(hz * register, volume, 0.62 * ring, pan, delay, 0.04);
        this.tone(
          hz * register * partial,
          volume * brightness,
          0.32 * ring,
          pan,
          delay,
          0.014,
        );
      },
    );
  }
  launch(color: number) {
    this.tone(notes[color], 0.014, 0.16);
    if (this.energy > 0)
      this.tone(notes[color] * 0.25, 0.021 * this.energy, 0.24);
  }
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
  private fire?: AudioBufferSourceNode;
  private fireSound?: AudioBuffer;
  forest(active: boolean) {
    if (!active || this.muted) {
      this.fire?.stop();
      this.fire?.disconnect();
      this.fire = undefined;
      return;
    }
    const ctx = this.context;
    if (!ctx || ctx.state !== "running" || this.fire) return;
    const fire = ctx.createBufferSource();
    fire.buffer = this.fireSound ??= campfire(ctx);
    fire.loop = true;
    // The listener faces down -Z. Place the fire just behind the right shoulder.
    const behind = ctx.createPanner();
    behind.panningModel = "HRTF";
    behind.positionX.value = 0.32;
    behind.positionZ.value = 1;
    fire.connect(behind).connect(ctx.destination);
    fire.onended = () => behind.disconnect();
    fire.start();
    this.fire = fire;
  }
  silence() {
    this.forest(false);
    this.music.stop();
    for (const voice of this.live) voice.stop();
    this.live.clear();
  }
  tone(
    freq: number,
    volume = 0.035,
    duration = 0.15,
    pan = 0,
    delay = 0,
    attack = 0.004,
  ) {
    if (this.muted || this.live.size >= 24) return;
    try {
      const ctx = (this.context ??= new AudioContext());

      const now = ctx.currentTime + delay,
        osc = ctx.createOscillator(),
        gain = ctx.createGain();
      const stereo = pan && ctx.createStereoPanner?.();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(volume, now + attack);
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
    bells = false,
  ) {
    if (this.muted) return;
    const [pitch, partial, decay, brightness] = voices[surface];
    const [register, harmonic, ring, strength] = instruments[this.room];
    const root = notes[color] * pitch * (bells ? 1 : register);
    if (bells) {
      // Keep the surface pitch underneath a short pair of sleigh-bell partials.
      const bell = notes[color] * 2;
      this.tone(root, volume * 0.81, decay, pan);
      this.tone(bell, volume * 0.45, 0.46, pan);
      this.tone(bell * 2.02, volume * 0.15, 0.27, pan, 0.013);
      if (speed > 2 || answer)
        this.tone(bell * 1.5, volume * 0.25, 0.37, pan * 0.65, 0.082);
      return;
    }
    this.tone(root, volume, decay * ring * (1 + 0.36 * immersion), pan);
    if (immersion > 0.01)
      this.tone(notes[color] * 0.5, volume * 0.29 * immersion, 0.44, pan);
    if (answer) this.tone(notes[color] * 1.5, volume * 0.37, 0.62, pan * 0.5);
    this.tone(
      root * (partial * 0.24 + harmonic * 0.76),
      volume * (brightness + strength) * 0.5,
      decay * ring * 0.47,
      pan,
    );
    if (
      this.energy > 0.18 &&
      (surface === "left" || surface === "right" || surface === "pane")
    )
      this.tone(
        notes[color] * 1.5,
        volume * 0.34 * this.energy,
        0.48,
        -pan,
        0.135,
      );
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
  resolve(color: number, chain: number, corner: boolean, families: number[]) {
    if (families.length > 1)
      families.forEach((family, i) =>
        this.tone(notes[family] * 2, 0.012, 0.6, 0, 0.09 * (i + 1)),
      );
    const root = notes[color] * (chain > 1 ? 2 : 1);
    this.tone(root, 0.028, 0.7);
    this.tone(root * 1.5, 0.017, 0.55);
    if (chain > 1 || this.energy > 0.3)
      this.tone(root * 1.25, 0.009, 0.86, 0.16, 0.075);
    if (corner) this.tone(root * 0.5, 0.032, 1.1);
  }
}
