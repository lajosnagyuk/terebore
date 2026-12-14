import { harbour } from "./harbour";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { daylight, sunrise, warmth } from "./room-art";

const uprights = [-2.61, 1.15, 4.91, 8.67];
const crossbars = [0.93, 4.59, 7.98];

export function hitsPane(
  surface: string,
  { x, y, z }: { x: number; y: number; z: number },
) {
  if (surface === "left") {
    return (
      z > uprights[0] &&
      z < uprights[uprights.length - 1] &&
      y > crossbars[0] &&
      y < crossbars[crossbars.length - 1] &&
      uprights.every((bar) => Math.abs(z - bar) > 0.08) &&
      crossbars.every((bar) => Math.abs(y - bar) > 0.08)
    );
  }
  return (
    surface === "right" &&
    y > 3.84 &&
    y < 5.66 &&
    x > -2.28 &&
    x < 4.83 &&
    Math.abs(x - 0.89) > 0.075
  );
}

// All furniture is outside the inclined play space. Bake its transforms and
// colours into a single static mesh so the little details cost no extra draws.
export function kitchen(
  bay: T.Texture,
  renderer: T.WebGLRenderer,
  time: { value: number },
  nook = false,
) {
  const interior = new T.Group();
  // The other end of the worktop faces the adjacent window.
  if (!nook) {
    interior.rotation.y = Math.PI / 2;
    interior.scale.x = -1;
  }
  const parts: T.BufferGeometry[] = [];
  const wood = "#955632",
    oak = "#c7864c",
    edge = "#663e2c",
    cream = "#ffe5ad",
    sage = "#466963",
    dark = "#274442";
  function put(
    g: T.BufferGeometry,
    color: string,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    g.rotateX(rx);
    g.rotateZ(rz);
    g.rotateY(ry);
    g.translate(x, y, z);
    const flat = g.index ? g.toNonIndexed() : g;
    const tint = new T.Color(color),
      colors = new Float32Array(flat.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
    flat.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts.push(flat);
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    turn = 0,
  ) {
    put(new T.BoxGeometry(w, h, d), c, x, y, z, 0, turn);
  }
  function pot(
    x: number,
    y: number,
    z: number,
    base: number,
    top: number,
    h: number,
    c: string,
  ) {
    put(new T.CylinderGeometry(top, base, h, 32), c, x, y + h / 2, z);
  }
  function oval(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    angle = 0,
  ) {
    put(
      new T.SphereGeometry(1, 16, 10).scale(w, h, d),
      c,
      x,
      y,
      z,
      0,
      0,
      angle,
    );
  }
  function bowls(x: number, y: number, z: number, count: number) {
    for (let i = 0; i < count; i++) {
      pot(x, y + i * 0.14, z, 0.3, 0.68, 0.36, "#efe2c4");
      pot(x, y + i * 0.14 + 0.31, z, 0.68, 0.68, 0.05, "#336478");
    }
  }
  function jug(x: number, y: number, z: number, c: string) {
    pot(x, y, z, 0.38, 0.5, 0.25, c);
    pot(x, y + 0.25, z, 0.5, 0.58, 0.77, c);
    pot(x, y + 1.02, z, 0.58, 0.34, 0.26, c);
    pot(x, y + 1.28, z, 0.34, 0.38, 0.31, c);
    for (const band of [0.31, 0.4, 0.92])
      pot(
        x,
        y + band,
        z,
        0.51 + (band - 0.25) * 0.104,
        0.513 + (band - 0.25) * 0.104,
        0.024,
        "#875334",
      );
    pot(x, y + 1.59, z, 0.42, 0.42, 0.07, c);
    put(
      new T.TorusGeometry(0.41, 0.076, 8, 28).scale(0.82, 1.22, 1),
      c,
      x + 0.59,
      y + 0.89,
      z,
    );
  }
  // A potted citrus tree on the sill. Curved sprays of alternating leaves.
  function plant(x: number, y: number, z: number) {
    pot(x, y, z, 0.41, 0.61, 0.93, "#ac5032");
    pot(x, y + 0.81, z, 0.66, 0.66, 0.2, "#cd7041");
    pot(x, y + 1.01, z, 0.56, 0.56, 0.02, "#513827");
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4;
      const start = new T.Vector3(x, y + 1, z);
      const tip = new T.Vector3(
        x + Math.sin(a) * 1.19,
        y + 2.33 + 0.83 * Math.cos(i * 1.73),
        z + Math.cos(a) * 0.6,
      );
      const path = new T.QuadraticBezierCurve3(
        start,
        new T.Vector3(x, y + 2.28, z),
        tip,
      );
      put(new T.TubeGeometry(path, 9, 0.023, 5, false), "#66512d", 0, 0, 0);
      for (let j = 0; j < 8; j++) {
        const p = path.getPoint(0.35 + j * 0.09),
          sign = j % 2 ? 1 : -1;
        oval(
          p.x + sign * 0.17,
          p.y + 0.075,
          p.z,
          0.27,
          0.093,
          0.104,
          ["#486431", "#819343", "#adad51", "#395436"][(i + j) % 4],
          sign * (0.22 + 0.55 * Math.sin(i + j)),
        );
      }
      if (i % 3 === 0)
        oval(
          tip.x,
          tip.y - 0.18,
          tip.z + 0.11,
          0.16,
          0.21,
          0.16,
          "#ffbe33",
          0.36,
        );
    }
  }
  // The front of the woodwork and the pane share the wall's contact plane.
  // All the window depth, including the plant, is on the outdoor side.
  const outside = new T.Mesh(
    new T.PlaneGeometry(26, 17.33),
    new T.MeshBasicMaterial({ map: bay, toneMapped: false }),
  );
  outside.position.set(-9, 2.82, -3.28);
  outside.rotation.y = 0.88;
  if (nook) harbour(outside, 6, time);
  interior.add(outside);
  for (const z of uprights) {
    box(-3.25, 4.45, z, 0.42, 7.2, 0.155, wood);
    box(-3.073, 4.45, z - 0.079, 0.065, 7.2, 0.042, cream);
  }
  for (const y of crossbars) {
    box(-3.25, y, 3.03, 0.42, 0.16, 11.44, oak);
    box(-3.075, y + 0.067, 3.03, 0.07, 0.037, 11.44, cream);
  }
  for (const z of [-2.72, 8.78]) box(-3.58, 4.45, z, 1.045, 7.2, 0.17, edge);
  box(-4.06, 0.81, 3.03, 2.04, 0.23, 11.53, oak);
  box(-4.06, 0.925, 3.03, 2.02, 0.04, 11.48, cream);
  if (nook) plant(-4.32, 0.95, -0.98);
  else {
    outside.position.set(-9, 1.48, -8.54);
    outside.rotation.y = 1.24;
    jug(-4.12, 0.95, 1.89, "#bb6342");
    bowls(-4.12, 0.95, 3.42, 2);
  }
  const glass = new T.Mesh(
    new T.PlaneGeometry(11.28, 7.05),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v;void main(){
        float r=v.x+.29*v.y;
        float shine=1.-smoothstep(.01,.094,abs(r-.81));
        float rim=1.-smoothstep(.0,.08,min(v.x,1.-v.x));
        gl_FragColor=vec4(.92,.98,1.,.071+.115*shine+.18*rim);
      }`,
    }),
  );
  glass.position.set(-3.04, 4.455, 3.03);
  glass.rotation.y = Math.PI / 2;
  glass.renderOrder = -3;
  interior.add(glass);
  // Crockery is recessed behind the flush glazed cupboard doors.
  box(1.28, 5.84, -4.95, 7.5, 4.4, 0.24, dark);
  for (const x of [-2.39, 4.95]) box(x, 5.84, -3.96, 0.16, 4.4, 1.8, wood);
  for (const y of [3.74, 5.76, 7.83]) {
    box(1.28, y, -3.96, 7.48, 0.185, 1.8, wood);
    box(1.28, y + 0.075, -3.08, 7.48, 0.045, 0.06, oak);
  }
  if (nook) {
    for (const x of [-2.36, 0.89, 4.91])
      box(x, 5.77, -3.17, 0.15, 4.15, 0.22, oak);
    for (const x of [0.68, 1.1])
      oval(x, 4.16, -3.135, 0.066, 0.066, 0.09, "#e8ac54");
    jug(-1.37, 3.84, -3.96, "#eed2a1");
    bowls(2.1, 3.84, -3.94, 3);
    bowls(3.67, 3.84, -3.94, 2);
    for (const [x, w] of [
      [-0.74, 3.1],
      [2.9, 3.86],
    ]) {
      box(x, 6.79, -3.19, w, 1.88, 0.24, sage);
      box(x, 6.79, -3.064, w - 0.32, 1.54, 0.012, dark);
      box(x, 6.79, -3.054, w - 0.42, 1.44, 0.008, "#53786c");
    }
  } else {
    // Glazed tea shelf beside the painted cabinets, above the playable wall.
    for (const x of [1.31, 3.72]) {
      box(x, 5.81, -3.22, 2.26, 3.83, 0.36, sage);
      box(x, 5.81, -3.032, 1.96, 3.53, 0.016, dark);
      box(x, 5.81, -3.018, 1.86, 3.43, 0.012, "#53786c");
      oval(
        x + (x < 2 ? 0.81 : -0.81),
        4.28,
        -2.95,
        0.093,
        0.093,
        0.103,
        "#e2a448",
      );
    }
    for (const x of [0.09, 2.51]) box(x, 5.8, -3.96, 0.14, 3.93, 1.8, wood);
    bowls(-1.1, 5.86, -3.96, 3);
    const cupStart = parts.length;
    function cup(x: number, z: number) {
      pot(x, -0.15, z, 0.99, 0.94, 0.012, "#895032");
      pot(x, -0.136, z, 0.73, 0.9, 0.095, "#e7d7ac");
      pot(x, -0.04, z, 0.37, 0.5, 0.87, "#31747a");
      for (const band of [0.64, 0.71])
        pot(
          x,
          band,
          z,
          0.372 + 0.15 * band,
          0.376 + 0.15 * band,
          0.024,
          "#dfb671",
        );
      pot(x, 0.83, z, 0.52, 0.52, 0.045, cream);
      pot(x, 0.876, z, 0.46, 0.46, 0.004, "#59352a");
      put(
        new T.TorusGeometry(0.29, 0.064, 8, 24),
        "#347577",
        x - 0.54,
        0.42,
        z,
      );
    }
    cup(0, 0);
    for (const piece of parts.slice(cupStart))
      piece.scale(0.84, 0.84, 0.84).translate(-1.38, 3.965, -3.83);
  }
  const doors = new T.Mesh(
    new T.PlaneGeometry(nook ? 7.27 : 2.31, 2.02),
    new T.MeshBasicMaterial({
      color: "#f6eee2",
      transparent: true,
      opacity: 0.084,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  doors.position.set(nook ? 1.28 : -1.14, 4.75, -3.04);
  doors.renderOrder = -3;
  interior.add(doors);
  // The sun and the furniture never move. Render their depth once in
  // kitchen coordinates and reuse it across frames and room switches.
  const geometry = mergeGeometries(parts);
  const sun = new T.OrthographicCamera(-12, 12, 9, -9, 0.1, 48);
  sun.position.set(-18, 13, 6);
  sun.lookAt(0, 1, -2);
  sun.updateMatrixWorld();
  const projection = new T.Matrix4().multiplyMatrices(
    sun.projectionMatrix,
    sun.matrixWorldInverse,
  );
  const depth = new T.WebGLRenderTarget(1024, 1024, {
    depthTexture: new T.DepthTexture(1024, 1024),
  });
  const caster = new T.Mesh(
    geometry,
    new T.MeshDepthMaterial({ side: T.DoubleSide }),
  );
  const target = renderer.getRenderTarget();
  renderer.setRenderTarget(depth);
  renderer.clear();
  renderer.render(caster, sun);
  renderer.setRenderTarget(target);
  caster.material.dispose();
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    toneMapped: false,
  });
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uSunDepth: { value: depth.depthTexture },
      uShadowMatrix: { value: projection },
      uDusk: daylight,
      uWarm: warmth,
      uClear: sunrise,
    });
    s.vertexShader =
      "varying vec3 pHouse,nHouse;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\npHouse=position;nHouse=normal;",
      );
    s.fragmentShader =
      "uniform mat4 uShadowMatrix; uniform sampler2D uSunDepth; uniform float uDusk,uWarm,uClear; varying vec3 pHouse,nHouse;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
    vec3 p=pHouse;
    float key=max(0.,dot(normalize(nHouse),normalize(vec3(-.86,.61,.38))));
    float beam=p.x-.44*p.z+1.3*p.y;
    float light=smoothstep(-5.,-4.,beam)*(1.-smoothstep(6.2,6.8,beam));
    light*=.54+.46*smoothstep(.08,.35,abs(beam-.6));
    vec3 q=(uShadowMatrix*vec4(p+normalize(nHouse)*.022,1.)).xyz*.5+.5;
    float shadow=0.;
    for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){
      shadow+=step(texture2D(uSunDepth,q.xy+vec2(float(i),float(j))*.0014).r,q.z-.0006)/9.;
    }
    light*=1.-.88*shadow;
    float occlusion=smoothstep(0.,.38,abs(p.y-1.73));
    vec3 fill=vec3(.41,.45,.51)+.17*nHouse.y+.14*max(nHouse.z,0.);
    fill*=1.-.34*shadow;
    // Warm light bouncing back from the tabletop and the pale window recess.
    fill+=vec3(.27,.155,.06)*max(0.,-nHouse.x)*smoothstep(-5.,3.,p.x);
    if(p.z < -5.95)fill*=.81+.34*smoothstep(-.8,5.2,p.y);
    diffuseColor.rgb*=fill+vec3(1.,.81,.51)*light*(.32+key*1.24+.14*uWarm+.24*sin(3.14159*uClear));
    if(p.x>1.45 && p.y>1.73)diffuseColor.rgb*=.68+.32*occlusion;
    diffuseColor.rgb*=mix(vec3(1.),vec3(1.08,.88,.69),uDusk);
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    diffuseColor.rgb*=.96+.08*grain;
  `,
      );
  };
  interior.add(new T.Mesh(geometry, material));
  if (nook) return interior;
  // The two translucent curls share a small quad and the room clock.
  const steam = new T.Mesh(
    new T.PlaneGeometry(0.94, 1.55),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { clock: time },
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float clock;varying vec2 v;
    void main(){
      float y=v.y;
      float curl=sin(y*7.-clock*2.3)*(.04+.09*y);
      float a=abs(v.x-.36-curl);
      float b=abs(v.x-.61+.084*sin(y*9.-clock*2.8));
      float smoke=(1.-smoothstep(.0,.08+.08*y,min(a,b)))*smoothstep(.0,.18,y)*(1.-y);
      gl_FragColor=vec4(1.,.968,.88,smoke*.39);
    }`,
    }),
  );
  steam.position.set(-1.38, 5.46, -3.83);
  steam.rotation.y = 0.4;
  interior.add(steam);
  return interior;
}
