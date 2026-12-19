import { CaptiveLights, maxLights } from "./captive-lights";
import { lighting, lightShader } from "./marble-light";
import { night, keySide } from "./views";
import type { BallFinish } from "./palette";
import * as THREE from "three";

// Bake soft studio reflections once. Sorted front surfaces transmit the actual
// scene behind them, with thickness-dependent opacity and no extra render pass.
function studioMatcap() {
  const size = 256,
    data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const nx = (x / (size - 1)) * 2 - 1,
        ny = (y / (size - 1)) * 2 - 1;
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const key = Math.max(0, -nx * 0.38 + ny * 0.58 + nz * 0.72);
      const bounce = Math.max(0, -ny) * 0.12;
      const shade = Math.min(
        1,
        0.25 +
          THREE.MathUtils.smoothstep(key, 0, 0.52) * 0.25 +
          THREE.MathUtils.smoothstep(key, 0.48, 0.96) * 0.36 +
          bounce,
      );
      const highlight = Math.exp(
        -(((nx + 0.32) / 0.3) ** 2 + ((ny - 0.43) / 0.4) ** 2) * 2,
      );
      const softbox =
        Math.exp(-((nx + 0.4) ** 2 / 0.1 + (ny - 0.42) ** 2 / 0.15)) * 0.1;
      // Deepen the unlit side, tapering back to the original daylight shading.
      const shaded =
        shade * (0.9 + 0.1 * THREE.MathUtils.smoothstep(key, 0, 0.52));
      const i = (y * size + x) * 4;
      data[i] =
        data[i + 1] =
        data[i + 2] =
          Math.round(Math.pow(shaded, 1 / 2.2) * 255);
      data[i + 3] = Math.round(
        Math.min(1, highlight * 0.18 + softbox * 0.7) * 255,
      );
    }
  const texture = new THREE.DataTexture(data, size, size);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
