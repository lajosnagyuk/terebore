import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const span = 5.6;
const lamps = 7;
const height = 3.52;
const sag = 0.92;
const drop = 0.22;

function cableHeight(x: number) {
  const t = (x % span) / span;
  return height - 4 * sag * t * (1 - t);
}

export const lampPulse = { value: 0 };
export function lampGlow(count: number) {
  // One camera-facing batch scatters light around the glass, independent of screen resolution.
  const glow = new T.InstancedMesh(
    new T.PlaneGeometry(1.36, 1.36),
    new T.ShaderMaterial({
      transparent: true,
      uniforms: { pulse: lampPulse },
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
      varying vec2 p;
      void main(){
        p=uv-.5;
        vec4 centre=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        gl_Position=projectionMatrix*(centre+vec4(position.xy,.13,0.));
      }`,
      fragmentShader: `
      uniform float pulse;
      varying vec2 p;
      void main(){
        float d=dot(p,p);
        float intensity=.53*exp(-135.*d)+.21*exp(-22.*d);
        gl_FragColor=vec4(1.,.52,.13,intensity*(1.+pulse*.65)*(1.-smoothstep(.15,.25,d)));
      }`,
    }),
    count,
  );
  glow.renderOrder = -1;
  return glow;
}

export function garden(clock: { value: number }) {
  const group = new T.Group();
  const glow = lampGlow(6 * lamps);
  group.add(glow);
  const pieces: T.BufferGeometry[] = [];
  function add(
    g: T.BufferGeometry,
    colour: string,
    x: number,
    y: number,
    z: number,
  ) {
    const c = new T.Color(colour);
    const tint = new T.BufferAttribute(
      new Float32Array(g.attributes.position.count * 3),
      3,
    );
    for (let i = 0; i < tint.count; i++) {
      const f = 0.75 + 0.25 * g.attributes.normal.getY(i);
      tint.setXYZ(i, c.r * f, c.g * f, c.b * f);
    }
    g.setAttribute("color", tint);
    pieces.push(g.translate(x, y, z));
  }
  let seed = 247;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  // Each run is built along local X, facing into the garden.
  for (let side = 0; side < 2; side++) {
    for (let run = 0; run < 3; run++) {
      const start = run * span;
      const points = Array.from({ length: 41 }, (_, i) => {
        const x = start + (span * i) / 40;
        return new T.Vector3(x, cableHeight(x), 0.175);
      });
      add(
        new T.TubeGeometry(new T.CatmullRomCurve3(points), 48, 0.017, 6),
        "#151116",
        0,
        0,
        0,
      );
      if (!side || run) {
        add(
          new T.BoxGeometry(0.23, 3.75, 0.23),
          "#29191b",
          start,
          1.875,
          0.055,
        );
        add(new T.BoxGeometry(0.3, 0.075, 0.3), "#58404a", start, 3.76, 0.055);
        add(
          new T.CylinderGeometry(0.014, 0.21, 0.105, 4).rotateY(Math.PI / 4),
          "#414059",
          start,
          3.85,
          0.055,
        );
      }
      for (let j = 0; j < lamps; j++) {
        const x = start + ((j + 0.5) * span) / lamps,
          y = cableHeight(x);
        add(
          new T.CylinderGeometry(0.012, 0.012, 0.105, 6),
          "#161118",
          x,
          y - 0.045,
          0.175,
        );
        add(
          new T.CylinderGeometry(0.045, 0.058, 0.083, 10),
          "#503321",
          x,
          y - 0.118,
          0.175,
        );
        add(
          new T.CylinderGeometry(0.055, 0.055, 0.018, 10),
          "#ce833f",
          x,
          y - 0.153,
          0.175,
        );
        const along = x - 3.04,
          depth = 0.175 - 3.04;
        glow.setMatrixAt(
          (side * 3 + run) * lamps + j,
          new T.Matrix4().makeTranslation(
            side ? depth : along,
            y - drop,
            side ? along : depth,
          ),
        );
        add(
          new T.SphereGeometry(0.071, 12, 10).scale(1, 1.29, 1),
          "#ff952e",
          x,
          y - drop,
          0.175,
        );
        add(
          new T.SphereGeometry(0.053, 10, 8).scale(1, 1.27, 1),
          "#fff2af",
          x,
          y - drop,
          0.21,
        );
      }
    }
    // Overhanging branches and long trails of leaves around the fence posts.
    for (let i = 0; i < 43; i++) {
      const root = 1.3 + random() * 10;
      const high = 3.55 + random() * 1.15 + 0.31 * Math.sin(root * 2 + side);
      const length =
        Math.max(0.32, high - 3.58) +
        random() * (Math.abs(root - span) < 1.4 ? 2.3 : 0.86);
      const lean = random() - 0.5;
      const points = [new T.Vector3(root - 0.12, 3.42, 0.024)];
      for (let j = 0; j <= 12; j++) {
        const t = j / 12,
          x = root + lean * t + 0.07 * Math.sin(t * 5),
          y = high - t * length,
          z = 0.08 + 0.05 * Math.cos(t * 6);
        points.push(new T.Vector3(x, y, z));
        const size = (0.14 + random() * 0.16) * (1 - 0.48 * t);
        const sign = j % 2 ? -1 : 1;
        const leaf = new T.OctahedronGeometry(1)
          .scale(size * 0.46, size, 0.034)
          .rotateX(0.35)
          .rotateZ(sign * (0.55 + random() * 0.71));
        add(
          leaf,
          y > 3.6
            ? random() < 0.6
              ? "#10182a"
              : "#0a1020"
            : random() < 0.5
              ? "#0c2023"
              : "#18332c",
          x + sign * size * 0.68,
          y - size * 0.55,
          z,
        );
      }
      add(
        new T.TubeGeometry(new T.CatmullRomCurve3(points), 12, 0.012, 4),
        "#102325",
        0,
        0,
        0,
      );
    }
    const geometry = mergeGeometries(
      pieces.map((g) => (g.index ? g.toNonIndexed() : g)),
    );
    pieces.length = 0;
    if (side)
      geometry
        .applyMatrix4(new T.Matrix4().makeScale(-1, 1, 1))
        .rotateY(Math.PI / 2);
    geometry.translate(-3.04, 0, -3.04);
    group.add(
      new T.Mesh(
        geometry,
        new T.MeshBasicMaterial({
          vertexColors: true,
          side: T.DoubleSide,
          toneMapped: false,
          fog: false,
        }),
      ),
    );
  }
  const motes = new T.BufferGeometry();
  const positions = [];
  for (let i = 0; i < 16; i++) {
    const along = 1.9 + random() * 5,
      depth = -2.55 + random() * 0.6;
    positions.push(
      i % 2 ? depth : along - 3,
      0.55 + random() * 2.05,
      i % 2 ? along - 3 : depth,
    );
  }
  motes.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  group.add(
    new T.Points(
      motes,
      new T.ShaderMaterial({
        uniforms: { clock },
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `
      uniform float clock;
      varying float glow;
      void main(){
        float phase=dot(position,vec3(7.,19.,31.));
        float t=phase+clock*(.8+.3*sin(phase));
        vec3 drift=vec3(.22*sin(t),.16*cos(1.6*t),.24*cos(t));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position+drift,1.);
        gl_PointSize=clamp(210./gl_Position.w,6.,20.);
        glow=pow(.5+.5*sin(phase+clock*2.3),4.);
      }`,
        fragmentShader: `
      varying float glow;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(1.,.86,.36,glow*(.82*exp(-300.*r*r)+.24*exp(-22.*r*r)));
      }`,
      }),
    ),
  );
  return group;
}

export const gardenShader = `
if(uNight){
  diffuseColor.rgb*=vec3(.13,.12,.18);
  if(n.y>.99 && gap.y<.01){
    float board=gap.z*1.21;
    float seam=abs(fract(board)-.5);
    float grain=sin(board*83.+2.*sin(gap.x*1.35+board*5.)+sin(board*29.));
    diffuseColor.rgb=gap.y>.002?vec3(.002,.009,.012):vec3(.003,.0016,.003)*(.88+.1*grain)*(.32+.68*smoothstep(.002,.025,seam));
  }
  if(n.y>.99 && gap.y<.002){
    float foot=min(gap.x,gap.z);
    diffuseColor.rgb+=vec3(.026,.006,.001)*exp(-1.55*foot)*smoothstep(.0,.45,foot);
  }
  if(abs(n.y)<.01 && min(gap.x,gap.z)<.015){
    float x=gap.x+gap.z,y=gap.y;
    float board=x*2.;
    float id=floor(board);
    float seed=fract(sin(id*73.71+n.x*6.)*713.);
    float edge=min(fract(board),1.-fract(board));
    float top=3.55+.095*seed-max(.0,.12-edge)*.54;
    if(y>top){
      // Project both walls onto one camera-facing sky plane through the moon.
      vec3 anchor=(uRoomToView*vec4(-3.04+.89,4.86,-3.04,1.)).xyz;
      vec3 point=(uRoomToView*vec4(vRoomPosition,1.)).xyz;
      vec2 moon=point.xy*(anchor.z/point.z)-anchor.xy;
      vec2 skyPos=moon+vec2(.68,4.86);
      vec3 sky=mix(vec3(.014,.024,.078),vec3(.0004,.0007,.005),smoothstep(3.4,6.3,skyPos.y));
      vec2 cell=skyPos*2.4;
      float star=fract(sin(dot(floor(cell),vec2(47.7,91.1)))*723.7);
      vec2 p=fract(cell)-.2-.6*fract(star*vec2(17.,53.));
      sky+=vec3(.57,.71,1.)*pow(star,3.)*smoothstep(.23,.29,length(moon))*(1.-smoothstep(.0,.055,length(p)));
      float disc=1.-smoothstep(.207,.232,length(moon));
      float crescent=disc*smoothstep(.192,.216,length(moon-vec2(.085,.068)));
      sky+=vec3(.79,.79,.64)*crescent+vec3(.084,.12,.21)*exp(-3.7*length(moon));
      float drift=skyPos.x+.055*uBreeze;
      float haze=skyPos.y-4.44+.13*sin(2.*drift)+.045*sin(5.*drift);
      sky+=vec3(.009,.014,.032)*exp(-13.*haze*haze)*(.56+.44*cos(2.3*drift));
      float trees=3.35+smoothstep(1.05,3.6,x)*(.98+.37*sin(2.*x+n.x)+.21*sin(4.3*x));
      trees+=.05*sin(24.*x)+.05*sin(48.*x+y*11.)+.034*sin(78.*x);
      if(y<trees) sky=vec3(.002,.004,.012)*(.8+.2*sin(7.*x+y));
      gardenSky=true;
      diffuseColor.rgb=sky;
    }else{
      float knot=length(vec2(fract(board)-.46,(y-.5-seed*2.7)*.5));
      float u=board+.045*sin(3.*y+id)+.023*sin(5.*y+seed)+.08*exp(-knot*6.);
      float grain=.85+.09*sin(57.*u+sin(12.*u))+.055*sin(103.*u+sin(y*2.))+.075*sin(37.*knot)*exp(-knot*4.);
      float wood=grain*(.68+.48*seed)*(.15+.85*smoothstep(.007,.04,edge));
      vec3 dusk=vec3(.003,.001,.002)*(.35+.65*smoothstep(.0,3.,y));
      dusk+=vec3(.015,.022,.043)*exp(-9.*(top-y));
      float pitch=${span / lamps};
      float light=0.;
      for(int j=-1;j<=1;j++){
        float bulb=(floor(x/pitch)+.5+float(j))*pitch;
        float t=fract(bulb/${span});
        vec2 offset=vec2(x-bulb,y-(${height - drop}-${sag * 4.0}*t*(1.-t)));
        float r2=dot(offset,offset)+.064;
        light+=.016/(r2*sqrt(r2)*(1.+1.9*r2));
      }
      float post=abs(fract(x/${span}+.5)-.5)*${span};
      float shade=.17+.83*smoothstep(.08,.54,post);
      diffuseColor.rgb=wood*shade*(dusk+vec3(.78,.19,.029)*light);
      diffuseColor.rgb+=vec3(.005,.006,.009)*(1.-smoothstep(.01,.082,edge));
    }
  }
}`;
