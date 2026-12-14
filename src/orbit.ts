import * as T from "three";

// Camera-relative distances in the room's units. The deck is about 15 units
// from the eye. Both ports look out into the same space beyond it.
export function orbit(
  ember: boolean,
  clock: { value: number },
  camera: T.Camera,
  room: T.Group,
) {
  const space = new T.Group();
  room.updateWorldMatrix(true, false);
  camera.updateWorldMatrix(true, false);
  space.applyMatrix4(
    room.matrixWorld.clone().invert().multiply(camera.matrixWorld),
  );
  const sky = new T.Mesh(
    new T.PlaneGeometry(190, 110),
    new T.ShaderMaterial({
      uniforms: { clock, ember: { value: ember } },
      vertexShader: `varying vec2 ray;
 void main(){ray=position.xy*.26;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 ray;
uniform float clock;
uniform bool ember;
float hash(vec2 v){vec3 a=fract(v.xyx*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
void main(){
 vec2 q=ray-vec2(0.,2.);
 float haze=exp(-abs(q.y-.36*q.x-.5*sin(q.x*1.7))*.97);
 vec3 col=vec3(.028,.046,.135)+haze*(ember?vec3(.36,.086,.15):vec3(.105,.22,.32));
 for(int i=0;i<2;i++){
   vec2 v=(q+vec2(clock*(.015+.009*float(i)),0.))*(i==0?4.:8.);
   vec2 cell=floor(v);
   float seed=hash(cell);
   vec2 d=fract(v)-.16-.68*vec2(hash(cell+12.),hash(cell+9.));
   d.x*=ember?.31:.86;
   float r=length(d);
   col+=vec3(1.,.93,.78)*seed*seed*(1.-smoothstep(.0,.092,r)+.22*exp(-13.*r));
 }
 gl_FragColor=vec4(col,1.);
}`,
    }),
  );
  sky.position.z = -58;
  sky.renderOrder = 1;
  space.add(sky);
  function globe(radius: number, moon: boolean) {
    const mesh = new T.Mesh(
      new T.SphereGeometry(radius, 56, 36),
      new T.ShaderMaterial({
        uniforms: { ember: { value: ember }, moon: { value: moon } },
        vertexShader: `varying vec3 eye,local,n;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    eye=-p.xyz; local=normal; n=normalMatrix*normal;
    gl_Position=projectionMatrix*p;
   }`,
        fragmentShader: `varying vec3 eye,local,n;
   uniform bool ember,moon;
   void main(){
    vec3 axis=normalize(local), normal=normalize(n);
    float lat=axis.y+.028*sin(axis.x*8.+axis.z*3.)+.009*cos(axis.z*15.+axis.y*11.);
    float band=.51+.21*sin(19.*lat)+.1*sin(57.*lat)+.13*cos(9.*lat)+.04*sin(122.*lat);
    vec3 gas=ember?mix(vec3(.58,.14,.14),vec3(1.,.86,.51),band):mix(vec3(.1,.34,.71),vec3(.69,1.,.91),band);
    float sun=dot(normal,normalize(vec3(-.83,.57,.24)));
    vec3 light=ember?vec3(1.,.55,.28):vec3(.58,.93,1.);
    vec3 rock=vec3(.98,.78,.54)*(.94+.06*sin(17.*axis.z+cos(25.*axis.x)));
    float rim=1.-max(0.,dot(normal,normalize(eye)));
    vec3 col=(moon?rock:gas)*(.13+.96*smoothstep(-.27,.83,sun))+light*rim*rim*rim*.65;
    gl_FragColor=vec4(col,1.);
   }`,
      }),
    );
    mesh.rotation.z = ember ? -0.19 : 0.31;
    space.add(mesh);
    return mesh;
  }
  const radius = ember ? 3.68 : 2.5;
  const giant = globe(radius, false),
    moon = globe(1.18, true);
  if (!ember) {
    const rings = new T.Mesh(
      new T.RingGeometry(1.43, 1.92, 128, 1),
      new T.ShaderMaterial({
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
        vertexShader: `varying vec2 ring;void main(){ring=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec2 ring;void main(){
    float r=length(ring);
    float a=.74+.11*sin(91.*r);
    if(r>1.75&&r<1.84)discard;
    gl_FragColor=vec4(.98,.81,.61,a);
   }`,
      }),
    );
    rings.rotation.set(1.31, 0, 0.31, "ZXY");
    rings.scale.setScalar(radius);
    rings.renderOrder = -5;
    giant.add(rings);
  }
  return {
    space,
    update(t: number) {
      const phase = t * 0.028 + 0.38;
      const direction = ember ? 1 : -1;
      giant.position.set(
        direction * 7.75 * Math.cos(phase),
        6.83 + 0.66 * Math.sin(phase),
        -36,
      );
      giant.rotation.y = t * 0.055;
      moon.position.set(
        -direction * 9.1 * Math.cos(phase * 1.37),
        9.93 - 0.96 * Math.sin(phase * 1.37),
        -44,
      );
      moon.rotation.y = -t * 0.035;
    },
  };
}
