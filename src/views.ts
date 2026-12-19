import { darkForest, forestShader } from "./dark-forest";
import { christmasEve, eveShader } from "./christmas-eve";
import { garden, gardenShader } from "./garden";
import { orbit } from "./orbit";
import { interior, rooms, leftCut, rightCut } from "./interiors";
import * as THREE from "three";

export const night = { value: false };
export const setting = { value: 0 },
  breeze = { value: 0 },
  keySide = { value: 1 };
export function setupViews(
  select: HTMLSelectElement,
  camera: THREE.Camera,
  room: THREE.Group,
  renderer: THREE.WebGLRenderer,
  reframe: () => void,
) {
  const interiors = new Map<number, THREE.Group>();
  const voyages = new Map<number, ReturnType<typeof orbit>>();
  const landscapes = new Map<string, Promise<THREE.Texture>>();
  for (const { name, slug } of rooms)
    select.add(new Option(name, slug ?? name.toLowerCase()));
  const query = new URLSearchParams(location.search).get("room");
  const requested = query === "festival" ? "midnight" : (query ?? "nook");
  select.value = rooms.some(
    (r) => (r.slug ?? r.name.toLowerCase()) === requested,
  )
    ? requested
    : "nook";
  async function change() {
    const id = select.selectedIndex;
    const path = id === 5 || id === 4 || id === 3 ? "/inlet.webp" : "/bay.webp";
    try {
      if (!interiors.has(id)) {
        let texture: THREE.Texture | undefined;
        if (!rooms[id].night && id !== 0 && id !== 7) {
          if (!landscapes.has(path))
            landscapes.set(
              path,
              new THREE.TextureLoader().loadAsync(path).then((t) => {
                t.colorSpace = THREE.SRGBColorSpace;
                return t;
              }),
            );
          texture = await landscapes.get(path);
        }
        if (select.selectedIndex !== id || interiors.has(id)) return;
        const model =
          rooms[id].slug === "forest"
            ? darkForest(breeze)
            : rooms[id].slug === "eve"
              ? christmasEve()
              : rooms[id].night
                ? garden(breeze)
                : interior(id, texture, breeze, renderer);
        if (id === 0 || id === 7) {
          const voyage = orbit(id === 7, breeze, camera, room);
          voyages.set(id, voyage);
          model.add(voyage.space);
        }

        interiors.set(id, model);
      }
      const previous = interiors.get(setting.value);
      if (previous && setting.value !== id) previous.removeFromParent();
      const active = interiors.get(id)!;
      if (!active.parent) room.add(active);
      leftCut.value.fromArray(rooms[id].left);
      rightCut.value.fromArray(rooms[id].right);
      setting.value = id;
      night.value = !!rooms[id].night;
      keySide.value = id === 3 || id === 5 || id === 7 ? -1 : 1;
      document.body.style.setProperty("--light-side", String(keySide.value));

      document.body.dataset.room = select.value;
      reframe();
    } catch (err) {
      landscapes.delete(path);
      console.warn("View unavailable", err);
      if (select.selectedIndex === id) {
        select.selectedIndex = setting.value;
        if (id !== 0 && !interiors.has(setting.value)) void change();
      }
    }
  }
  select.onchange = () => void change();
  void change();
  return (time: number) => {
    breeze.value = time;
    voyages.get(setting.value)?.update(time);
  };
}

