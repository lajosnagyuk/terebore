import { harbour } from "./harbour";

import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { hitsPane, kitchen } from "./kitchen";

// From the corner along each wall: centre, half width, sill, spring line.
// A negative spring line denotes the top of a rectangular opening.
const blank = [0, 0, 0, 0],
  windbreak = [10, 10, 1.26, -5.55];
const porthole = [3.55, 2.13, 1.19, 3.32];
const arcade = [4.65, 4.03, 1.15, 3.56];
const viewport = [4.25, 3.62, 1.46, -5.44];
export const rooms = [
  { name: "Starship", left: porthole, right: porthole },
  { name: "Solarium", left: [4.05, 3.48, 1.04, 3.38], right: blank },
  { name: "Courtyard", left: windbreak, right: windbreak },
  { name: "Workshop", left: [4.08, 3.4, 1.26, -6.65], right: porthole },
  { name: "Pavilion", left: arcade, right: arcade },
  { name: "Kitchen", left: blank, right: blank },
  { name: "Nook", left: blank, right: blank },
  { name: "Warship", left: viewport, right: viewport },
  { name: "Midnight", left: blank, right: blank, night: true },
  {
    name: "Christmas Eve",
    slug: "eve",
    left: blank,
    right: blank,
    night: true,
  },
  {
    name: "Dark Forest",
    slug: "forest",
    night: true,
    left: blank,
    right: blank,
  },
];
export const leftCut = { value: new T.Vector4() },
  rightCut = { value: new T.Vector4() };
export function glassContact(
  id: number,
  side: string,
  p: { x: number; y: number; z: number },
) {
  if (id === 5) {
    if (side !== "left" && side !== "right") return false;
    return (
      hitsPane(side === "right" ? "left" : "right", {
        x: p.z,
        y: p.y,
        z: p.x,
      }) &&
      (side === "right" || p.z < 0.02)
    );
  }
  if (id === 6) return hitsPane(side, p);
  if (side !== "left" && side !== "right") return false;
  const cut = rooms[id][side];
  const [centre, r, sill, top] = cut;
  const x = (side === "left" ? p.z : p.x) + 3.04 - centre;
  if (cut === porthole) return Math.hypot(x, p.y - top) < r;
  return (
    r > 0 &&
    p.y > sill &&
    (top < 0
      ? Math.abs(x) < r && p.y < -top
      : Math.hypot(x, Math.max(0, p.y - top)) < r)
  );
}

function opening(cut: number[], expand = 0) {
  const [x, r, b, h] = cut;
  const s = new T.Shape(),
    radius = r + expand;
  if (cut === porthole) {
    s.absarc(x, h, radius, 0, 2 * Math.PI, false);
    return s;
  }
  s.moveTo(x - radius, b - expand);
  s.lineTo(x + radius, b - expand);
  if (h > 0) {
    s.lineTo(x + radius, h);
    s.absarc(x, h, radius, 0, Math.PI, false);
  } else {
    s.lineTo(x + radius, -h + expand);
    s.lineTo(x - radius, -h + expand);
  }
  s.closePath();
  return s;
}

