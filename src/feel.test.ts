import { test } from "node:test";
import assert from "node:assert/strict";
import { Body, Sphere, Box, Vec3, World } from "cannon-es";
import {
  almost,
  release,
  MarbleFeel,
  rebound,
  personality,
  Journey,
} from "./feel";
import { createCollisionMaterials } from "./collision-materials";
import { PlayAreaSolver } from "./play-area-solver";
import { lightColor, clayColor } from "./palette";
import { contactTolerance } from "./matches";

function piece(x: number, color = 0, z = 1) {
  const body = new Body({
    mass: 1,
    position: new Vec3(x, 0.36, z),
    shape: new Sphere(0.36),
  });
  return { body, color, clearingAt: -1, pullUntil: 2 };
}

test("the solver gives fast landings spring and quiet hops less energy", () => {
  const world = new World();
  const materials = createCollisionMaterials(world);
  const feel = new MarbleFeel(true);
  const floor = new Body({
    shape: new Box(new Vec3(12, 0.15, 12)),
    material: materials.room,
  });
  floor.position.y = -0.15;
  world.addBody(floor);
  const ball = piece(1).body;
  ball.material = materials.forColor(0);
  world.addBody(ball);
  world.solver = new PlayAreaSolver(floor, feel);
  function land(color: number, speed: number, perfect = false) {
    feel.tune(ball, color, perfect);
    ball.position.y = 0.354;
    ball.velocity.set(0, -speed, 0);
    ball.aabbNeedsUpdate = true;
    world.step(1 / 90);
    return world.contacts[0].restitution;
  }
  assert.equal(land(0, 6), 0.55);
  assert.ok(land(0, 1) < 0.56);
  assert.ok(land(0, 0.1) < 0.12);
  assert.ok(land(lightColor, 6) > land(0, 6, true));
  assert.ok(land(clayColor, 6) < land(0, 6));
  assert.equal(rebound(10, personality(0)), rebound(-10, personality(0)));
  feel.enabled = false;
  assert.equal(land(clayColor, 6), 0.56);
  assert.equal(ball.mass, 1);
});

test("hard strikes move a stationary marble less while gentle taps are unchanged", () => {
  function strike(speed: number, enabled: boolean) {
    const world = new World();
    const materials = createCollisionMaterials(world);
    const feel = new MarbleFeel(enabled);
    feel.configure(world);
    world.solver = new PlayAreaSolver(new Body(), feel);
    const a = piece(0).body,
      b = piece(0.719).body;
    for (const body of [a, b]) {
      body.material = materials.forColor(0);
      feel.tune(body, 0, false);
      world.addBody(body);
    }
    a.velocity.x = speed;
    world.step(1 / 90);
    return b.velocity.x;
  }
  assert.equal(strike(2, true), strike(2, false));
  const ratio = strike(8, true) / strike(8, false);
  assert.ok(ratio > 0.9 && ratio < 0.95);
});

test("grazing hits transfer spin through friction and classic restores the baseline", () => {
  function graze(enabled: boolean) {
    const world = new World({ gravity: new Vec3(0, -9.8, 0) });
    const materials = createCollisionMaterials(world);
    const feel = new MarbleFeel(enabled);
    feel.configure(world);
    const a = piece(0).body,
      b = piece(0.71).body;
    for (const body of [a, b]) {
      body.material = materials.forColor(0);
      world.addBody(body);
    }
    a.velocity.set(3, 0, 4);
    world.step(1 / 90);
    return Math.abs(b.angularVelocity.y);
  }
  assert.ok(graze(true) > graze(false));
  const feel = new MarbleFeel(true);
  const body = piece(0).body;
  function roll(polished: boolean) {
    feel.tune(body, 0, polished);
    body.velocity.x = 1;
    feel.surface(body, 0.04, 1 / 90, true);
    return body.velocity.x;
  }
  assert.ok(roll(true) > roll(false));
});

test("a near miss closes by physical movement and cannot keep attracting", () => {
  const a = piece(0),
    b = piece(0.78),
    far = piece(-0.8);
  b.body.sleep();
  almost([a, b, far], 1, 0.72);
  assert.equal(a.body.position.x, 0);
  assert.ok(a.body.velocity.x > 0);
  assert.equal(b.body.velocity.x, -a.body.velocity.x);
  assert.equal(b.body.sleepState, Body.AWAKE);
  const speed = a.body.velocity.x;
  almost([a, b], 1.1, 0.72);
  assert.equal(a.body.velocity.x, speed);
  const world = new World();
  world.addBody(a.body);
  world.addBody(b.body);
  for (let i = 0; i < 20; i++) world.step(1 / 90);
  assert.ok(b.body.position.x - a.body.position.x <= 0.72 + contactTolerance);
});

test("the pull leaves settled, separating, special and cross-rail pairs alone", () => {
  for (const pair of [
    [piece(0), piece(0.78, 1)],
    [piece(0), piece(0.81)],
    [piece(0), piece(0.74)],
    [piece(0, lightColor), piece(0.78, lightColor)],
    [piece(0, clayColor), piece(0.78, clayColor)],
    [piece(-2.4), piece(-1.62)],
  ]) {
    almost(pair, 1, 0.72);
    for (const p of pair) assert.equal(p.body.velocity.x, 0);
  }
  const a = piece(0),
    b = piece(0.78);
  a.body.velocity.x = -0.15;
  almost([a, b], 1, 0.72);
  assert.equal(b.body.velocity.x, 0);
  a.body.sleep();
  b.body.sleep();
  almost([a, b], 1, 0.72);
  assert.equal(b.body.sleepState, Body.SLEEPING);
});

test("the push from a large clear stays bounded and local", () => {
  const a = piece(0),
    b = piece(0.72),
    far = piece(4),
    committed = piece(0.76);
  committed.clearingAt = 1;
  const group = [a, piece(0.08, 0, 0.65), piece(0.08, 0, 1.35)];
  release([...group, b, far, committed], group, 1);
  assert.ok(b.body.velocity.x > 0.4);
  assert.ok(b.body.velocity.length() <= 0.49001);
  for (const p of [...group, far, committed])
    assert.equal(p.body.velocity.length(), 0);
});

test("banks reject contact chatter and a return needs a real excursion", () => {
  const journey = new Journey();
  journey.bank(1, 0);
  journey.bank(1, 0.02);
  journey.bank(2, 0.03);
  assert.equal(journey.banks, 2);
  for (const x of [-2, -0.9, -2, 1]) journey.track(new Vec3(x, 0.36, 0));
  assert.equal(journey.returned, false);
  journey.track(new Vec3(-2, 0.36, 0));
  assert.equal(journey.returned, true);
});