function pigmentClouds() {
  const size = 256,
    data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2,
        v = (y / size) * Math.PI;
      const wave = Math.sin(u * 2 + Math.sin(v * 3 + Math.sin(u)) * 1.1);
      // Bake a twisting glass cane into the rotating pigment map.
      const cloud = wave * Math.sin(v) ** 2;
      const value = Math.round(
        Math.min(
          255,
          236 + cloud * 17 + Math.sin(u * 3 + v * 2) * Math.sin(v) * 4,
        ),
      );
      const i = (y * size + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = value;
      const bend =
        Math.sin(u + 0.72 * Math.cos(v * 2)) * Math.sin(v) + 0.28 * Math.cos(v);
      data[i + 3] = Math.round(
        255 * (1 - THREE.MathUtils.smoothstep(Math.abs(bend), 0.035, 0.21)),
      );
    }
  const texture = new THREE.DataTexture(data, size, size);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
const matcap = studioMatcap(),
  map = pigmentClouds();
export function createMarbleMaterial(
  color: string,
  variant = Math.random(),
  finish: BallFinish = "normal",
  sparks = new CaptiveLights(finish, variant * 6.28),
) {
  const tint = new THREE.Color(color);
  tint.offsetHSL(
    (variant - 0.5) * 0.012,
    (variant - 0.5) * 0.035,
    (variant - 0.5) * 0.025,
  );
  const material = new THREE.MeshMatcapMaterial({
    color: tint,
    matcap,
    map,
    toneMapped: false,
    transparent: true,
    depthWrite: false,
  });
  material.userData.sparks = sparks;
  const glow = { value: 0 };
  material.userData.glow = glow;
  const compression = { value: 0 };
  const impactNormal = { value: new THREE.Vector3(0, 1, 0) };
  material.userData.compression = compression;
  material.userData.impactNormal = impactNormal;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSparks = { value: sparks.points };
    shader.uniforms.uSparkCount = sparks.count;
    shader.uniforms.uNight = night;
    shader.uniforms.uSide = keySide;
    shader.uniforms.uLuminescence = { value: finish === "light" ? 0.16 : 0 };
    shader.uniforms.uPerfect = { value: finish === "perfect" ? 1 : 0 };
    shader.uniforms.uMatte = { value: finish === "clay" ? 0.8 : 0 };
    shader.uniforms.uCelebration = glow;
    shader.uniforms.uCompression = compression;
    shader.uniforms.uImpactNormal = impactNormal;
    shader.vertexShader =
      "uniform float uCompression; uniform vec3 uImpactNormal;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ntransformed = transformed * (1.0 + uCompression * .5) - uImpactNormal * dot(transformed, uImpactNormal) * uCompression * 1.5;",
      );
    Object.assign(shader.uniforms, lighting);
    shader.fragmentShader =
      lightShader +
      `uniform int uSparkCount; uniform vec4 uSparks[${maxLights}];\n` +
      "uniform bool uNight;uniform float uSide;uniform float uPerfect; uniform float uCelebration; uniform float uLuminescence; uniform float uMatte;\n" +
      shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#ifdef USE_MATCAP",
      `
      if(uSide<0.)uv.x=1.-uv.x;
      #ifdef USE_MATCAP`,
    );
    // A thick shell has its longest optical path just inside the silhouette.
    // Keep a narrow ink edge; the soft inner crescent gives a sense of depth.
    shader.fragmentShader = shader.fragmentShader.replace(
      "vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;",
      `
      float facing = clamp(abs(dot(normal, viewDir)), 0.0, 1.0);
      // Filter the thin optical features over the projected pixel footprint.
      float footprint=min(.34,fwidth(facing));
      float shoulder=(facing-.40)/(.22+.18*footprint);
      float shell=exp(-shoulder*shoulder);
      float innerWall = exp(-pow(abs(facing - 0.61) / 0.15, 2.0));
      float lowerLight = (1.0 - smoothstep(-0.65, 0.30, normal.y));
      vec3 pigment = diffuseColor.rgb;
      vec3 cloudyTint = mix(pigment, vec3(1.0, 0.91, 0.78), 0.15);
      vec3 outgoingLight = pigment * matcapColor.rgb;
      float cane = sampledDiffuseColor.a * (1.-uMatte) * facing * facing;
      outgoingLight += cane*(pigment*.36+vec3(.074,.062,.043));
      // Milkiness in the cavity, rich colour through the thicker shoulder.
      outgoingLight = mix(outgoingLight, cloudyTint, facing * facing * (0.22 + (1.0 - sampledDiffuseColor.r) * 0.24));
      vec2 litNormal=vec2(normal.x*uSide,normal.y);
      float key=dot(vec3(litNormal,normal.z),vec3(-.52,.69,.5));
      outgoingLight*=mix(vec3(.67,.73,.87),vec3(1.13,1.08,1.),smoothstep(-.18,.83,key));
      outgoingLight *= 1.0 - shell * 0.17;
      outgoingLight = mix(outgoingLight, cloudyTint, (1.0 - facing) * 0.10);
      outgoingLight += cloudyTint * innerWall * (0.025 + lowerLight * 0.10);
      // Light carried around the shell makes a coloured halo beneath the rim.
      float halo = exp(-pow(abs(facing - 0.24) / (.13+.23*footprint), 2.0));
      outgoingLight += mix(pigment, vec3(1.0, 0.94, 0.78), 0.34)
        * halo * (0.06 + lowerLight * 0.23);
      outgoingLight = mix(outgoingLight, vec3(1.0, 0.98, 0.94), matcapColor.a * (1.0 - uMatte));
      vec2 glint=(litNormal-vec2(-.36,.48))*vec2(6.,10.);
      float d=length(glint),spark=length(litNormal-vec2(-.12,.58));
      float aa=max(.14,.48*fwidth(d)),soft=max(.012,.48*fwidth(spark));
      float reflection=.91*(1.-smoothstep(.81-aa,.81+aa,d))+.55*(1.-smoothstep(.047-soft,.047+soft,spark));
      outgoingLight+=(1.-uMatte)*(reflection+.1*exp(-.38*d*d))*vec3(1.,.97,.89);
      float edge=smoothstep(.035,.21+footprint*.44,facing);
      outgoingLight=mix(pigment*.26,outgoingLight,edge);
      outgoingLight = mix(outgoingLight, cloudyTint, uLuminescence);
      outgoingLight += cloudyTint * uLuminescence * 0.25;
      if(uSparkCount>0 || uNight){
        float r2=max(0.,1.-facing*facing);
        // Resolve the point of light even on distant marbles.
        vec2 axis=(normal-facing*viewDir).xy;
        float pixel=max(length(dFdx(axis)),length(dFdy(axis)));
        float energy=0.;
        vec3 cores=vec3(0.);
        // Project soft billboards inside the shell in the existing glass pass.
        for(int i=0;i<uSparkCount;i++){
          vec4 spark=uSparks[i];
          vec2 offset=axis-(spark.xy-viewDir.xy*spark.z);
          float dist=dot(offset,offset);
          float mainStar=i==0?max(uPerfect,step(.1,uLuminescence)):0.;
          float nearSide=smoothstep(-.52,.4,spark.z);
          float size=uSparkCount==1?1.:mix(.17,.38,nearSide)+.91*mainStar;
          float centre=1./(1.+dist/(.008*size+.24*pixel*pixel));
          float brightness=spark.w*(uSparkCount==1?1.:mix(.17,1.18,max(nearSide,mainStar)));
          float warmth=max(mainStar, max(0.,spark.w-1.));
          cores+=mix(vec3(1.,.95,.82),vec3(1.,.67,.23),warmth)*brightness*(2.75*centre*centre+.42*centre);
          energy+=brightness*size/(1.+25.*dist/size);
        }
        vec3 light=vec3(0.);
        if(uSourceCount>0){
          mat3 toRoom=transpose(mat3(uRoomToView));
          light=marbleLight(toRoom*(-vViewPosition-uRoomToView[3].xyz),toRoom*normal);
        }
        float glass=1.-uMatte;
        outgoingLight*=mix(uNight?.29:.54,.105,step(.1,uLuminescence));
        vec3 tint=mix(pigment,vec3(.15,.17,.22),step(.1,uLuminescence));
        float spread=(uNight?4.8:3.1)/sqrt(max(1.,float(uSparkCount)*.38));
        outgoingLight+=(tint*(.035+spread*energy+.26/(1.+6.*r2))*glass+cores)*smoothstep(.0,.52,facing);
        // Light grazing the glass catches a thin arc on the lower rim.
        outgoingLight+=mix(pigment,vec3(1.),.16)*halo*glass*(.15+.48*lowerLight);
        outgoingLight+=(.038+.065*pigment)*light/(1.+.22*light);
        if(uPerfect>.5){
          vec3 heart=uSparks[0].xyz;
          float dHeart=length(axis-heart.xy+viewDir.xy*heart.z);
          outgoingLight=mix(outgoingLight,vec3(1.,.68,.16),1.-smoothstep(.055,.18,dHeart));
        }
      }
      // Perfect marbles carry a broader second layer of light.
      float core = pow(facing, uNight ? 78. : 24.) * uPerfect;
      float coreHalo = pow(facing, 8.0) * uPerfect;
      outgoingLight = mix(outgoingLight, vec3(1.0, 0.98, 0.94), coreHalo * 0.2366);
      outgoingLight = mix(outgoingLight, vec3(1.0, 0.94, 0.78), core * 0.44616);
      outgoingLight = mix(outgoingLight, vec3(1.0,.91,.67), uCelebration*.46);
      // Visual shell walls occupy 38.4% of the outer radius.
      // Optical thickness is independent of collision geometry.
      // Beer–Lambert absorption preserves a dense rim and a translucent centre.
      float innerChord = sqrt(max(0.0, facing * facing - (1.0 - .616 * .616)));
      float shellDistance = 2.0 * (facing - innerChord);
      float cloud = sampledDiffuseColor.r;
      // Face-on transmission increases 20%; grazing views stay milky.
      // Cap transmission so stacked shells rapidly hide distant room detail.
      float window = smoothstep(0.30, 1.0, facing);
      float transmission = min(0.28, 1.3 * exp(-max(shellDistance, 0.768) * 1.2 * (2.1 + (1.0 - cloud) * 2.0))
        * mix(0.25, 1.20, window * window));
      transmission *= smoothstep(0.10, 0.36, facing);
      // Surface reflections and match flashes remain on the front of the shell.
      transmission *= 1.0 - matcapColor.a;
      transmission *= 1.0 - uCelebration * .8;
      transmission *= 1.0 - uMatte * 0.45;
      if(uSparkCount>0) transmission *= 1.-smoothstep(.68,.96,facing);
      // Facing squared approaches zero almost linearly at a sphere's edge.
      // Feather only the last partial pixel, even as resolution adapts.
      float rim=facing*facing;
      float width=max(.0001,length(vec2(dFdx(rim),dFdy(rim))));
      diffuseColor.a=(1.-transmission)*mix(.48,1.,smoothstep(0.,.82*width,rim));

      `,
    );
  };
  return material;
}
