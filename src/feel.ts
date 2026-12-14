import { contactTolerance } from "./matches";
import { Body, Vec3, type World } from "cannon-es";
import { clayColor, lightColor } from "./palette";
import { insideTriangle } from "./play-area";

const ordinary = { mass: 1, bounce: 1, roll: 0.48 };
const perfect = { mass: 1, bounce: 1.025, roll: 0.28 };
const light = { mass: 0.82, bounce: 1.09, roll: 0.39 };
const clay = { mass: 1.38, bounce: 0.79, roll: 0.66 };
export function personality(color: number, polished = false) {
  return color === clayColor
    ? clay
    : color === lightColor
      ? light
      : polished
        ? perfect
        : ordinary;
}
type Profile = typeof ordinary;
export function rebound(speed: number, profile: Profile) {
  // Hard landings spring back. Small hops lose energy and settle.
  const impact = Math.abs(speed);
  return (
    Math.min(1, impact / 0.45) *
    Math.min(0.55, 0.41 + 0.19 * (impact / 5.8)) *
    profile.bounce
  );
}

export class MarbleFeel {
  private profiles = new WeakMap<Body, Profile>();
  constructor(public enabled: boolean) {}
  tune(body: Body, color: number, polished: boolean) {
    const profile = this.enabled ? personality(color, polished) : ordinary;
    this.profiles.set(body, profile);
    body.mass = profile.mass;
    body.updateMassProperties();
    body.angularDamping = profile.roll;
  }
  configure(world: World) {
    // The solver applies the tangential impulse to both surfaces at contact,
    // including their spin. Leave wall friction and the launch unchanged.
    for (const pair of world.contactmaterials) {
      if (pair.materials.some((m) => m.name === "room")) continue;
      pair.friction = this.enabled ? 0.175 : 0.12;
    }
  }
  surface(body: Body, speed: number, dt: number, rolling: boolean) {
    const p = this.profiles.get(body) ?? ordinary;
    if (
      rolling &&
      Math.abs(speed) < 0.32 &&
      body.velocity.lengthSquared() < 2.25
    ) {
      const drag = Math.exp(-dt * p.roll * 1.22);
      body.velocity.x *= drag;
      body.velocity.z *= drag;
    }
    return rebound(speed, p);
  }
}

export class Journey {
  banks = 0;
  private lastWall = -1;
  private lastBank = -Infinity;
  private closest = Infinity;
  private left = false;
  returned = false;
  bank(wall: number, now: number) {
    if (wall === this.lastWall && now - this.lastBank < 0.15) return;
    this.lastWall = wall;
    this.lastBank = now;
    this.banks++;
  }
  // After meeting the pile, retreat two diameters along the incline
  // before a trip back to within a marble of the old depth can count.
  track(p: Vec3) {
    const depth = (p.x + p.z) / Math.SQRT2;
    this.closest = Math.min(depth, this.closest);
    if (depth - this.closest > 1.44) this.left = true;
    if (this.left && depth - this.closest < 0.44 && p.y < 1.45)
      this.returned = true;
  }
}

interface Piece {
  body: Body;
  color: number;
  clearingAt: number;
  pullUntil: number;
}
const impulse = new Vec3();
// Only an unsettled, recently disturbed marble can initiate a pull. Spend
// its one nudge on the closest compatible neighbour outside match tolerance.
export function almost(pile: readonly Piece[], now: number, diameter: number) {
  for (const a of pile) {
    if (
      a.pullUntil <= now ||
      a.clearingAt >= 0 ||
      a.color === clayColor ||
      a.color === lightColor ||
      a.body.sleepState === Body.SLEEPING ||
      a.body.velocity.lengthSquared() > 0.36
    )
      continue;
    let nearest: Piece | undefined;
    let gap = 0.082;
    for (const b of pile) {
      if (
        a === b ||
        a.color !== b.color ||
        b.clearingAt >= 0 ||
        b.body.velocity.lengthSquared() > 0.36
      )
        continue;
      const d = a.body.position.distanceTo(b.body.position) - diameter;
      if (
        d <= contactTolerance ||
        d >= gap ||
        Math.abs(a.body.position.y - b.body.position.y) > 0.18
      )
        continue;
      // Never pull across the wooden rail.
      if (insideTriangle(a.body.position) !== insideTriangle(b.body.position))
        continue;
      a.body.position.vsub(b.body.position, impulse);
      if (impulse.dot(a.body.velocity) - impulse.dot(b.body.velocity) > 0.035)
        continue;
      nearest = b;
      gap = d;
    }
    if (!nearest) continue;
    nearest.body.position.vsub(a.body.position, impulse);
    impulse.scale((0.125 - gap * 0.62) / (diameter + gap), impulse);
    a.body.applyImpulse(impulse);
    impulse.negate(impulse);
    nearest.body.applyImpulse(impulse);
    a.pullUntil = nearest.pullUntil = -1;
  }
}

// Sum a clearing group's pushes before capping the result. A large group
// can loosen its neighbours but cannot launch one across the table.
export function release(
  pile: readonly Piece[],
  removed: readonly Piece[],
  now: number,
) {
  for (const a of pile) {
    if (a.clearingAt >= 0 || removed.includes(a)) continue;
    impulse.setZero();
    for (const b of removed) {
      const p = a.body.position,
        q = b.body.position;
      const d = p.distanceTo(q);
      if (d >= 1.42) continue;
      const weight = ((1.42 - d) * 0.65) / Math.max(0.6, d);
      impulse.x += (p.x - q.x) * weight;
      impulse.z += (p.z - q.z) * weight;
      impulse.y += 0.045 * (1.42 - d);
    }
    const speed = impulse.length();
    if (speed < 0.01) continue;
    if (speed > 0.49) impulse.scale(0.49 / speed, impulse);
    a.body.applyImpulse(impulse);
    a.pullUntil = now + 1.1;
  }
}
