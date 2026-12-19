import { test } from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { CaptiveLights, maxLights } from "./captive-lights";
import { ColorDraw } from "./color-selection";

const rest = new Vector3();
test("a captured pair survives further charging and a Perfect draw", () => {
  const draw = new ColorDraw();
  draw.recordMatch([0]);
  const lights = new CaptiveLights("normal", 0, draw.capture(0).lights);
  draw.recordMatch([0]);
  lights.update(1, 0.05, rest, false);
  assert.equal(lights.count.value, 2);
  assert.ok(draw.piece([0], () => 0).perfect);
  lights.update(2, 0.05, rest, false);
  assert.equal(lights.count.value, 2);
});
test("lights lag on launch, stay inside the glass and settle", () => {
  const lights = new CaptiveLights("normal", 0);
  lights.update(0, 0.05, new Vector3(20, 0, 0), false);
  assert.ok(lights.points[0].x < -0.2);
  for (let i = 0; i < 40; i++) {
    lights.update(i * 0.1, 0.1, new Vector3(i % 2 ? 20 : -20, 3, 1), false);
    for (const { x, y, z } of lights.points)
      assert.ok(Math.hypot(x, y, z) <= 0.61001);
  }
  for (let i = 0; i < 30; i++) lights.update(i * 0.1, 0.1, rest, false);
  assert.ok(Math.abs(lights.points[0].x) < 0.08);
});
test("special finishes retain their signature in reduced motion", () => {
  for (const [finish, count] of [
    ["perfect", maxLights],
    ["light", 5],
    ["clay", 0],
  ] as const) {
    const lights = new CaptiveLights(finish, 1);
    lights.update(0, 0.1, rest, true);
    const before = lights.points.map((p) => p.clone());
    lights.update(8, 0.1, new Vector3(10, 0, 0), true);
    assert.equal(lights.count.value, count);
    assert.deepEqual(lights.points, before);
  }
});

test("rotating shells stay centred and span three dimensions from four satellites", () => {
  for (const finish of ["normal", "perfect", "light"] as const) {
    for (let steps = 1; steps <= 6; steps++) {
      const lights = new CaptiveLights(
        finish,
        0.71,
        finish === "normal" ? steps : undefined,
      );
      for (let frame = 0; frame < 120; frame++)
        lights.update(frame / 30, 1 / 30, rest, false);
      const points = lights.points
        .slice(0, lights.count.value)
        .map((p) => new Vector3(p.x, p.y, p.z));
      if (finish !== "normal" || steps === 1)
        assert.ok(points.shift()!.length() < 0.001);
      const centre = new Vector3();
      for (const point of points) {
        centre.add(point);
        assert.ok(Math.abs(point.length() - points[0].length()) < 0.002);
      }
      assert.ok(centre.length() < 0.001);
      if (points.length >= 4) {
        const normal = new Vector3().crossVectors(points[0], points[1]);
        assert.ok(points.some((p) => Math.abs(normal.dot(p)) > 0.03));
      }
    }
  }
});
