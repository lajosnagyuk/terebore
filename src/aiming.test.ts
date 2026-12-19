import { personality } from "./feel";
import { test } from "node:test";
import assert from "node:assert/strict";
import { Ray, Vector3 } from "three";
import * as CANNON from "cannon-es";
import {
  pickTarget,
  solveThrow,
  ThrowPreview,
  physicsStep,
  type AimTarget,
} from "./aiming";
import { roomGravity, throwOrigin } from "./room-feel";

const targets: AimTarget[] = [
  {
    surface: "floor",
    point: new Vector3(1.5, 0, 2),
    normal: new Vector3(0, 1, 0),
  },
  {
    surface: "floor",
    point: new Vector3(-1.5, 0, -1.4),
    normal: new Vector3(0, 1, 0),
  },
  {
    surface: "left wall",
    point: new Vector3(-3.04, 1.6, -1.4),
    normal: new Vector3(1, 0, 0),
  },
  {
    surface: "right wall",
    point: new Vector3(-1.4, 2, -3.04),
    normal: new Vector3(0, 0, 1),
  },
];
for (const target of targets) {
  test(`aim selection and damped flight reach ${target.surface} at ${target.point.toArray()}`, () => {
    const ray = new Ray(
      new Vector3(8, 8, 10),
      target.point
        .clone()
        .sub(new Vector3(8, 8, 10))
        .normalize(),
    );
    const hit = pickTarget(ray)!;
    assert.equal(hit.surface, target.surface);
    assert.ok(hit.point.distanceTo(target.point) < 1e-8);
    const shot = solveThrow(hit);
    const world = new CANNON.World({
      gravity: new CANNON.Vec3(roomGravity.x, roomGravity.y, roomGravity.z),
    });
    const body = new CANNON.Body({
      mass: 1,
      shape: new CANNON.Sphere(0.36),
      linearDamping: 0.18,
    });
    body.position.set(throwOrigin.x, throwOrigin.y, throwOrigin.z);
    body.velocity.set(shot.velocity.x, shot.velocity.y, shot.velocity.z);
    world.addBody(body);
    for (let i = 0; i < shot.steps; i++) world.step(physicsStep);
    assert.ok(
      new Vector3(body.position.x, body.position.y, body.position.z).distanceTo(
        shot.destination,
      ) < 1e-8,
    );
  });
}
test("rays away from the room do not produce a stale throw target", () => {
  assert.equal(
    pickTarget(
      new Ray(new Vector3(8, 8, 10), new Vector3(1, 1, 1).normalize()),
    ),
    null,
  );
});
test("guidance suggests bounded wall rebounds", () => {
  const guide = new ThrowPreview();
  const points = guide.trace(targets[2]);
  assert.ok(points.some((p, i) => i > 0 && p.x > points[i - 1].x));
  assert.ok(
    points.every(
      (p) => p.x >= -3.04 + 0.36 && p.z >= -3.04 + 0.36 && p.y >= 0.36,
    ),
  );
  assert.ok(guide.bounces <= 4);
  assert.ok(points.length <= 64);
});
test("guidance stops near the pile without predicting or mutating its response", () => {
  const guide = new ThrowPreview();
  const shot = solveThrow(targets[0]);
  const position = throwOrigin.clone().addScaledVector(shot.velocity, 0.12);
  const before = position.clone();
  const points = guide.trace(targets[0], [{ position }]);
  assert.ok(points.length < 10);
  assert.ok(position.equals(before));
});
test("guidance stays bounded across floor and wall targets", () => {
  const guide = new ThrowPreview();
  for (const target of targets) {
    const points = guide.trace(target);
    assert.ok(points.length > 1 && points.length <= 64);
    assert.ok(guide.bounces <= 4);
    assert.ok(points.every((p) => p.toArray().every(Number.isFinite)));
  }
});

test("a one-pixel sweep over the rail fades the continuation without rescaling the launch", () => {
  // Adjacent centre-line pointer positions at y=579 and 580 in a 540×960 view.
  const guide = new ThrowPreview();
  const sample = (x: number, z: number) => {
    const points = guide.trace(
      {
        ...targets[0],
        point: new Vector3(x, 0, z),
      },
      [],
      personality(0),
    );
    return points.map((_, i) => ({
      distance: guide.distances[i],
      visibility: guide.visibility[i],
    }));
  };
  const before = sample(0.14749, 0.3069);
  const after = sample(0.17063, 0.33543);
  assert.ok(before.length > 13 && after.length > 13);
  assert.ok(before[13].visibility > 0);
  assert.ok(after[13].visibility > before[13].visibility);
  assert.ok(after[13].visibility < 0.3);
  for (let i = 0; i < 9; i++) {
    assert.equal(before[i].visibility, 1);
    assert.equal(after[i].visibility, 1);
    assert.ok(Math.abs(after[i].distance - before[i].distance) < 0.05);
  }
});

for (const axis of ["x", "z"] as const) {
  test(`ring and launch stay continuous at the ${axis} wall's floor edge`, () => {
    const eye = new Vector3(8, 8, 10);
    const aim = (point: Vector3) =>
      pickTarget(new Ray(eye, point.clone().sub(eye).normalize()))!;
    // Cover both the tray and the part beyond the usual bank target limit.
    for (const along of [-1, 1, 3]) {
      const seam = new Vector3(along, 0, along);
      seam[axis] = -3.04;
      const floor = seam.clone();
      floor[axis] += 0.01;
      const wall = seam.clone();
      wall.y = 0.01;
      const a = aim(floor),
        b = aim(wall);
      assert.equal(a.surface, "floor");
      assert.equal(b.surface, axis === "x" ? "left wall" : "right wall");
      assert.ok(a.point.distanceTo(b.point) < 0.02);
      assert.ok(a.normal.angleTo(b.normal) < 0.01);
      const first = solveThrow(a),
        second = solveThrow(b);
      assert.ok(first.velocity.distanceTo(second.velocity) < 0.01);
      assert.ok(first.destination.distanceTo(second.destination) < 0.001);
      const guide = new ThrowPreview();
      assert.ok(guide.trace(a)[6].distanceTo(guide.trace(b)[6]) < 0.01);
    }
  });
}
