import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Static decorations share one vertex-coloured draw, independent of the physics world.
export class Woodland {
  readonly group = new T.Group();
  private parts: T.BufferGeometry[] = [];
  private seed = 803;
  random() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }
  add(geometry: T.BufferGeometry, p: T.Vector3, colour: string) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const c = new T.Color(colour),
      n = g.attributes.normal;
    const tint = new T.BufferAttribute(new Float32Array(n.count * 3), 3);
    for (let i = 0; i < n.count; i++) {
      const f = 0.66 + 0.32 * n.getY(i) + 0.14 * n.getX(i);
      tint.setXYZ(i, c.r * f, c.g * f, c.b * f);
    }
    g.setAttribute("color", tint);
    g.deleteAttribute("uv");
    this.parts.push(g.translate(p.x, p.y, p.z));
  }
  cord(points: T.Vector3[], radius: number, colour: string) {
    this.add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points),
        Math.max(3, points.length * 2),
        radius,
        5,
      ),
      new T.Vector3(),
      colour,
    );
  }
  finish() {
    this.group.add(
      new T.Mesh(
        mergeGeometries(this.parts),
        new T.MeshBasicMaterial({
          vertexColors: true,
          side: T.DoubleSide,
          fog: false,
          toneMapped: false,
        }),
      ),
    );
    this.parts = [];
    return this.group;
  }
}

export function wallPoint(side: number, x: number, y: number, z: number) {
  return new T.Vector3(side ? x : z, y, side ? z : x).add(
    new T.Vector3(-3.04, 0, -3.04),
  );
}
