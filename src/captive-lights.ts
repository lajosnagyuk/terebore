import { Euler, Vector3, Vector4 } from "three";
import { lightCount, type BallFinish } from "./palette";

export const maxLights = lightCount("perfect", 0);

// Equal-radius arrangements, with opposite poles for the two bipyramids.
function equator(n: number) {
  return Array.from({ length: n }, (_, i) => {
    const angle = (2 * Math.PI * i) / n;
    return new Vector3(Math.cos(angle), Math.sin(angle), 0);
  });
}
const poles = [new Vector3(0, 0, 1), new Vector3(0, 0, -1)];
const shells = [
  [],
  [],
  equator(2),
  equator(3),
  [
    new Vector3(1, 1, 1),
    new Vector3(-1, -1, 1),
    new Vector3(-1, 1, -1),
    new Vector3(1, -1, -1),
  ].map((v) => v.normalize()),
  [...equator(3), ...poles],
  [...equator(4), ...poles],
];

// Positions are in marble radii, aligned to the camera rather than the spinning shell.
export class CaptiveLights {
  readonly points = Array.from(
    { length: maxLights },
    () => new Vector4(0, 0, 0, 0),
  );
  readonly count: { readonly value: number };
  private initialized = false;
  private readonly velocities = this.points.map(() => new Vector3());
  private readonly rotation = new Euler();
  private readonly previous = new Vector3();
  private readonly targets = this.points.map(() => new Vector3());
  private readonly kick = new Vector3();
  private readonly separation = new Vector3();
  constructor(
    private readonly finish: BallFinish,
    private readonly phase: number,
    lights = lightCount(finish, 1),
  ) {
    this.count = { value: lights };
  }

  update(time: number, dt: number, velocity: Vector3, still: boolean) {
    const perfect = this.finish === "perfect",
      galaxy = this.finish === "light";
    const count = this.count.value;
    this.kick
      .subVectors(this.previous, velocity)
      .multiplyScalar(0.62)
      .clampLength(0, 9);
    this.previous.copy(velocity);
    const clock = still ? 0 : time;
    const nucleus = perfect || galaxy || count === 1;
    const satellites = count - Number(nucleus);
    const orbit = this.phase + clock * (galaxy ? 0.91 : 0.54);
    // Precess around the line of sight, keeping the poles clear of the nucleus.
    const tilt =
      satellites <= 3
        ? 0.58 + 0.29 * Math.sin(orbit)
        : 0.81 + 0.23 * Math.sin(0.79 * orbit);
    this.rotation.set(tilt, 0, orbit * 0.58, "ZXY");
    const spin = orbit * (galaxy ? -1 : 1);
    const spacing = 0.35;
    for (let i = 0; i < count; i++) {
      const p = this.points[i],
        v = this.velocities[i],
        target = this.targets[i];
      if (nucleus && i === 0) {
        target.set(0, 0, 0);
      } else {
        const vertex = shells[satellites][i - Number(nucleus)];
        target
          .copy(vertex)
          .applyAxisAngle(poles[0], spin)
          .applyEuler(this.rotation)
          .multiplyScalar(nucleus ? 0.53 : 0.3 + 0.05 * (satellites - 2));
      }
      if (still || !this.initialized) {
        p.set(target.x, target.y, target.z, 1);
        v.set(0, 0, 0);
      }
      if (still) continue;
      v.add(this.kick);
    }
    this.initialized = true;
    if (still) return;
    // Substeps keep springs stable during the slower idle render cadence.
    for (let left = dt; left > 0; left -= 1 / 90) {
      const h = Math.min(left, 1 / 90);
      for (let i = 0; i < count; i++) {
        const p = this.points[i],
          v = this.velocities[i];
        for (let j = 0; j < i; j++) {
          const q = this.points[j];
          const d = this.separation.set(p.x - q.x, p.y - q.y, p.z - q.z);
          const distance = d.length();
          if (distance < spacing) {
            d.multiplyScalar(
              (h * 35 * (spacing - distance)) / Math.max(0.001, distance),
            );
            v.add(d);
            this.velocities[j].sub(d);
          }
        }
      }
      for (let i = 0; i < count; i++) {
        const p = this.points[i],
          v = this.velocities[i];
        const goal = this.targets[i];
        v.x += (goal.x - p.x) * 46 * h;
        v.y += (goal.y - p.y) * 46 * h;
        v.z += (goal.z - p.z) * 46 * h;
        v.multiplyScalar(Math.exp(-9.6 * h));
        p.x += v.x * h;
        p.y += v.y * h;
        p.z += v.z * h;
        const normal = this.separation.set(p.x, p.y, p.z);
        if (normal.lengthSq() > 0.61 * 0.61) {
          normal.normalize();
          v.addScaledVector(normal, -1.32 * Math.max(0, v.dot(normal)));
          p.set(normal.x * 0.61, normal.y * 0.61, normal.z * 0.61, p.w);
        }
      }
    }
  }
}
