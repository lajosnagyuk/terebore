import * as T from "three";
import { lampGlow } from "./garden";
import { Woodland, wallPoint } from "./woodland";

export function christmasEve() {
  const scene = new Woodland();
  const lights = lampGlow(40);
  scene.group.add(lights);
  let lamp = 0;
  const needles: number[] = [],
    colours: number[] = [];
  const gold = "#ffbd54";
  for (let side = 0; side < 2; side++) {
    const at = (x: number, y: number, z: number) => wallPoint(side, x, y, z);
    // Dense sprays arch out from the trunk in layers above the play area.
    for (let layer = 0; layer < 4; layer++) {
      for (let j = 0; j < 14; j++) {
        const x = j * 0.87 + 0.27 * scene.random();
        const y =
          3.65 +
          layer * 1.03 +
          0.52 * Math.cos(x * 1.74 + side) +
          scene.random() * 0.53;
        const root = at(x, y, 0.07);
        const tip = at(x + 0.56, y - 0.73, 0.84 + scene.random() * 1.15);
        scene.cord([root, tip], 0.017, "#17261c");
        for (let k = 0; k < 11; k++) {
          const base = root.clone().lerp(tip, k / 12);
          const end = base
            .clone()
            .add(
              new T.Vector3((k % 2 ? -1 : 1) * 0.54, -0.26, 0.4).applyAxisAngle(
                new T.Vector3(0, 1, 0),
                side ? 0 : Math.PI / 2,
              ),
            );
          const pine = new T.Color(
            ["#173a30", "#23503a", "#0c281f", "#376043"][
              Math.floor(scene.random() * 4)
            ],
          );
          for (let l = 0; l < 24; l++) {
            const a = base.clone().lerp(end, l / 24);
            const b = a
              .clone()
              .add(
                new T.Vector3(
                  scene.random() * 0.4 - 0.16,
                  -0.08 - scene.random() * 0.22,
                  scene.random() * 0.4 - 0.12,
                ),
              );
            needles.push(
              a.x - 0.028,
              a.y,
              a.z,
              a.x + 0.028,
              a.y + 0.024,
              a.z + 0.035,
              b.x,
              b.y,
              b.z,
            );
            const f = 0.45 + scene.random() * 0.68;
            for (const shade of [0.4, 0.55, f])
              colours.push(pine.r * shade, pine.g * shade, pine.b * shade);
          }
        }
      }
    }
    const wire = [];
    for (let j = 0; j <= 80; j++) {
      const x = 0.1 + j * 0.15;
      const p = at(
        x,
        3.48 + 0.47 * Math.cos(x * 1.4 + side) + 0.15 * Math.sin(x * 3),
        1.28 + 0.22 * Math.sin(x * 2),
      );
      wire.push(p);
      if (j % 4 === 2) {
        scene.add(new T.SphereGeometry(0.072, 8, 6), p, "#fff3ab");
        lights.setMatrixAt(lamp++, new T.Matrix4().setPosition(p));
      }
    }
    scene.cord(wire, 0.016, "#816031");
    for (let i = 0; i < 7; i++) {
      const x = 1.08 + i * 1.64 + side * 0.34;
      const y = 2.32 + 0.37 * Math.cos(2 * x + side);
      const r = 0.24 + 0.115 * scene.random();
      const pos = at(x, y, 0.54);
      scene.cord([pos, at(x, 4.3, 0.54)], 0.009, gold);
      scene.add(
        new T.CylinderGeometry(0.067, 0.09, 0.12, 10),
        at(x, y + r, 0.54),
        gold,
      );
      if ((i + side) % 3 === 1) {
        const shape = new T.Shape();
        for (let j = 0; j < 10; j++) {
          const angle = (Math.PI * j) / 5,
            rad = j % 2 ? r * 0.55 : r * 1.22;
          const px = Math.sin(angle) * rad,
            py = Math.cos(angle) * rad;
          if (j === 0) shape.moveTo(px, py);
          else shape.lineTo(px, py);
        }
        shape.closePath();
        scene.add(
          new T.ExtrudeGeometry(shape, {
            depth: 0.045,
            bevelSize: 0.023,
            bevelThickness: 0.025,
            bevelSegments: 1,
          }).rotateY(0.74),
          pos,
          "#ffcb63",
        );
      } else {
        scene.add(
          new T.SphereGeometry(r, 24, 16),
          pos,
          (i + side) % 3 ? "#ee951e" : "#c51c32",
        );
        for (const h of [-0.14, 0.14])
          scene.add(
            new T.TorusGeometry(r * 0.995, 0.012, 5, 28).rotateX(Math.PI / 2),
            at(x, y + h * r, 0.54),
            gold,
          );
        scene.add(
          new T.SphereGeometry(0.043, 8, 6),
          pos.clone().addScaledVector(new T.Vector3(0.28, 0.74, 0.61), r),
          "#fffad8",
        );
      }
    }
  }
  const sprays = new T.BufferGeometry();
  sprays.setAttribute("position", new T.Float32BufferAttribute(needles, 3));
  sprays.setAttribute("color", new T.Float32BufferAttribute(colours, 3));
  scene.group.add(
    new T.Mesh(
      sprays,
      new T.MeshBasicMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        fog: false,
        toneMapped: false,
      }),
    ),
  );
  return scene.finish();
}

export const eveShader = `
if(uSetting==9.){
  diffuseColor.rgb*=vec3(.19,.1,.08);
  if(n.y>.99&&gap.y<.01){
    float weave=sin(gap.x*130.)*sin(gap.z*123.);
    float border=abs(vRoomPosition.x+vRoomPosition.z+.45);
    diffuseColor.rgb=(gap.y>.002?vec3(.016,.006,.014):vec3(.046,.004,.009))*(.92+.08*weave);
    float line=min(border,abs(border-.19));
    diffuseColor.rgb+=vec3(.15,.063,.015)*(1.-smoothstep(.01,.01+fwidth(line),line));
    diffuseColor.rgb+=vec3(.084,.021,.004)*exp(-min(gap.x,gap.z)*1.4);
  }
  if(abs(n.y)<.01&&min(gap.x,gap.z)<.015){
    float x=gap.x+gap.z,y=gap.y;
    float parcel=floor(x/3.22);
    float local=mod(x,3.22)-1.61;
    float top=1.84+.66*mod(parcel+n.x,2.);
    vec3 paper=mod(parcel+n.x,2.)<1.?vec3(.155,.008,.014):vec3(.004,.062,.042);
    vec2 stamp=fract(vec2(x,y)*3.8)-.5;
    paper+=vec3(.22,.119,.039)*(1.-smoothstep(.048,.099,length(stamp)));
    float band=min(abs(local),abs(y-top*.62));
    if(band<.116) paper=vec3(.44,.196,.047)*(.55+.42*cos(band*32.));
    if(abs(band-.09)<.012)paper=vec3(.69,.367,.092);
    paper*=.43+.57*smoothstep(.0,.34,1.61-abs(local));
    paper*=.34+.66*smoothstep(.0,1.9,y);
    if(y>top)paper=vec3(.001,.008,.005);
    if(x<.43)paper=vec3(.043,.013,.006)*(.68+.24*sin(x*45.+sin(y*2.)));
    diffuseColor.rgb=paper;
  }
}`;
