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

/** Intersect room-local surfaces. Marbles and the rail don't obstruct selecting an intention. */
export function pickTarget(ray: Ray): AimTarget | null {
  const surfaces = [
    {
      axis: "y" as const,
      value: 0,
      normal: new Vector3(0, 1, 0),
      surface: "floor" as const,
    },
    {
      axis: "x" as const,
      value: -3.04,
      normal: new Vector3(1, 0, 0),
      surface: "left wall" as const,
    },
    {
      axis: "z" as const,
      value: -3.04,
      normal: new Vector3(0, 0, 1),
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
    if (point.x < -3.05 || point.z < -3.05 || point.y < -0.001) continue;
    if (s.surface === "floor") {
      point.x = MathUtils.clamp(point.x, -2.66, 5.5);
      point.z = MathUtils.clamp(point.z, -2.66, 6.5);
    } else {
      point.y = MathUtils.clamp(point.y, 0.4, 4);
      const along = s.axis === "x" ? "z" : "x";
      point[along] = MathUtils.clamp(point[along], -2.66, 2);
    }
    nearest = t;
    result = { point, normal: s.normal, surface: s.surface };
  }
  return result;
}

/** Solve the same damped, fixed-step flight used by the actual physics engine. */
export function solveThrow(target: AimTarget) {
  const destination = target.point
    .clone()
    .addScaledVector(target.normal, ballRadius);
  const distance = Math.hypot(
    destination.x - throwOrigin.x,
    destination.z - throwOrigin.z,
  );
  const duration =
    target.surface === "floor"
      ? 0.36 + distance * 0.034
      : 0.44 + distance * 0.035 + Math.max(0, destination.y - 2) * 0.06;
  const steps = Math.round(MathUtils.clamp(duration, 0.32, 0.95) / physicsStep);
  const damping = Math.pow(0.82, physicsStep);
  let velocityWeight = 1,
    gravityWeight = 0,
    positionWeight = 0,
    accelerationWeight = 0;
  for (let i = 0; i < steps; i++) {
    velocityWeight *= damping;
    gravityWeight = gravityWeight * damping + physicsStep;
    positionWeight += velocityWeight * physicsStep;
    accelerationWeight += gravityWeight * physicsStep;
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
        if (position[axis] < -3.04 + ballRadius && velocity[axis] < 0) {
          position[axis] = -3.04 + ballRadius;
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
