import { rebound, type personality } from "./feel";
import { insideTriangle } from "./play-area";
import { MathUtils, Ray, Vector3 } from "three";
import { roomGravity, throwOrigin } from "./room-feel";

export type AimSurface = "floor" | "left wall" | "right wall";
export type AimTarget = {
  point: Vector3;
  normal: Vector3;
  surface: AimSurface;
};
export const ballRadius = 0.36;
export const physicsStep = 1 / 90;
const wall = -3.04;
const bankHeight = 1.4;

/** Intersect room-local surfaces. Marbles and the rail don't obstruct selecting an intention. */
export function pickTarget(ray: Ray): AimTarget | null {
  const surfaces = [
    {
      axis: "y" as const,
      value: 0,
      surface: "floor" as const,
    },
    {
      axis: "x" as const,
      value: wall,
      surface: "left wall" as const,
    },
    {
      axis: "z" as const,
      value: wall,
      surface: "right wall" as const,
    },
  ];
  let nearest = Infinity,
    result: AimTarget | null = null;
  for (const s of surfaces) {
    const denominator = ray.direction[s.axis];
    if (Math.abs(denominator) < 1e-6) continue;
    const t = (s.value - ray.origin[s.axis]) / denominator;
    if (t <= 0 || t >= nearest) continue;
    const point = ray.at(t, new Vector3());
    if (point.x < wall - 1e-6 || point.z < wall - 1e-6 || point.y < -1e-6)
      continue;
    // The ring follows the ray. Only the marble centre needs clearance.
    point.x = Math.min(point.x, 5.5);
    point.z = Math.min(point.z, 6.5);
    point.y = Math.min(point.y, 4);
    if (s.surface !== "floor") {
      const along = s.axis === "x" ? "z" : "x";
      const bank = MathUtils.smoothstep(point.y, 0, bankHeight);
      point[along] = MathUtils.lerp(
        point[along],
        Math.min(point[along], 2),
        bank,
      );
    }
    nearest = t;
    // Let the ring tilt around the join instead of flipping by 90 degrees.
    const normal = new Vector3(
      1 - MathUtils.smoothstep(point.x - wall, 0, ballRadius),
      1 - MathUtils.smoothstep(point.y, 0, ballRadius),
      1 - MathUtils.smoothstep(point.z - wall, 0, ballRadius),
    ).normalize();
    result = { point, normal, surface: s.surface };
  }
  return result;
}

/** Solve the same damped, fixed-step flight used by the actual physics engine. */
export function solveThrow(target: AimTarget) {
  const { point } = target;
  const destination = new Vector3(
    Math.max(wall + ballRadius, point.x),
    Math.max(ballRadius, point.y),
    Math.max(wall + ballRadius, point.z),
  );
  const distance = Math.hypot(
    destination.x - throwOrigin.x,
    destination.z - throwOrigin.z,
  );
  const floorTime = 0.36 + distance * 0.034;
  const bankTime =
    0.44 + distance * 0.035 + Math.max(0, destination.y - 2) * 0.06;
  const bank = MathUtils.smoothstep(point.y, 0, bankHeight);
  const duration = MathUtils.lerp(floorTime, bankTime, bank);
  const ticks = MathUtils.clamp(duration, 0.32, 0.95) / physicsStep;
  // Blend out tick rounding at the seam. Elsewhere retain the existing
  // whole-step throws, including high banks and ordinary floor shots.
  const edgeDistance =
    target.surface === "floor" ? Math.min(point.x, point.z) - wall : point.y;
  const steps = MathUtils.lerp(
    ticks,
    Math.round(ticks),
    MathUtils.smoothstep(edgeDistance, ballRadius, bankHeight),
  );
  const damping = Math.pow(0.82, physicsStep);
  let velocityWeight = 1,
    gravityWeight = 0,
    positionWeight = 0,
    accelerationWeight = 0;
  for (let i = 0; i < steps; i++) {
    velocityWeight *= damping;
    gravityWeight = gravityWeight * damping + physicsStep;
    // Interpolate the final segment of the fixed-step path.
    const segment = Math.min(1, steps - i) * physicsStep;
    positionWeight += velocityWeight * segment;
    accelerationWeight += gravityWeight * segment;
  }
  const velocity = destination
    .clone()
    .sub(throwOrigin)
    .addScaledVector(roomGravity, -accelerationWeight)
    .divideScalar(positionWeight);
  return { origin: throwOrigin.clone(), velocity, steps, destination };
}