// Local z=0 is the exact collision surface. Negative z is behind the glass.
function wall(
  group: T.Group,
  id: number,
  left: boolean,
  clock: { value: number },
) {
  const cut = left ? rooms[id].left : rooms[id].right;
  const [cx, r, b, h] = cut;
  if (!r) return;
  const frame = new T.Group();
  frame.position.set(-3.04, 0, -3.04);
  if (left) {
    frame.rotation.y = Math.PI / 2;
    frame.scale.x = -1;
  }
  group.add(frame);
  const parts: T.BufferGeometry[] = [];
  function add(
    g: T.BufferGeometry,
    color: string,
    x = 0,
    y = 0,
    z = 0,
    rot = 0,
  ) {
    const geo = g.index ? g.toNonIndexed() : g;
    geo.rotateZ(rot);
    geo.translate(x, y, z);
    const colors = new Float32Array(geo.attributes.position.count * 3);
    const tint = new T.Color(color),
      normal = geo.attributes.normal;
    for (let i = 0; i < normal.count; i++) {
      const brightness =
        0.54 +
        0.22 * normal.getZ(i) +
        0.39 * normal.getY(i) +
        0.16 * normal.getX(i) * (left ? 1 : -1);
      const pos = geo.attributes.position;
      const ambient = 0.93 + 0.07 * Math.sin(pos.getX(i) * 2 + pos.getY(i));
      const shade = Math.max(0.19, brightness) * ambient;
      colors[i * 3] = tint.r * shade;
      colors[i * 3 + 1] = tint.g * shade;
      colors[i * 3 + 2] = tint.b * shade;
    }
    geo.deleteAttribute("uv");
    geo.deleteAttribute("normal");
    geo.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts.push(geo);
  }
  const box = (
    x: number,
    y: number,
    z: number,
    w: number,
    height: number,
    d: number,
    c: string,
  ) => add(new T.BoxGeometry(w, height, d), c, x, y, z);
  const oval = (
    x: number,
    y: number,
    z: number,
    w: number,
    height: number,
    d: number,
    c: string,
    a = 0,
  ) => add(new T.SphereGeometry(1, 10, 7).scale(w, height, d), c, x, y, z, a);
  const pot = (
    x: number,
    y: number,
    z: number,
    base: number,
    lip: number,
    height: number,
    c: string,
  ) =>
    add(new T.CylinderGeometry(lip, base, height, 24), c, x, y + height / 2, z);
  const walnut = "#8f5030",
    brass = "#edb35c",
    ivory = "#ffe6b6",
    teal = "#2d625e";
  const outline = (width: number, depth: number, c: string, offset: number) => {
    const ring = opening(cut, width);
    ring.holes.push(opening(cut, offset));
    add(
      new T.ExtrudeGeometry(ring, {
        depth,
        bevelEnabled: false,
        curveSegments: 36,
      }),
      c,
      0,
      0,
      -depth - (width > 0.21 ? 0.031 : width > 0.1 ? 0.019 : 0.007),
    );
  };
  const ship = id === 0 || id === 7;
  const glass = new T.Mesh(
    new T.ShapeGeometry(opening(cut), 36),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p;void main(){
   float band=p.x+.48*p.y;
   float glint=1.-smoothstep(.05,.63,abs(band-3.5));
   float edge=1.-smoothstep(0.,.1,abs(band-4.24));
   gl_FragColor=vec4(.86,.965,1.,${ship ? ".23" : "1."}*(.059+.106*glint+.065*edge));}`,
    }),
  );
  glass.renderOrder = -3;
  frame.add(glass);
  // Decorations use a fixed local sequence, independent of the marble draw.
  let seed = left ? 138 : 38;
  const random = () =>
    (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  function planter(
    x: number,
    y: number,
    z: number,
    scale: number,
    flowers: boolean,
  ) {
    for (let j = 0; j < 3; j++)
      oval(
        x + 0.12 * scale,
        y + 0.005 + j * 0.008,
        z,
        scale * (0.75 - j * 0.1),
        0.004,
        scale * (0.56 - j * 0.06),
        ["#b47952", "#a56642", "#935438", "#743f2d"][j],
      );
    pot(x, y, z, 0.38 * scale, 0.53 * scale, 0.82 * scale, "#b65435");
    pot(
      x,
      y + 0.7 * scale,
      z,
      0.59 * scale,
      0.59 * scale,
      0.18 * scale,
      "#e59459",
    );
    pot(
      x,
      y + 0.88 * scale,
      z,
      0.51 * scale,
      0.51 * scale,
      0.02 * scale,
      "#673725",
    );
    for (let k = 0; k < 9; k++) {
      const dx = (random() - 0.5) * 1.68,
        dy = 0.54 + random() * 1.45;
      const rise = (u: number) => y + scale * (0.86 + dy * u);
      add(
        new T.CylinderGeometry(0.014, 0.022, scale * Math.hypot(dx, dy), 5),
        "#576032",
        x + dx * scale * 0.5,
        rise(0.5),
        z,
        -Math.atan2(dx, dy),
      );
      for (let j = 0; j < 8; j++) {
        const t = 0.19 + j * 0.115,
          sign = j % 2 ? 1 : -1;
        oval(
          x + (dx * t + 0.15 * sign) * scale,
          rise(t),
          z + 0.19 * random(),
          scale * 0.24,
          scale * 0.095,
          0.075,
          ["#799450", "#3c724f", "#a2ac4e", "#496838"][
            Math.floor(4 * random())
          ],
          sign * 0.57,
        );
      }
      if (flowers)
        for (let j = 0; j < 9; j++)
          oval(
            x + (dx + random() * 0.32 - 0.16) * scale,
            rise(1) + random() * 0.24,
            z + 0.18 * random(),
            0.115 * scale,
            0.093 * scale,
            0.09,
            ["#d72f51", "#ff7961", "#aa2855"][j % 3],
            random() * 3,
          );
    }
  }
  if (ship) {
    const copper = id === 7;
    outline(0.38, 0.48, copper ? "#562c2a" : "#335375", -0.025);
    outline(0.2, 0.16, copper ? "#cf7746" : "#e9dfc9", 0.045);
    outline(0.08, 0.09, copper ? "#f8b963" : "#9dfaff", 0.015);
    // A small shelf inside the lower reveal leaves the bank plane clear.
    if (!left && !copper) {
      box(cx, 1.61, -0.39, 2.56, 0.12, 0.73, "#718b98");
      box(cx, 1.675, -0.37, 2.48, 0.036, 0.7, ivory);
      planter(3.16, 1.7, -0.4, 0.43, false);
      for (let i = 0; i < 3; i++) {
        box(
          3.99,
          1.78 + i * 0.153,
          -0.39,
          0.76 - i * 0.064,
          0.14,
          0.56,
          ["#e89038", "#4a8798", "#c25b42"][i],
        );
        box(
          4.04,
          1.78 + i * 0.153,
          -0.101,
          0.52 - i * 0.064,
          0.077,
          0.016,
          ivory,
        );
      }
    }
    if (left && copper) {
      box(2.95, 1.46, -0.48, 2.18, 0.13, 0.94, "#874439");
      pot(2.54, 1.53, -0.48, 0.26, 0.28, 0.76, "#556779");
      for (const y of [1.61, 2.14, 2.24])
        pot(2.54, y, -0.48, 0.29, 0.29, 0.046, brass);
      pot(2.54, 2.29, -0.48, 0.26, 0.21, 0.11, "#332935");
      pot(3.29, 1.53, -0.42, 0.26, 0.34, 0.28, ivory);
      pot(3.29, 1.815, -0.42, 0.29, 0.29, 0.012, "#4a281b");
    }
    if (!copper)
      for (let i = 0; i < 12; i++) {
        const angle = (i * Math.PI) / 6;
        oval(
          cx + 2.28 * Math.cos(angle),
          h + 2.28 * Math.sin(angle),
          -0.008,
          0.046,
          0.046,
          0.016,
          "#536487",
        );
      }
    else
      for (const x of [1.8, 6.77]) {
        box(x, 3.45, -0.006, 0.13, 4.04, 0.024, "#381f28");
        for (const y of [1.65, 5.25])
          box(x, y, -0.006, 0.23, 0.37, 0.012, "#b77546");
      }
  } else if (id === 2) {
    const trim = teal;
    box(10, -h, -0.042, 20, 0.043, 0.074, trim);
    box(10, b, -0.05, 20, 0.075, 0.1, brass);
    for (const x of [0, 8.9, 17.8]) {
      if (!left && x === 0) continue;
      box(x, (b - h) / 2, -0.052, 0.083, -h - b, 0.09, trim);
      box(x, b + 0.18, -0.075, 0.15, 0.36, 0.14, brass);
      box(x, -h - 0.09, -0.075, 0.14, 0.18, 0.14, brass);
    }
    box(10, b - 0.175, -1.04, 20, 0.35, 2.06, "#c18562");
    if (left) box(-1.04, b - 0.175, -1.04, 2.08, 0.35, 2.06, "#c18562");
    planter(left ? 2.57 : 4.26, b, -1.13, left ? 0.86 : 1.02, true);
  } else {
    outline(0.24, 0.66, id === 4 ? "#f6ce9a" : walnut, -0.015);
    outline(0.095, 0.18, id === 4 ? ivory : brass, 0.025);
    if (id === 1) {
      box(cx, b - 0.14, -1, 7.36, 0.28, 2, ivory);
      for (const x of [cx - 1.21, cx + 1.21])
        box(x, 3.84, -0.12, 0.079, 5.63, 0.18, teal);
      box(cx, h, -0.12, 6.97, 0.097, 0.17, teal);
      for (let i = 1; i < 6; i++) {
        const a = (i * Math.PI) / 6;
        add(
          new T.BoxGeometry(3.49, 0.065, 0.13),
          teal,
          cx + 1.74 * Math.cos(a),
          h + 1.74 * Math.sin(a),
          -0.12,
          a,
        );
      }
      planter(1.82, b, -1.03, 0.77, false);
      planter(5.69, b, -1.13, 1, true);
      // A watering can fits between the two pots on the deep sill.
      const tin = "#bd6d3a";
      oval(3.62, b + 0.014, -0.86, 0.61, 0.015, 0.49, "#b99a78");
      pot(3.6, b, -0.86, 0.42, 0.37, 0.65, tin);
      pot(3.6, b + 0.62, -0.86, 0.39, 0.39, 0.065, brass);
      pot(3.6, b + 0.68, -0.86, 0.32, 0.32, 0.01, walnut);
      add(new T.TorusGeometry(0.34, 0.049, 8, 24), tin, 3.87, b + 0.41, -0.86);
      add(
        new T.CylinderGeometry(0.058, 0.13, 0.91, 12),
        tin,
        3.01,
        b + 0.49,
        -0.86,
        0.86,
      );
      oval(2.66, b + 0.8, -0.86, 0.14, 0.07, 0.12, brass, 0.86);
    }
    if (id === 3 && left) {
      box(cx, 3.96, -2.04, 6.92, 5.6, 0.13, "#214649");
      box(cx, b, -1.07, 6.91, 0.16, 2, walnut);
      for (const x of [0.64, 7.52]) box(x, 3.96, -1.04, 0.13, 5.5, 2, walnut);
      box(cx, 1.45, -1, 3.84, 0.19, 0.96, brass);
      for (const side of [-1, 1]) {
        box(cx + side * 3.24, 3.96, -1, 0.14, 5.42, 2, walnut);
        box(cx + side * 2.92, 3.96, -1.9, 0.058, 5.41, 0.052, brass);
      }
      for (const [x, y, dx, dy] of [
        [1.49, 2.62, 1.96, 3.11],
        [5.29, 4.77, 1.6, -2.15],
        [3.45, 5.72, 1.84, -0.95],
      ]) {
        add(
          new T.BoxGeometry(Math.hypot(dx, dy), 0.025, 0.025),
          "#e2aa65",
          x + dx / 2,
          y + dy / 2,
          -0.88,
          Math.atan2(dy, dx),
        );
      }
      for (const x of [2.78, 5.4]) box(x, 1.74, -1, 0.16, 0.54, 0.48, walnut);
      // A clinker hull, two spars and curved sail profiles in a glazed case.
      for (let i = 0; i < 7; i++)
        box(
          cx,
          1.97 + i * 0.096,
          -1,
          3.46 + i * 0.32,
          0.104,
          0.81 + i * 0.048,
          i === 5 ? brass : i === 6 ? teal : walnut,
        );
      for (let i = 0; i < 8; i++)
        oval(2.29 + i * 0.51, 2.27, -0.46, 0.077, 0.077, 0.036, brass);
      function sail(
        x: number,
        y: number,
        w: number,
        height: number,
        c: string,
      ) {
        const s = new T.Shape();
        s.moveTo(0, 0);
        s.lineTo(w, 0);
        s.quadraticCurveTo(w * 0.35, height * 0.51, 0, height);
        s.lineTo(0, 0);
        add(
          new T.ExtrudeGeometry(s, { depth: 0.055, bevelEnabled: false }),
          c,
          x,
          y,
          -0.91,
        );
      }
      for (const [x, height] of [
        [3.45, 3.25],
        [5.29, 2.36],
      ]) {
        box(x, 2.6 + height / 2, -0.94, 0.08, height, 0.08, brass);
        sail(x - 0.09, 2.81, x > 4 ? -0.78 : -1.42, height - 0.54, ivory);
        sail(x + 0.08, 2.81, x > 4 ? 1.4 : 0.77, height - 0.64, "#ffd28e");
        sail(x, 2.35 + height, -0.72, 0.24, "#e35d3e");
      }
    }
    if (id === 3 && !left) {
      outline(0.2, 0.11, "#c3803d", 0.117);
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8;
        oval(
          cx + 2.29 * Math.cos(a),
          h + 2.29 * Math.sin(a),
          -0.014,
          0.043,
          0.043,
          0.012,
          brass,
        );
      }
    }
    if (id === 4) {
      const curtain = new T.PlaneGeometry(1.54, 7.4, 32, 24);
      const linen = new T.MeshBasicMaterial({
        color: "#ffdfaa",
        side: T.DoubleSide,
        transparent: true,
        opacity: 0.84,
        depthWrite: false,
        toneMapped: false,
      });
      linen.onBeforeCompile = (s) => {
        s.uniforms.wind = clock;
        s.vertexShader =
          "uniform float wind;varying float folds;\n" +
          s.vertexShader.replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>
       folds=sin(position.x*19.+position.y*.48+sin(wind));
       transformed.z+=folds*.094;
       transformed.x+=.105*sin(position.y*.76+wind*.7)+.12*cos(position.y);
       transformed.x*=1.+.47*cos(position.y*.94+.78);`,
          );
        s.fragmentShader =
          "varying float folds;\n" +
          s.fragmentShader.replace(
            "#include <color_fragment>",
            "#include <color_fragment>\ndiffuseColor.rgb*=.81+.19*folds;",
          );
      };
      const fabric = new T.Mesh(curtain, linen);
      fabric.position.set(left ? 1.36 : 7.76, 4.8, -0.45);
      fabric.renderOrder = -4;
      frame.add(fabric);
      const x = left ? 6.8 : 2.14;
      box(x, 6.42, -1.1, 0.036, 4.7, 0.04, walnut);
      pot(x, 3.95, -1.1, 0.39, 0.08, 0.29, brass);
      oval(x, 3.75, -1.1, 0.31, 0.42, 0.31, "#ffe4a0");
      pot(x, 3.29, -1.1, 0.09, 0.28, 0.18, walnut);
      for (const dx of [-0.29, 0, 0.29])
        box(x + dx, 3.69, -0.82, 0.028, 0.62, 0.04, walnut);
    }
  }
  frame.add(
    new T.Mesh(
      mergeGeometries(parts),
      new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    ),
  );
}

