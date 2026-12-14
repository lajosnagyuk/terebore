import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { orbit } from "./orbit";
import { roomOffset, roomRotation } from "./room-feel";

for (const ember of [false, true]) {
  test(`${ember ? "Warship" : "Starship"} crosses both ports independently of frame count`, () => {
    const room = new T.Group();
    room.quaternion.copy(roomRotation);
    room.position.copy(roomOffset);
    const camera = new T.PerspectiveCamera(43, 1, 0.1, 70);
    camera.position.set(8, 8.1, 10);
    camera.lookAt(-0.5, 0.55, -0.5);
    const { space, update } = orbit(ember, { value: 0 }, camera, room);
    room.add(space);
    const globes = space.children.filter(
      (child) =>
        child instanceof T.Mesh && child.geometry instanceof T.SphereGeometry,
    );
    assert.equal(globes.length, 2);
    function positions(time: number) {
      update(time);
      return globes.map((body) =>
        body
          .getWorldPosition(new T.Vector3())
          .applyMatrix4(camera.matrixWorldInverse),
      );
    }
    const start = positions(0);
    const later = positions(92);
    for (const [i, p] of later.entries()) {
      assert.ok(p.z < -20 && p.z > -camera.far);
      assert.ok(p.x * start[i].x < 0);
    }
    for (let i = 0; i < 92; i++) positions(i);
    assert.deepEqual(positions(92), later);
    assert.deepEqual(positions(0), start);
  });
}
