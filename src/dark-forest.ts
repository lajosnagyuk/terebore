import * as T from "three";
import { Woodland, wallPoint } from "./woodland";

export function darkForest(clock: { value: number }) {
  const scene = new Woodland();
  const embers = [];
  for (let side = 0; side < 2; side++) {
    const at = (x: number, y: number, z: number) => wallPoint(side, x, y, z);
    // The lower boughs reach out over the player, above the line of aim.
    for (let j = 0; j < 13; j++) {
      const x = j * 0.84;
      const root = at(x, 6.6 + scene.random() * 0.65, 0.02);
      const tip = at(
        x + 0.6,
        3.54 +
          1.26 * Math.exp(-0.06 * x * x) +
          0.42 * Math.cos(x * 1.73 + side) +
          0.45 * scene.random(),
        2.25 + scene.random(),
      );
      scene.cord(
        [
          root,
          root
            .clone()
            .lerp(tip, 0.5)
            .add(new T.Vector3(0, 0.32, 0)),
          tip,
        ],
        0.091,
        "#231a1d",
      );
      for (let i = 0; i < 85; i++) {
        const leaf = root.clone().lerp(tip, scene.random());
        leaf.add(
          new T.Vector3(
            scene.random() * 1.36 - 0.68,
            1.4 * scene.random() - 0.42,
            scene.random() * 1.35 - 0.68,
          ),
        );
        scene.add(
          new T.OctahedronGeometry(0.32)
            .scale(0.71, 1.34, 0.54)
            .rotateZ(scene.random() * 3),
          leaf,
          ["#0a1816", "#091216", "#0f2223", "#1c302c"][i % 4],
        );
      }
    }
    if (side) {
      // Rolled storm flap held up by a pair of leather straps.
      scene.add(
        new T.CylinderGeometry(0.125, 0.14, 2.43, 16).rotateZ(Math.PI / 2),
        at(4.68, 2.43, 0.17),
        "#925531",
      );
      for (const x of [3.92, 5.43]) {
        scene.add(
          new T.CylinderGeometry(0.145, 0.145, 0.109, 14).rotateZ(Math.PI / 2),
          at(x, 2.43, 0.17),
          "#452419",
        );
        scene.add(
          new T.BoxGeometry(0.098, 0.51, 0.03),
          at(x, 2.66, 0.31),
          "#55301c",
        );
        scene.add(
          new T.BoxGeometry(0.113, 0.072, 0.034),
          at(x, 2.61, 0.34),
          "#bf894b",
        );
      }
      // A taut ridge, canvas ties and brass eyelets at the edge of the fly.
      scene.cord(
        [at(0.12, 3.21, 0.07), at(3.25, 2.96, 0.07), at(6.42, 3.21, 0.07)],
        0.027,
        "#926337",
      );
      for (const x of [0.36, 3.25, 6.14]) {
        const y = 2.96 + 0.025 * (x - 3.25) ** 2;
        scene.add(
          new T.TorusGeometry(0.065, 0.016, 6, 16),
          at(x, y - 0.13, 0.057),
          "#c88d49",
        );
        scene.cord(
          [
            at(x, y - 0.13, 0.065),
            at(x + 0.01, y + 0.07, 0.088),
            at(x + 0.28, y + 0.55, 0.12),
          ],
          0.017,
          "#c8a26a",
        );
      }
      scene.cord(
        [at(6.32, 0.04, 0.065), at(6.37, 2.02, 0.065), at(6.42, 3.4, 0.065)],
        0.065,
        "#693c21",
      );
      scene.cord([at(6.42, 3.2, 0.1), at(7.85, 0.19, 0.11)], 0.018, "#b68b56");
    }
    for (const direction of side ? [1] : [-1, 1]) {
      const start = direction === 1 ? 0.35 : 6.6;
      const branch = (u: number) =>
        at(
          start + direction * u,
          (direction === 1 ? 3.32 : 2.44) +
            (direction === 1 ? 0.87 : 0.69) * Math.sqrt(u) +
            0.16 * Math.sin(3 * u + side),
          0.15 + 0.08 * Math.sin(u),
        );
      const trunk = new T.CatmullRomCurve3(
        Array.from({ length: 17 }, (_, i) => branch(i * 0.23)),
      );
      scene.add(
        new T.TubeGeometry(trunk, 25, 0.19, 8),
        new T.Vector3(),
        "#19171c",
      );
      for (let j = 0; j < 21; j++) {
        const u = scene.random() * 3.56;
        const origin = branch(u);
        const end = origin
          .clone()
          .add(
            new T.Vector3(
              scene.random() - 0.5,
              scene.random() * 1.2 - 0.35,
              scene.random() - 0.5,
            ),
          );
        scene.cord([origin, end], 0.036, "#191621");
        for (let k = 0; k < 15; k++) {
          const p = end
            .clone()
            .add(
              new T.Vector3(
                scene.random() - 0.5,
                scene.random() - 0.5,
                scene.random() - 0.5,
              ),
            );
          scene.add(
            new T.OctahedronGeometry(0.19)
              .scale(0.7, 1.54, 0.54)
              .rotateZ(scene.random() * 3),
            p,
            scene.random() < 0.6 ? "#0b191e" : "#142832",
          );
        }
      }
    }
    for (let j = 0; j < (side ? 0 : 6); j++) {
      const x = j < 2 ? 1.32 + j * 0.8 : 5.6 + (j - 2) * 0.31;
      const reach = (j % 2 === 0 ? 1 : -1) * (0.64 + scene.random() * 0.95);
      scene.cord(
        [
          at(x, 1.3, -0.11),
          at(x + 0.16 * reach, 0.47, 0.045),
          at(x + 0.55 * reach, 0.2, 0.13),
          at(x + reach, -0.16, 0.03),
        ],
        0.045 + scene.random() * 0.046,
        "#35241f",
      );
    }
    for (let j = 0; j < 36; j++) {
      const x = (side ? 6.48 : 1.2) + scene.random() * (side ? 4.5 : 10);
      const base = at(x, 0.69 + 0.07 * Math.sin(x * 4), 0.08);
      const scale = 0.23 + scene.random() * 0.36;
      for (let k = 0; k < 7; k++) {
        const leaf = new T.OctahedronGeometry(scale)
          .scale(0.13, 0.85, 0.08)
          .translate(0, 0.78 * scale, 0)
          .rotateZ((k - 3) * 0.45)
          .rotateY(side ? 0 : -1.57);
        scene.add(leaf, base, ["#122e29", "#1c3930", "#284332"][k % 3]);
      }
    }
    for (const x of side ? [6.92] : [2.56, 4.79, 7.52]) {
      const count = 1 + Math.floor(3 * scene.random());
      for (let i = 0; i < count; i++) {
        const size = (i === 0 ? 0.17 : 0.1) * (0.8 + 0.5 * scene.random());
        const offset = x + i * (0.21 + 0.055 * scene.random());
        const h = 0.75 + size * 1.7;
        scene.add(
          new T.CylinderGeometry(0.033, 0.056, size * 2.1, 7),
          at(offset, h - size, 0.23),
          "#926c47",
        );
        scene.add(
          new T.SphereGeometry(
            size,
            12,
            6,
            0,
            2 * Math.PI,
            0,
            Math.PI * 0.53,
          ).scale(1, 0.81, 1),
          at(offset, h, 0.23),
          side ? "#ac4927" : "#b57333",
        );
      }
    }
    for (let i = 0; i < 14; i++) {
      const p = at(
        1 + scene.random() * 8,
        0.45 + scene.random() * 2.5,
        0.4 + scene.random() * 0.65,
      );
      embers.push(...p.toArray());
    }
  }
  const dust = new T.BufferGeometry();
  dust.setAttribute("position", new T.Float32BufferAttribute(embers, 3));
  scene.group.add(
    new T.Points(
      dust,
      new T.ShaderMaterial({
        uniforms: { clock },
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `
      uniform float clock;
      varying float heat;
      void main(){
        float seed=position.x*7.+position.z*19.;
        float age=fract(clock*.23+seed);
        vec3 p=position+vec3(.21*sin(seed+clock),age*1.45,.25*cos(seed+clock));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=clamp(118./gl_Position.w,5.,13.);
        heat=sin(age*3.14159)*(.5+.5*sin(seed*3.+clock*2.));
      }`,
        fragmentShader: `varying float heat;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(1.,.44,.09,heat*(exp(-80.*d*d)+.24*exp(-18.*d*d)));
      }`,
      }),
    ),
  );
  return scene.finish();
}