export function interior(
  id: number,
  texture: T.Texture | undefined,
  clock: { value: number },
  renderer: T.WebGLRenderer,
) {
  const group = new T.Group();
  if (id === 5 || id === 6) return kitchen(texture!, renderer, clock, id === 6);
  if (id !== 0 && id !== 7) {
    const sky = new T.Mesh(
      new T.PlaneGeometry(72, 48),
      new T.MeshBasicMaterial({
        map: texture!,
        color: id === 4 ? "#ffd4b8" : "#ffffff",
        toneMapped: false,
      }),
    );
    sky.material.onBeforeCompile = (s) => {
      s.uniforms.wind = clock;
      // Keep the bay on a distant plane, with extra width for landscape phones.
      s.vertexShader = s.vertexShader.replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>
       float aspect=projectionMatrix[1][1]/projectionMatrix[0][0];
       vMapUv=.5+(vMapUv-.5)*clamp(72./(24.*aspect),1.,72./39.);
     `,
      );
      s.fragmentShader =
        "uniform float wind;\n" +
        s.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
       vec2 p=vMapUv;
       if(p.y>.57){
         for(int i=0;i<2;i++){
           float t=mod(wind,19.)*.082-.2-float(i)*.027;
           vec2 d=p-vec2(t,.594+.017*float(i)+.022*sin(7.*t));
           float wing=abs(d.x)*135.;
           float arc=wing*(1.-wing)*.009+wing*.002*sin(16.*wind+float(i));
           float ink=(1.-smoothstep(.0004,.0015,abs(d.y-arc)))*(1.-smoothstep(.28,1.,wing));
           diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.106,.106),ink*.88);
         }
       }`,
        );
    };
    sky.position.set(id === 3 ? -5 : -8, id === 4 ? 3.1 : 1.64, -9.1);
    sky.rotation.y = 0.686;
    harbour(sky, id, clock);
    group.add(sky);
  }
  wall(group, id, true, clock);
  wall(group, id, false, clock);
  return group;
}