// The opening dimensions are also used by the window meshes and impact sounds.
export const viewShader = `
${forestShader}else ${eveShader}else ${gardenShader}else if(uSetting==0.||uSetting==7.){
  if(vRoomPosition.y<=.001 && min(vRoomPosition.x,vRoomPosition.z)<-3.04)discard;
  bool copper=uSetting==7.;
  float y=gap.y,x=gap.x+gap.z;
  if(abs(n.y)<.01&&min(gap.x,gap.z)<.015){
    vec4 cut=uLeftCut;
    float dist=copper?max(abs(x-cut.x)-cut.y,abs(y-3.45)-1.99):length(vec2(x-cut.x,y-cut.w))-cut.y;
    if(dist<.32)discard;
    vec3 hull=copper?vec3(.157,.055,.048):vec3(.19,.265,.36);
    vec3 lamp=copper?vec3(1.,.39,.08):vec3(.41,.91,1.);
    float joint=abs(fract((x+.13)/2.4)-.5);
    hull*=.89+.11*smoothstep(.0,.02,joint);
    hull*=.57+.43*smoothstep(.31,.63,dist);
    float stripe=abs(y-.72);
    hull+=lamp*.24*exp(-stripe*8.);
    if(stripe<.115)hull=vec3(.026,.032,.048);
    if(stripe<.041&&joint>.019)hull=lamp;
    if(y<.43)hull*=.51;
    diffuseColor.rgb=hull*(1.-.19*broadOcclusion-.066*contactOcclusion);
  }else if(n.y>.99&&abs(vRoomPosition.y)<.002){
    vec2 panel=abs(fract(gap.xz*.32)-.5);
    diffuseColor.rgb=(copper?vec3(.57,.31,.21):vec3(.46,.61,.67))*(.60+.27*smoothstep(.0,3.,min(gap.x,gap.z))+.095*uWarmth);
    float spill=exp(-.24*pow(abs(gap.x+.36*gap.z-4.),2.))+exp(-.24*pow(abs(gap.z+.36*gap.x-4.),2.));
    diffuseColor.rgb+=(copper?vec3(.17,.05,.014):vec3(.03,.10,.145))*spill;
    diffuseColor.rgb+=sin(3.14159*uSunrise)*vec3(.18,.13,.08);
    diffuseColor.rgb*=1.-.15*smoothstep(.493,.5,max(panel.x,panel.y));
  }
}else if(uSetting<5.){
   float x=gap.x,y=gap.y,z=gap.z;
   float glow=uWarmth*.12+.36*sin(3.14159*uSunrise);
   bool shop=uSetting==3., patio=uSetting==2., evening=uSetting==4.;
   if(vRoomPosition.y<=.001 && min(vRoomPosition.x,vRoomPosition.z)<-3.04)discard;
   if(abs(n.y)<.01 && min(x,z)<.015){
     bool left=x<z;
     vec4 cut=left?uLeftCut:uRightCut;
     float along=x+z;
     float dx=abs(along-cut.x);
     float span=cut.w<0.?max(dx-cut.y,y+cut.w):length(vec2(dx,max(0.,y-cut.w)))-cut.y;
     if(patio && y>cut.z)discard;
     if(shop&&!left)span=length(vec2(dx,y-cut.w))-cut.y;
     if(cut.y>0. && y>cut.z-.21 && span<.205)discard;
     vec3 paint=shop?vec3(.065,.151,.173):evening?vec3(.80,.44,.28):patio?vec3(.83,.59,.39):vec3(.76,.68,.46);
     float shadow=1.-min(.4,.19*broadOcclusion+.07*contactOcclusion);
     diffuseColor.rgb=paint*shadow;
     if(y<.88){
       if(shop){
         diffuseColor.rgb=vec3(.25,.102,.045)*(.9+.1*sin(54.*y+sin(along*3.)));
         if(abs(y-.67)<.024)diffuseColor.rgb=vec3(.76,.41,.093);
       }else{
         vec2 tile=abs(fract(vec2(along,y)/.76)-.5);
         float motif=1.-smoothstep(.18,.21,tile.x+tile.y);
         vec3 glaze=evening?vec3(.43,.15,.09):vec3(.067,.265,.25);
         diffuseColor.rgb=mix(vec3(.82,.71,.53),glaze,motif+.32*smoothstep(.44,.48,max(tile.x,tile.y)));
         if(y>.76)diffuseColor.rgb=glaze;
       }
     }
     if(patio&&y>1.09)diffuseColor.rgb=vec3(.94,.74,.50);
     if(shop&&!left){
       float shaft=smoothstep(2.,2.5,y+.55*x)*(1.-smoothstep(4.9,5.55,y+.55*x));
       diffuseColor.rgb*=.84+.47*shaft;
     }
     if(cut.y>0. && !patio){
       float recess=max(span,cut.z-y);
       diffuseColor.rgb*=.72+.28*smoothstep(.2,.5,recess);
     }
     if(uSetting==1.&&!left){
       float aperture=length(vec2(along-4.05,max(0.,y+.39*along-3.38)));
       diffuseColor.rgb*=.78+.57*(1.-smoothstep(3.22,3.68,aperture));
     }
     diffuseColor.rgb*=1.+glow;
     diffuseColor.rgb*=.975+.05*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
   }else if(n.y>.99&&abs(vRoomPosition.y)<.002){
     float shaft=x*.71+z*.43+.03*sin(uBreeze);
     float light=smoothstep(1.4,1.92,shaft)*(1.-smoothstep(5.93,6.6,shaft));
     if(shop){
       diffuseColor.rgb=vec3(.60,.321,.163)*(.91+.031*sin(73.*z+2.*sin(x))+.045*sin(z*6.));
       diffuseColor.rgb*=.74+.26*smoothstep(.0,.012,abs(fract(z*.71)-.5));
     }else if(patio || evening){
       vec2 joint=abs(fract(vec2(x,z)/2.23)-.5);
       diffuseColor.rgb=(evening?vec3(.79,.42,.224):vec3(.78,.57,.39))*(1.-.16*smoothstep(.489,.499,max(joint.x,joint.y)));
     }
     if(uSetting==1.){
       float bars=abs(mod(x*.46+z,2.42)-1.21);
       light*=.54+.46*smoothstep(.015,.17,bars);
     }
     diffuseColor.rgb*=mix(vec3(.57,.64,.76),vec3(1.24,1.08,.88),light)+.38*glow;
   }
}else if(uSetting>=5.){
   if(vRoomPosition.y<=.001 && min(vRoomPosition.x,vRoomPosition.z)<-3.04)discard;
   vec3 local=uSetting==5.?gap.zyx:gap;
   float x=local.x, y=local.y, z=local.z;
   if(abs(n.y)<.01 && min(x,z)<.015){
     bool left=x<z;
     if(left && z>.34 && z<11.81 && y>.86 && y<8.05)discard;
     if(!left && x>.61 && x<8.02 && y>3.66 && y<7.90)discard;
     float across=x+z;
     vec3 plaster=left?vec3(.39,.49,.39):vec3(.81,.55,.315);
     float occlusion=1.-min(.37,broadOcclusion*.17+contactOcclusion*.08);
     diffuseColor.rgb=plaster*occlusion;
     if(y<.89){
       float grain=.05*sin(y*84.+sin(across*3.));
       diffuseColor.rgb=vec3(.32,.133,.058)*(.84+grain+.12*sin(y*18.+sin(across)));
       if(y>.78||abs(y-.23)<.025) diffuseColor.rgb=vec3(.62,.327,.114);
     }
     if(uSetting==5. && !left && y<3.74){
       vec2 tile=vec2(across/1.36,(y-.2)/.69);
       tile.x+=.5*mod(floor(tile.y),2.);
       vec2 edge=abs(fract(tile)-.5);
       float grout=smoothstep(.469,.495,max(edge.x,.5*edge.y+.25));
       vec3 glaze=vec3(.73,.76,.58)*(.94+.065*sin(dot(floor(tile),vec2(71.,33.))));
       diffuseColor.rgb=mix(glaze,vec3(.42,.38,.26),grout)*occlusion;
       if(y<.21)diffuseColor.rgb=vec3(.37,.18,.065);
     }
     if(!left && y<3.74) diffuseColor.rgb*=.49+.51*smoothstep(.0,.75,3.74-y);
   }
   if(n.y>.99 && abs(vRoomPosition.y)<.002){
      float grain=sin(z*91.+1.7*sin(x*1.5+z)+sin(41.*z));
      float joint=1.-smoothstep(.002,.014,abs(fract(z*.75)-.5));
      diffuseColor.rgb=vec3(.71,.49,.284)*(.98+.019*grain-.14*joint+.027*sin(z*6.));
   }
   // Project the window's grid over both planes in room space.
   if(min(x,z)<.015 || (n.y>.99 && abs(vRoomPosition.y)<.002)){
     float h=y+.68*x;
     float w=z+.38*x;
     float bl=.04+.021*x;
     float lit=smoothstep(.93-bl,.93+bl,h)*(1.-smoothstep(7.98-bl,7.98+bl,h))*smoothstep(.43-bl,.43+bl,w);
     float bar=min(abs(h-4.59),abs(mod(w-.43+1.88,3.76)-1.88));
     lit*=mix(.24,1.,smoothstep(.08-bl,.08+bl,bar));
     diffuseColor.rgb*=mix(vec3(.48,.57,.72),vec3(1.26,1.17,1.01),lit);
     diffuseColor.rgb+=lit*vec3(.114,.080,.034)*(uWarmth+1.8*sin(3.14159*uSunrise));
   }
}
`;