export const forestShader = `
if(uSetting==10.){
  float x=gap.x+gap.z,y=gap.y;
  float flicker=.83+.089*sin(uBreeze*8.)+.06*sin(uBreeze*17.)+.05*sin(uBreeze*4.6);
  vec3 fire=vec3(.034,.009,.002)*flicker;
  diffuseColor.rgb*=vec3(.08,.07,.055);
  if(n.y>.99&&gap.y<.01){
    float soil=.72+.065*sin(x*7.+sin(gap.z*5.)*3.)+.025*sin(32.*gap.x+14.*gap.z);
    diffuseColor.rgb=(vec3(.002,.003,.006)+fire*.46*smoothstep(4.,13.,x))*soil;
    if(y>.002)diffuseColor.rgb=vec3(.001,.006,.005);
  }
  if(abs(n.y)<.01&&min(gap.x,gap.z)<.015){
    float u=x+.09*sin(y*1.75+2.*x)+.15*exp(-y)*sin(6.*x);
    float rim=3.18+.65/(.35+y)+.13*sin(2.*y+n.x);
    float bark=min(u-rim,5.13-u);
    if(n.z>.9)bark=min(u-1.18,7.85-u);
    float ridge=2.96+.025*(x-3.25)*(x-3.25);
    if(y>3.7&&bark>0.){
      gardenSky=true;
      diffuseColor.rgb=vec3(.001,.003,.004);
    }else if(n.z>.9&&x<6.4&&y<ridge){
      // Firelight catches the folds in the canvas. The projected marble light
      // is added by the same surface pass as the neighbouring bark.
      float sag=ridge-y;
      float seam=abs(mod(x-.36+1.445,2.89)-1.445);
      float folds=sin(x*8.+.58*sin(y*2.4))+sin(x*13.+sag*1.3);
      float crease=abs(sin(12.*seam/(1.+sag)+.16*sin(3.*y)));
      float cloth=.86+.052*folds-.34*exp(-seam*2.)*crease;
      float shade=smoothstep(.0,.66,x)*smoothstep(.0,.76,y)*smoothstep(.0,.91,sag);
      float bounce=exp(-.48*abs(x-4.28)-.8*abs(y-1.46));
      vec3 canvas=vec3(.036,.018,.013)+vec3(.18,.051,.008)*bounce*flicker;
      canvas*=cloth*(.36+.64*shade);
      float flap=max(abs(x-4.68)-1.07,abs(y-1.92)-.48);
      if(flap<0.){
        canvas*=vec3(.16,.25,.35);
        canvas+=vec3(.009,.015,.025)*smoothstep(.0,.21,-flap);
        canvas*=.84+.16*cos(x*77.)*cos(y*77.);
      }
      if(abs(flap)<.035)canvas*=.28;
      float hem=min(min(seam,sag),abs(y-.24));
      canvas*=.46+.54*smoothstep(.036,.062,hem);
      if(abs(hem-.074)<.012&&fract((x+y)*7.)<.62)canvas+=vec3(.082,.039,.012);
      if(y<.23)canvas*=.35;
      diffuseColor.rgb=canvas;
    }else
    if(bark<0.||y<.76){
      float grain=y<.76&&bark>.0?y+.05*sin(x*2.):u;
      float grainLight=.58+.19*sin(16.*grain+sin(7.*grain))+.09*cos(48.*grain)+.16*sin(6.*grain);
      grainLight*=.45+.55*abs(sin(3.6*grain+.28*sin(y*2.)));
      float lit=exp(-.68*y)*(.48+.42*cos(4.*u+y));
      diffuseColor.rgb=(vec3(.021,.012,.011)+fire*lit*1.64+vec3(.008,.026,.036)*exp(-abs(bark)*7.))*grainLight;
    }else{
      gardenSky=true;
      vec3 mist=mix(vec3(.012,.033,.056),vec3(.0008,.002,.012),smoothstep(1.45,5.6,y));
      float depthFade=smoothstep(.76,1.96,y);
      float across=x+9.*n.x;
      vec2 cell=vec2(across,y)*2.;
      float star=fract(sin(dot(floor(cell),vec2(87.2,91.1)))*723.7);
      mist+=vec3(.43,.64,.91)*pow(star,5.)*(1.-smoothstep(.0,.046,length(fract(cell)-.5)));
      for(int layer=0;layer<3;layer++){
        float z=float(layer);
        float a=across*(1.75-z*.42)+z*11.5;
        float rand=fract(sin(floor(a)*51.74)*93.11);
        float high=1.57+z*.39+rand*1.87;
        float v=high-y;
        float edge=abs(fract(a)-.33-.32*rand);
        float width=min(.57,v*(.17+.15*fract(4.5*v)))+.024*sin(63.*v+12.*a);
        if(v>0.&&edge<width)mist=mix(mist,vec3(.001,.003,.007),.37+z*.21);
      }
      diffuseColor.rgb=mist*(.22+.78*depthFade);
    }
  }
}`;
