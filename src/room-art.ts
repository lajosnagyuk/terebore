import { lighting, lightShader } from "./marble-light";
import { night, setting, breeze, viewShader } from "./views";
import { leftCut, rightCut } from "./interiors";
import * as THREE from "three";

export const warmth = { value: 0 },
  daylight = { value: 0 },
  sunrise = { value: 1 };
/** Room-local daylight and baked-style occlusion, evaluated in the existing surface pass. */
export function roomMaterial(color: string, worldToRoom = new THREE.Matrix4()) {
  const material = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uNight: night,
      uSetting: setting,
      uBreeze: breeze,
      uLeftCut: leftCut,
      uRightCut: rightCut,
    });
    shader.uniforms.uWarmth = warmth;
    shader.uniforms.uDusk = daylight;
    shader.uniforms.uSunrise = sunrise;
    shader.uniforms.uWorldToRoom = { value: worldToRoom };
    shader.vertexShader =
      "uniform mat4 uWorldToRoom; varying vec3 vRoomPosition; varying vec3 vRoomNormal;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvRoomPosition=(uWorldToRoom*modelMatrix*vec4(transformed,1.0)).xyz; vRoomNormal=mat3(uWorldToRoom*modelMatrix)*normal;",
      );
    Object.assign(shader.uniforms, lighting);
    shader.fragmentShader =
      lightShader +
      "uniform bool uNight;uniform vec4 uLeftCut,uRightCut; uniform float uSetting,uBreeze;uniform float uDusk,uSunrise,uWarmth; varying vec3 vRoomPosition; varying vec3 vRoomNormal;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
   vec3 n = normalize(vRoomNormal) * (gl_FrontFacing ? 1.0 : -1.0);
   vec3 gap = max(vec3(vRoomPosition.x + 3.04, vRoomPosition.y, vRoomPosition.z + 3.04), vec3(0.0));
   vec3 adjacent = vec3(1.0) - abs(n);
   float broadOcclusion = dot(exp(-gap * 1.65), adjacent);
   float contactOcclusion = dot(exp(-gap * 14.0), adjacent);
   float daylight = .87 + .15 * max(0.0, dot(n, normalize(vec3(-.45, 1.0, .65))));
   diffuseColor.rgb *= daylight * (1.0 - min(.34, broadOcclusion * .14 + contactOcclusion * .05));
   // A wash of window light across the plaster, cooler at the foot of the walls.
   float wash = smoothstep(0.,7.,gap.y+.24*gap.x-.18*gap.z);
   diffuseColor.rgb*=mix(vec3(.965,.98,1.),vec3(1.12,1.09,1.04),wash);
   // Low, broad light on the floor, falling away towards the rail.
   if (n.y>.99 && abs(vRoomPosition.y)<.002) {
     float windowLight = 1.-smoothstep(.7,4.5,abs(gap.x*.46+gap.z*.88-6.8));
     diffuseColor.rgb*=mix(vec3(.97,.95,.94),vec3(1.105,1.084,1.04),windowLight);
   }
   bool gardenSky=false;
   ${viewShader}
   if(!uNight){
     // Cool the shaded surfaces while keeping the daylight near windows.
     diffuseColor.rgb*=mix(vec3(.57,.59,.68),vec3(.88,.86,.84),smoothstep(0.,5.,gap.y));
   }
   if(!gardenSky && uSourceCount>0){
     vec3 light=marbleLight(vRoomPosition,n)*(uNight?.082:.047);
     diffuseColor.rgb+=light/(1.+light*1.5);
   }
   // Contact at the skirting and a soft shadow cast by the retaining rail.
   if(n.y>.99 && abs(vRoomPosition.y)<.01){
     float rail=gap.x+gap.z-5.08;
     float foot=min(gap.x,gap.z);
     float shade=.32*exp(-foot*4.)+.36*exp(-abs(rail)*9.);
     shade+=.18*(1.-smoothstep(.08,.53,abs(rail-.16)));
     diffuseColor.rgb*=1.-shade*vec3(1.,.95,.79);
   }
   diffuseColor.rgb*=mix(vec3(1.),vec3(1.055,.93,.81),uDusk);
  `,
      );
  };
  return material;
}

/** Room ink belongs behind translucent shells, regardless of an edge's sort centre. */
export function roomOutline(
  geometry: THREE.BufferGeometry,
  color: string,
  opacity: number,
) {
  const line = new THREE.LineSegments(
    geometry,
    new THREE.LineBasicMaterial({
      color,
      opacity,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  // Opaque room first, then ink, contact shadows (-1), and sorted shells (0).
  line.renderOrder = -2;
  return line;
}
