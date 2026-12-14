import test from "node:test";
import assert from "node:assert/strict";
import { Immersion, BouncePhrase } from "./resonance";

test("presence builds equally with rapid, thoughtful and irregular play", () => {
  for (const times of [
    [0, 45, 90],
    [0, 9, 33, 77, 89],
    Array.from({ length: 90 }, (_, i) => i),
  ]) {
    const room = new Immersion();
    assert.equal(room.level(99), 0);
    for (const t of times) room.attend(t);
    assert.ok(Math.abs(room.level(90) - 1) < 1e-10);
    assert.equal(room.level(120), 1);
  }
});
test("quiet time counts, then warmth holds, fades and resumes continuously", () => {
  const room = new Immersion();
  room.attend(0);
  assert.equal(room.level(30), 1 / 3);
  assert.equal(room.level(120), 1);
  assert.equal(room.level(210), 0.5);
  assert.equal(room.level(300), 0);
  room.attend(210);
  assert.equal(room.level(210), 0.5);
  room.reset();
  assert.equal(room.level(220), 0);
});
test("a single bounce train answers once and ignores contact chatter", () => {
  const phrase = new BouncePhrase();
  assert.deepEqual(
    [0, 0.4, 0.41, 0.65, 0.84, 1, 3, 3.3, 3.6].map((t) => phrase.strike(t)),
    [false, false, false, true, false, false, false, false, true],
  );
});
test("isolated and uneven impacts stay quiet", () => {
  const phrase = new BouncePhrase();
  for (const t of [0, 2, 4, 4.1, 4.9, 5.1, 6.8])
    assert.equal(phrase.strike(t), false);
});