/** A bounded aiming sketch, not a second physics world. */
export class ThrowPreview {
  bounces = 0;
  readonly distances = new Float32Array(64);
  readonly visibility = new Float32Array(64);
  trace(
    target: AimTarget,
    pile: { position: { x: number; y: number; z: number } }[] = [],
    profile?: ReturnType<typeof personality>,
  ) {
    const shot = solveThrow(target);
    const position = shot.origin.clone();
    const velocity = shot.velocity.clone();
    const points: Vector3[] = [];
    const damping = Math.pow(0.82, physicsStep);
    this.bounces = 0;
    let distance = 0;
    let confidence = 1;
    const previous = position.clone();
    // At most four simple room rebounds; no spin, friction solver, or pile outcome.
    for (let step = 0; step < 300; step++) {
      velocity
        .multiplyScalar(damping)
        .addScaledVector(roomGravity, physicsStep);
      position.addScaledVector(velocity, physicsStep);
      let bounced = false;
      if (position.y < ballRadius && velocity.y < 0) {
        position.y = ballRadius;
        velocity.y *= profile
          ? -rebound(velocity.y, profile) * (insideTriangle(position) ? 0.9 : 1)
          : -0.56;
        velocity.x *= 0.86;
        velocity.z *= 0.86;
        bounced = true;
      }
      for (const axis of ["x", "z"] as const) {
        if (position[axis] < wall + ballRadius && velocity[axis] < 0) {
          position[axis] = wall + ballRadius;
          velocity[axis] *= profile ? -rebound(velocity[axis], profile) : -0.56;
          bounced = true;
        }
      }
      if (bounced) this.bounces++;
      distance += previous.distanceTo(position);
      previous.copy(position);
      // Measure from the sphere to the closest point on the solid rail.
      // Its top corners leave more room than an expanded bounding box.
      const across = Math.abs(position.x + position.z + 1) / Math.SQRT2;
      const along = Math.abs(position.x - position.z) / Math.SQRT2;
      const railGap =
        Math.hypot(
          Math.max(0, across - 0.09),
          Math.max(0, along - 3.55),
          Math.max(0, position.y - 0.25),
        ) - ballRadius;
      let nearestSq = Infinity;
      for (const { position: p } of pile) {
        nearestSq = Math.min(
          nearestSq,
          (p.x - position.x) ** 2 +
            (p.y - position.y) ** 2 +
            (p.z - position.z) ** 2,
        );
      }
      const pileGap = Math.sqrt(nearestSq) - (2 * ballRadius + 0.04);
      // A grazing shot loses certainty even if it narrowly clears the obstacle.
      const gap = Math.min(railGap, pileGap);
      confidence = Math.min(
        confidence,
        MathUtils.smoothstep(gap, 0, ballRadius),
      );
      const finished =
        gap <= 0 ||
        this.bounces >= 4 ||
        (bounced && position.y === ballRadius && velocity.y < 0.9);
      if (step % 5 === 0 || bounced || finished) {
        this.distances[points.length] = distance;
        this.visibility[points.length] = finished ? 0 : confidence;
        points.push(position.clone());
      }
      if (finished) break;
    }
    // Feather the approach locally, leaving the launch end unchanged.
    for (let i = points.length - 2; i >= 0; i--) {
      const spacing = this.distances[i + 1] - this.distances[i];
      this.visibility[i] = Math.min(
        this.visibility[i],
        this.visibility[i + 1] + spacing / 1.6,
      );
    }
    return points;
  }
}
