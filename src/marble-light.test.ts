import { ColorDraw } from "./color-selection";
import { test } from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { lighting, updateLights } from "./marble-light";
import { clayColor, lightColor } from "./palette";

test("marble lights follow moving sources, preserve finish intensity and clear with the pile", () => {
  const ball = (color: number, perfect = false) => ({
    ...draw.capture(color, perfect),
    mesh: { position: new Vector3(1, 2, 3) },
  });
  const draw = new ColorDraw();
  const balls = [
    ball(0),
    ball(0, true),
    ball(clayColor),
    ball(lightColor),
    ball(1),
  ];
  updateLights(balls);
  const data = lighting.uSources.value.image.data;
  assert.ok(data[11] > data[3]);
  assert.ok(data[19] < data[3]);
  assert.ok(data[27] > data[3]);
  assert.ok(data[4] > data[6] && data[36] < data[38]);
  draw.recordMatch([0]);
  balls.push(ball(0));
  balls[0].mesh.position.x = -2;
  updateLights(balls);
  assert.equal(data[0], -2);
  assert.equal(data[3], 1);
  assert.ok(data[43] > data[3] && data[43] < data[11]);
  updateLights(Array(70).fill(balls[0]));
  assert.equal(lighting.uSourceCount.value, 70);
  assert.equal(lighting.uSources.value.image.data[69 * 8], -2);
  updateLights([]);
  assert.equal(lighting.uSourceCount.value, 0);
});
