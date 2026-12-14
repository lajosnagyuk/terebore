import * as THREE from "three";
import { contactTexture } from "./contact-texture";
import { palette } from "./palette";

const capacity = 32;
const tints = palette.map((p) => new THREE.Color(p.color));

/** Age samples in simulation time so pausing freezes the entire stroke. */
export class Flight {
  private head = 0;
  private samples = Array.from({ length: capacity }, () => ({
    at: -10,
    point: new THREE.Vector3(),
    color: 0,
  }));
  private stamp = new THREE.Object3D();
  private alpha = new THREE.InstancedBufferAttribute(
    new Float32Array(capacity),
    1,
  );
  readonly mesh: THREE.InstancedMesh;
  constructor(rotation: THREE.Quaternion) {
    const geometry = new THREE.PlaneGeometry();
    geometry.setAttribute("fade", this.alpha);
    const material = new THREE.MeshBasicMaterial({
      map: contactTexture(),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    material.onBeforeCompile = (s) => {
      s.vertexShader =
        "attribute float fade; varying float opacityScale;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nopacityScale=fade;",
        );
      s.fragmentShader =
        "varying float opacityScale;\n" +
        s.fragmentShader.replace(
          "#include <opaque_fragment>",
          "diffuseColor.a*=opacityScale;\n#include <opaque_fragment>",
        );
    };
    this.mesh = new THREE.InstancedMesh(geometry, material, capacity);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.renderOrder = -1;
    this.stamp.quaternion.copy(rotation);
  }
  clear() {
    for (const sample of this.samples) sample.at = -10;
    this.mesh.count = 0;
  }
  update(now: number, point?: THREE.Vector3, color = 0, resonance = 0) {
    if (point) {
      const last = this.samples[(this.head + capacity - 1) % capacity];
      if (now - last.at >= 0.011) {
        const sample = this.samples[this.head];
        sample.point.copy(point);
        sample.at = now;
        sample.color = color;
        this.head = (this.head + 1) % capacity;
      }
    } else if (!this.mesh.count) return;
    let count = 0;
    for (const sample of this.samples) {
      const life = 1 - (now - sample.at) / (0.27 + 0.066 * resonance);
      if (life <= 0) continue;
      this.stamp.position.copy(sample.point);
      this.stamp.scale.setScalar(0.16 + 0.64 * life);
      this.stamp.updateMatrix();
      this.mesh.setMatrixAt(count, this.stamp.matrix);
      this.mesh.setColorAt(count, tints[sample.color]);
      this.alpha.setX(count++, 0.45 * life * life);
    }
    this.mesh.count = count;
    if (count) {
      this.mesh.instanceMatrix.needsUpdate = true;
      this.mesh.instanceColor!.needsUpdate = true;
      this.alpha.needsUpdate = true;
    }
  }
}
