import { test } from "node:test";
import assert from "node:assert/strict";
import { readPile } from "./pile-music";

const marble = (color: number, x: number, z: number, y = 0.36, speed = 0) => ({
  color,
  lights: 1,
  clearingAt: -1,
  body: {
    position: { x, y, z },
    velocity: { lengthSquared: () => speed * speed },
  },
});

test("moving and clearing pieces leave rests in the pile music", () => {
  const empty = readPile([]);
  assert.equal(empty.total, 0);
  assert.deepEqual(
    readPile([marble(2, 0, 2, 3, 6), { ...marble(1, 1, 0), clearingAt: 3 }]),
    empty,
  );
  assert.ok(empty.steps.every((s) => !s.weight));
});

test("left and right placement, depth and height shape independent parts of the loop", () => {
  const pair = readPile([marble(0, -2, 1), marble(2, 1, -2, 1.12)]);
  assert.ok(pair.chord[0].pan < 0 && pair.chord[2].pan > 0);
  const beats = pair.steps.filter((s) => s.weight);
  assert.deepEqual(
    beats.map((s) => s.color),
    [0, 2],
  );
  assert.deepEqual(
    beats.map((s) => s.high),
    [false, true],
  );
  assert.ok(
    readPile([marble(1, 1, 1)]).tempo > readPile([marble(1, -2, -2)]).tempo,
  );
});
test("large piles stay level and charged pieces contribute more", () => {
  const one = marble(1, 0, 0);
  const chord = readPile(
    Array(100)
      .fill([one, { ...one, color: 3, lights: 7 }])
      .flat(),
  ).chord;
  assert.ok(chord[3].weight > chord[1].weight);
  assert.ok(Math.abs(chord.reduce((sum, c) => sum + c.weight, 0) - 1) < 1e-9);
});
