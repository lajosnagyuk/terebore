import { test } from "node:test";
import assert from "node:assert/strict";
import {
  Rhythm,
  throwReadiness,
  clearScore,
  nextChain,
  extraLightPoints,
} from "./cadence";
test("rapid repeat clicks wait for a meaningful landing", () => {
  assert.equal(throwReadiness(0.3, true, 0), false);
  assert.equal(throwReadiness(1.2, false, 4), false);
  assert.equal(throwReadiness(1.2, true, 4), true);
  assert.equal(throwReadiness(1.2, false, 0.5), true);
});
test("a stray marble cannot hold up play indefinitely", () =>
  assert.equal(throwReadiness(2.2, false, 8), true));
test("banked clears and settling chains reward placement without reducing ordinary clears", () => {
  assert.equal(clearScore(3, false, 1), 30);
  assert.equal(clearScore(3, true, 1), 45);
  assert.equal(clearScore(4, false, 2), 55);
});

test("chain bonuses reward settling, not rushing the next throw", () => {
  assert.equal(nextChain(1, 0.8, true), 2);
  assert.equal(nextChain(1, 0.8, false), 1);
  assert.equal(nextChain(1, 3, true), 1);
});

test("Perfect bonuses add half of the match score per Perfect, with whole-point rounding", () => {
  assert.equal(clearScore(3, false, 1, 1), 45);
  assert.equal(clearScore(3, false, 1, 2), 60);
  assert.equal(clearScore(3, false, 1, 3), 75);
  assert.equal(clearScore(3, true, 1, 1), 68);
  assert.equal(clearScore(4, false, 2, 2), 110);
});

test("extra light value is multiplied with the match, even for wildcards", () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6, 7].map(extraLightPoints),
    [0, 0, 2, 4, 6, 8, 10, 12],
  );
  assert.equal(clearScore(3, false, 1, 0, 3 * extraLightPoints(6)), 60);
  assert.equal(clearScore(3, false, 1, 1, extraLightPoints(7)), 63);
});

test("a steady run shortens recovery to half a second then relaxes", () => {
  const rhythm = new Rhythm();
  for (let i = 0; i < 12; i++) {
    rhythm.strike(i * 0.95);
    if (i === 0) assert.equal(rhythm.interval, 1.15);
    if (i === 2) assert.equal(rhythm.interval, 0.99);
    if (i === 5) assert.equal(rhythm.interval, 0.84);
  }
  assert.equal(rhythm.interval, 0.69);
  assert.equal(throwReadiness(0.68, true, 0, rhythm.interval), false);
  assert.equal(throwReadiness(0.69, true, 0, rhythm.interval), true);
  assert.equal(throwReadiness(0.69, false, 5, rhythm.interval), false);
  assert.equal(rhythm.level(14), 0);
  rhythm.strike(14);
  assert.equal(rhythm.interval, 1.15);
  rhythm.reset();
  assert.equal(rhythm.level(15), 0);
});
