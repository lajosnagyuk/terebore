import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Moorings in illustration coordinates (600 x 400, from top left). Keep the
// waterline clear of the headlands as the landscape crop changes.
const moorings: Record<number, number[]> = {
  1: [233, 218, 0.67],
  2: [333, 226, 1],
  3: [325, 230, 1.02],
  4: [351, 247, 0.87],
  6: [312, 219, 0.81],
};

export function harbour(
  sky: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>,
  id: number,
  clock: { value: number },
) {
  const [x, y, size] = moorings[id];
  const pieces: T.BufferGeometry[] = [];
  function part(shape: T.BufferGeometry, color: string) {
    const g = shape.index ? shape.toNonIndexed() : shape;
    const tint = new T.Color(color);
    const normals = g.attributes.normal,
      colors = new Float32Array(normals.count * 3);
    for (let i = 0; i < normals.count; i++) {
      const shade = 0.81 + 0.17 * normals.getY(i) + 0.1 * normals.getZ(i);
      colors.set([tint.r * shade, tint.g * shade, tint.b * shade], 3 * i);
    }
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    pieces.push(g);
  }
  // The hull rocks around the waterline. A pair of curved sails catch the light.
  part(
    new T.CylinderGeometry(1, 0.61, 2.1, 16)
      .scale(9, 1, 2.5)
      .translate(0, 1, 0),
    "#9b4930",
  );
  part(
    new T.CylinderGeometry(1, 1, 0.47, 16)
      .scale(9, 1, 2.5)
      .translate(0, 2.1, 0),
    "#ffda93",
  );
  part(new T.BoxGeometry(0.46, 17, 0.45).translate(0.6, 10.7, 0), "#855135");
  for (const side of [-1, 1]) {
    const sail = new T.Shape();
    const w = side < 0 ? -8 : 5.6,
      h = side < 0 ? 14 : 11;
    sail.moveTo(0, 0);
    sail.quadraticCurveTo(w * 0.52, -0.91, w, 0);
    sail.quadraticCurveTo(w * 0.39, h * 0.43, 0, h);
    sail.lineTo(0, 0);
    part(
      new T.ExtrudeGeometry(sail, {
        depth: 0.21,
        bevelEnabled: false,
      }).translate(0.6 + side * 0.52, 3, 0),
      side < 0 ? "#fff2c9" : "#f3bf72",
    );
  }
  part(new T.BoxGeometry(3.5, 1.24, 0.19).translate(2.2, 18.5, 0), "#d45431");
  // Broken reflections move with the hull but stay level with the sea.
  for (const [i, width] of [13, 8, 4].entries()) {
    part(
      new T.PlaneGeometry(width, 0.49).translate(0, -1 - i * 1.39, 1),
      i === 0 ? "#578e94" : "#fff2c4",
    );
  }
  const geometry = mergeGeometries(pieces);
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    toneMapped: false,
    side: T.DoubleSide,
  });
  material.onBeforeCompile = (s) => {
    s.uniforms.wind = clock;
    s.uniforms.mooring = { value: new T.Vector3(x - 300, 200 - y, size) };
    s.uniforms.unit = { value: sky.geometry.parameters.width / 600 };
    s.vertexShader =
      "uniform float wind,unit;uniform vec3 mooring;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
    float aspect=projectionMatrix[1][1]/projectionMatrix[0][0];
    float crop=unit>.1?clamp(72./(24.*aspect),1.,72./39.):1.;
    float swell=wind*2.45+mooring.x;
    float roll=.052*sin(swell)+.022*sin(swell*1.71);
    vec3 boat=position*mooring.z;
    if(position.y<-.5){boat.x+=1.9*sin(swell*1.71+position.y);boat.y+=.23*sin(swell);}
    else boat.xy=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*boat.xy;
    boat.xy+=mooring.xy+vec2(4.*sin(.24*wind),.61*sin(swell+.54)+.25*sin(1.58*swell));
    vec3 transformed=vec3(boat.xy,boat.z+3.)*unit/crop;`,
      );
  };
  const boat = new T.Mesh(geometry, material);
  boat.frustumCulled = false;
  sky.add(boat);
}
