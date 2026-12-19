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

test("a head-on impact compresses the pair, pulses once and rebounds into symmetry", () => {
  const lights = new CaptiveLights("normal", 0, 2);
  const [a, b] = lights.points;
  const normal = new Vector3(1, 0, 0);
  lights.update(0, 0, rest, false);
  const span = a.x - b.x;
  lights.impact(8, normal, normal);
  lights.update(0, 0.08, rest, false);
  assert.ok(a.x - b.x < span * 0.8);
  assert.ok(a.w > 1.4 && a.w === b.w);
  lights.update(0, 0.08, rest, false);
  lights.update(0, 0.02, rest, false);
  assert.ok(a.w < 1.06);
  let overshoot = false;
  for (let i = 0; i < 120; i++) {
    lights.update(0, 1 / 60, rest, false);
    if (a.x - b.x > span) overshoot = true;
  }
  assert.ok(overshoot);
  assert.ok(Math.abs(a.x - b.x - span) < 0.002);
});

test("opposite contact faces twist in opposite directions, then come to rest", () => {
  for (const sign of [-1, 1]) {
    const lights = new CaptiveLights("normal", 0, 2);
    lights.update(0, 0, rest, false);
    lights.impact(6, new Vector3(sign, 0, 0), new Vector3(6, 5, 0));
    lights.update(0, 0.08, rest, false);
    assert.ok(lights.points[0].y * sign < -0.03);
    for (let i = 0; i < 180; i++) lights.update(0, 1 / 60, rest, false);
    assert.ok(Math.abs(lights.points[0].y) < 0.005);
  }
});

test("rolling transfers spin gradually and the constellation coasts after stopping", () => {
  const lights = new CaptiveLights("normal", 0, 2);
  lights.update(0, 0, rest, false);
  const spin = new Vector3(0, 0, 10);
  lights.update(0, 1 / 60, rest, false, spin);
  assert.ok(lights.points[0].y > 0 && lights.points[0].y < 0.002);
  for (let i = 0; i < 20; i++) lights.update(0, 1 / 60, rest, false, spin);
  const start = lights.points[0].y;
  lights.update(0, 0.05, rest, false);
  assert.ok(lights.points[0].y > start);
});

test("repeated glancing blows stay contained and reduced motion clears all recoil", () => {
  const lights = new CaptiveLights("perfect", 0);
  const normal = new Vector3(1, 0, 0),
    velocity = new Vector3(20, 10, 0);
  lights.update(0, 0, rest, true);
  const before = lights.points.map((p) => p.clone());
  for (let i = 0; i < 70; i++) {
    lights.impact(20, normal, velocity);
    lights.update(i * 0.1, 0.1, velocity.negate(), false, velocity);
    for (const p of lights.points)
      assert.ok(Math.hypot(p.x, p.y, p.z) <= 0.61001);
  }
  lights.update(8, 0.1, rest, true, velocity);
  assert.deepEqual(lights.points, before);
  assert.equal(lights.count.value, maxLights);
});
