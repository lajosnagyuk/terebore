import {
  Color,
  DataTexture,
  FloatType,
  Matrix4,
  RGBAFormat,
  Vector3,
} from "three";
import { palette } from "./palette";

const colours = palette.map((p) => new Color(p.color));
function lightTable(size: number) {
  return new DataTexture(
    new Float32Array(size * 8),
    2,
    size,
    RGBAFormat,
    FloatType,
  );
}
export const lighting = {
  uSources: { value: lightTable(64) },
  uSourceCount: { value: 0 },
  uRoomToView: { value: new Matrix4() },
};

// Two floating-point texels per marble keep the shader independent of pile size.
export function updateLights(
  balls: readonly {
    color: number;
    lights: number;
    perfect: boolean;
    mesh: { position: Vector3 };
  }[],
  energy = 0,
) {
  lighting.uSourceCount.value = balls.length;
  if (!balls.length) return;
  if (balls.length > lighting.uSources.value.image.height) {
    lighting.uSources.value.dispose();
    lighting.uSources.value = lightTable(balls.length * 2);
  }
  const table = lighting.uSources.value;
  const data = table.image.data;
  balls.forEach((ball, i) => {
    const offset = i * 8;
    ball.mesh.position.toArray(data, offset);
    const finish = palette[ball.color].finish;
    data[offset + 3] = ball.perfect
      ? 1.8
      : finish === "clay"
        ? 0.12
        : finish === "light"
          ? 1.25
          : 1 + 0.1 * (ball.lights - 1);
    data[offset + 3] *= 1 + energy * 0.32;
    colours[ball.color].toArray(data, offset + 4);
  });
  table.needsUpdate = true;
}

export const lightShader = `
uniform highp sampler2D uSources;
uniform int uSourceCount;
uniform mat4 uRoomToView;
vec3 marbleLight(vec3 point,vec3 surface){
  vec3 sum=vec3(0.);
  for(int i=0;i<uSourceCount;i++){
    vec4 source=texelFetch(uSources,ivec2(0,i),0);
    vec3 delta=source.xyz-point;
    float r2=dot(delta,delta);
    float cosine=max(0.,dot(surface,delta))*inversesqrt(max(.001,r2));
    vec3 tint=texelFetch(uSources,ivec2(1,i),0).rgb;
    // Finite emitter radius softens inverse-square attenuation near contact.
    sum+=mix(tint,vec3(1.,.66,.35),.095)*source.w*cosine/(.13+r2);
  }
  return sum;
}
`;
