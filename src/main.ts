import { CaptiveLights } from "./captive-lights";
import { MarbleFeel, Journey, almost, release, personality } from "./feel";
import { glassContact, rooms } from "./interiors";
import { lampPulse } from "./garden";
import { setupViews, setting, keySide, night } from "./views";
import { Immersion, BouncePhrase } from "./resonance";
import { Flight } from "./flight";
import { PlayAreaSolver } from "./play-area-solver";
import { createCollisionMaterials } from "./collision-materials";
import { ColorDraw, type Piece } from "./color-selection";
import { insideTriangle, clearsTriangle, clearCornerPoints } from "./play-area";
import { ScoreToken } from "./score-token";
import { lighting, updateLights } from "./marble-light";
import { ContactShadows } from "./contact-shadows";
import { GameAudio } from "./audio";
import { mountUI, $, icons, svg } from "./ui";
import * as THREE from "three";
import { MatchMist } from "./smoke";
import * as CANNON from "cannon-es";
import { createMarbleMaterial } from "./marble-art";
import { AdaptiveQuality } from "./quality";
import { findMatches } from "./matches";
import { MatchLifecycle } from "./match-lifecycle";
import { loadBest, saveBest } from "./persistence";
import { pointerAim } from "./input";
import "./style.css";
import {
  daylight,
  sunrise,
  warmth,
  roomMaterial,
  roomOutline,
} from "./room-art";
import {
  Rhythm,
  throwReadiness,
  clearScore,
  extraLightPoints,
  nextChain,
} from "./cadence";
import { palette, lightColor } from "./palette";
import { pickTarget, solveThrow, ThrowPreview, type AimTarget } from "./aiming";
import {
  roomRotation,
  roomOffset,
  roomGravity,
  throwOrigin,
} from "./room-feel";

mountUI();
if (matchMedia("(hover: none)").matches)
  $("#hint").textContent = "Drag to aim · release to throw";
let score = 0;
let best = loadBest(() => localStorage);
$("#best").textContent = String(best);
const scene = new THREE.Scene();
const room = new THREE.Group();
room.quaternion.copy(roomRotation);
room.position.copy(roomOffset);
scene.add(room);
room.updateMatrixWorld(true);
const worldToRoomLighting = room.matrixWorld.clone().invert();
scene.background = new THREE.Color("#f4ecdf");
scene.fog = new THREE.Fog("#f4ecdf", 18, 43);
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance",
});
const quality = new AdaptiveQuality(innerWidth, innerHeight, devicePixelRatio);
renderer.setPixelRatio(quality.ratio);
renderer.info.autoReset = false;
renderer.setClearColor("#f4ecdf");
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
$("#world").appendChild(renderer.domElement);
const camera = new THREE.PerspectiveCamera(
  40,
  innerWidth / innerHeight,
  0.1,
  70,
);
camera.position.set(8, 8.1, 10);
camera.lookAt(
  new THREE.Vector3(-0.5, 0.55, -0.5)
    .applyQuaternion(roomRotation)
    .add(roomOffset),
);
const world = new CANNON.World({
  gravity: new CANNON.Vec3(roomGravity.x, roomGravity.y, roomGravity.z),
  allowSleep: true,
});
world.broadphase = new CANNON.SAPBroadphase(world);
const collisionMaterials = createCollisionMaterials(world);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

const wallBodies = new Set<number>();
function box(
  size: number[],
  pos: number[],
  color: string,
  physical = true,
  rotation = 0,
) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(...(size as [number, number, number])),
    roomMaterial(color, worldToRoomLighting),
  );
  mesh.position.set(...(pos as [number, number, number]));
  mesh.rotation.y = rotation;
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  if (size[1] <= 10 && size[0] !== 50)
    mesh.add(
      roomOutline(new THREE.EdgesGeometry(mesh.geometry), "#514439", 0.48),
    );
  room.add(mesh);
  let body: CANNON.Body | undefined;
  if (physical) {
    body = new CANNON.Body({
      mass: 0,
      material: collisionMaterials.room,
      shape: new CANNON.Box(
        new CANNON.Vec3(size[0] / 2, size[1] / 2, size[2] / 2),
      ),
    });
    body.position.set(...(pos as [number, number, number]));
    body.quaternion.setFromEuler(0, rotation, 0);
    // SAP sorts static AABBs: refresh bounds after placing the room collider.
    body.updateAABB();
    world.addBody(body);
    if (size[1] > 10) wallBodies.add(body.id);
  }
  return body;
}
const floor = box([50, 0.3, 50], [10, -0.15, 10], "#eee1c9")!;
const lively = $<HTMLInputElement>("#lively");
lively.checked = new URLSearchParams(location.search).get("feel") !== "classic";
const feel = new MarbleFeel(lively.checked);
feel.configure(world);
const solver = new PlayAreaSolver(floor, feel);
solver.iterations = 12;
world.solver = solver;
const leftWall = box([0.22, 18, 35], [-3.15, 9, 14.3], "#99b9b3");
box([35, 18, 0.22], [14.3, 9, -3.15], "#eac5b2");
box([0.09, 0.16, 28], [-3, 0.08, 11], "#405854");
box([28, 0.16, 0.09], [11, 0.08, -3], "#405854");
// A low diagonal rail closes the two walls into a triangular collecting tray.
box([7.1, 0.25, 0.18], [-0.5, 0.125, -0.5], "#794738", true, Math.PI / 4);
box([7.1, 0.035, 0.22], [-0.5, 0.264, -0.5], "#d8a372", false, Math.PI / 4);
const trayShape = new THREE.Shape();
trayShape.moveTo(-2.99, -2.99);
trayShape.lineTo(-2.99, 1.97);
trayShape.lineTo(1.97, -2.99);
trayShape.closePath();
const tray = new THREE.Mesh(
  new THREE.ShapeGeometry(trayShape),
  roomMaterial("#24685f", worldToRoomLighting),
);
tray.material.side = THREE.DoubleSide;
tray.rotation.x = Math.PI / 2;
tray.scale.y = 1;
tray.position.y = 0.006;
tray.receiveShadow = true;
room.add(tray);
const radius = 0.36,
  geometry = new THREE.SphereGeometry(radius, 32, 20);
function marbleMaterial(piece: Piece, sparks?: CaptiveLights) {
  const variant = Math.random();
  const finish = piece.perfect
    ? "perfect"
    : (palette[piece.color].finish ?? "normal");
  return createMarbleMaterial(
    palette[piece.color].color,
    variant,
    finish,
    sparks ?? new CaptiveLights(finish, variant * 2 * Math.PI, piece.lights),
  );
}

const contacts = new ContactShadows(room, radius);
type Ball = Piece & {
  body: CANNON.Body;
  mesh: THREE.Mesh<THREE.SphereGeometry, THREE.MeshMatcapMaterial>;
  born: number;
  impact: number;
  squash: number;
  pullUntil: number;
  journey: Journey;
  impactNormal: THREE.Vector3;
  launched: boolean;
  reachedPile: boolean;
  banked: boolean;
  clearingAt: number;
};
let balls: Ball[] = [];
let elapsed = 0,
  lastThrow = -10;
const colorDraw = new ColorDraw();
const lightVelocity = new THREE.Vector3();
const lightSpin = new THREE.Vector3();
const contactDirection = new THREE.Vector3();
const incoming = new THREE.Vector3();
const roomVelocityToView = new THREE.Matrix3();
let current = colorDraw.capture(0),
  next = colorDraw.capture(1),
  following = colorDraw.capture(3);
let aim = 0,
  power = 0.5;
let target: AimTarget = {
  point: new THREE.Vector3(0.1, 0, 0.2),
  normal: new THREE.Vector3(0, 1, 0),
  surface: "floor",
};
let hasTarget = true,
  aiming = false,
  aimDirty = false;
let pointerPosition = { x: innerWidth * 0.5, y: innerHeight * 0.58 };
const raycaster = new THREE.Raycaster();
const inverseRoom = new THREE.Matrix4();
const audio = new GameAudio(
  new URLSearchParams(location.search).get("audio") === "ambient"
    ? "ambient"
    : "playback",
);
const handScene = new THREE.Scene();
const handCamera = new THREE.PerspectiveCamera(
  35,
  innerWidth / innerHeight,
  0.1,
  10,
);
handCamera.position.z = 5;
const hand = new THREE.Mesh(
  new THREE.SphereGeometry(radius, 64, 40),
  marbleMaterial(current),
);
handScene.add(hand);
const chanceSegments = Array.from(
  document.querySelectorAll<HTMLElement>(".chance-lights i"),
);
const lightSegment = $(".chance-lights b");
function updateChanceLights() {
  const glow = colorDraw.glow;
  const descriptions: string[] = [];
  const describe = (value: number) =>
    value === 0 ? "at base" : value < 0.5 ? "growing" : "high";
  chanceSegments.forEach((segment, color) => {
    segment.style.setProperty("--chance-color", palette[color].color);
    segment.style.setProperty(
      "--chance-glow",
      String(Math.sqrt(glow.perfects[color])),
    );
    descriptions.push(
      `Perfect ${palette[color].name}: ${describe(glow.perfects[color])}`,
    );
  });
  lightSegment.style.setProperty(
    "--chance-glow",
    String(Math.sqrt(glow.light)),
  );
  descriptions.push(`Light: ${describe(glow.light)}`);
  $(".chance-lights").setAttribute("aria-label", descriptions.join(". "));
}
function updateHand() {
  hand.material.dispose();
  hand.material = marbleMaterial(current);
  $("#next-name").textContent = previewPiece($(".pocket-ball"), next);
  const later = $("#following");
  const name = previewPiece(later, following);
  later.setAttribute(
    "aria-label",
    `Then ${name}, ${later.getAttribute("aria-label")}`,
  );
  updateChanceLights();
}
function previewPiece(pocket: HTMLElement, piece: Piece) {
  const p = palette[piece.color];
  pocket.dataset.finish = piece.perfect ? "perfect" : (p.finish ?? "normal");
  pocket.style.setProperty("--ball", p.color);
  pocket.style.setProperty("--dark", p.dark);

  const nucleus =
    piece.perfect || piece.color === lightColor || piece.lights === 1;
  const satellites = piece.lights - Number(nucleus);
  pocket.replaceChildren(
    ...Array.from({ length: piece.lights }, (_, i) => {
      const dot = document.createElement("i");
      const angle = (2 * Math.PI * i) / Math.max(1, satellites);
      const r = nucleus && i === 0 ? 0 : 23;
      dot.style.left = 50 + r * Math.sin(angle) + "%";
      dot.style.top = 50 + r * Math.cos(angle) + "%";
      return dot;
    }),
  );
  pocket.setAttribute(
    "aria-label",
    piece.lights === 1 ? "1 light" : piece.lights + " lights",
  );
  return piece.perfect ? `Perfect ${p.name}` : p.name;
}
const physicsStep = 1 / 90;
let lastSound = 0,
  lastKiss = -10,
  lastRattle = -10,
  sweepAt = -10;

function impactSurface(other: CANNON.Body, position: CANNON.Vec3) {
  if (other.mass > 0) return "glass";
  if (other === floor) return insideTriangle(position) ? "felt" : "floor";
  if (wallBodies.has(other.id)) return other === leftWall ? "left" : "right";
  return "rail";
}
function addBall(
  piece: Piece,
  position: THREE.Vector3,
  sparks?: CaptiveLights,
) {
  const { color, perfect } = piece;
  const body = new CANNON.Body({
    mass: 1,
    shape: new CANNON.Sphere(radius),
    material: collisionMaterials.forColor(color),
    linearDamping: 0.18,
    angularDamping: 0.48,
    sleepSpeedLimit: 0.16,
    sleepTimeLimit: 0.8,
  });
  feel.tune(body, color, perfect);
  body.position.set(position.x, position.y, position.z);
  body.updateAABB();
  world.addBody(body);
  const mesh = new THREE.Mesh(geometry, marbleMaterial(piece, sparks));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.position.copy(position);
  room.add(mesh);
  const ball = {
    body,
    mesh,
    ...piece,
    born: elapsed,
    impact: -10,
    squash: 0.025,
    pullUntil: -1,
    journey: new Journey(),
    impactNormal: new THREE.Vector3(0, 1, 0),
    launched: false,
    reachedPile: false,
    banked: false,
    clearingAt: -1,
  };
  balls.push(ball);
  aimDirty = true;
  const phrase = new BouncePhrase();
  body.addEventListener(
    "collide",
    (e: { contact: CANNON.ContactEquation; body: CANNON.Body }) => {
      const impact = Math.abs(e.contact.getImpactVelocityAlongNormal());
      if (ball.launched && !ball.reachedPile) {
        if (
          wallBodies.has(e.body.id) &&
          elapsed - ball.born < 2.2 &&
          impact > 1
        ) {
          ball.banked = true;
        }
        if (
          wallBodies.has(e.body.id) &&
          impact > 0.76 &&
          elapsed - ball.born < 4
        )
          ball.journey.bank(e.body.id, world.time);
        if (e.body.mass > 0) ball.reachedPile = true;
      }
      if (impact > 1.2) {
        ball.impact = elapsed;
        ball.squash = feel.enabled
          ? Math.min(0.046, 0.014 + 0.0042 * impact)
          : 0.025;
        if (feel.enabled && shotSerial > 0) ball.pullUntil = world.time + 1.65;
        ball.impactNormal.set(e.contact.ni.x, e.contact.ni.y, e.contact.ni.z);
        if (!reduced.matches) {
          contactDirection
            .copy(ball.impactNormal)
            .multiplyScalar(e.contact.bi === body ? 1 : -1)
            .applyMatrix3(roomVelocityToView);
          // Use the same incoming direction for both shells. Their opposing
          // contact normals give the lights opposite twists on a glancing hit.
          const a = e.contact.bi.velocity,
            b = e.contact.bj.velocity;
          incoming
            .set(a.x - b.x, a.y - b.y, a.z - b.z)
            .multiplyScalar(a.lengthSquared() < b.lengthSquared() ? -1 : 1)
            .applyMatrix3(roomVelocityToView);
          mesh.material.userData.sparks.impact(
            impact,
            contactDirection,
            incoming,
          );
        }
      }
      const surface = impactSurface(e.body, body.position);
      if (
        !reduced.matches &&
        ball === activeThrow &&
        !ball.reachedPile &&
        impact > 2 &&
        surface !== "rail"
      ) {
        printBounce(ball, surface);
      }
      const pan = (body.position.x - body.position.z) * 0.13;
      if (feel.enabled && shotSerial > 0 && surface === "glass") {
        if (impact > 0.16 && impact <= 0.6 && elapsed - lastKiss > 0.21) {
          audio.kiss(color, pan);
          lastKiss = elapsed;
        }
        if (impact > 3.8 && elapsed - lastRattle > 0.36) {
          const neighbour = balls.find(
            (other) =>
              other !== ball &&
              other.body !== e.body &&
              other.body.position.distanceSquared(body.position) < 2.56 &&
              other.body.velocity.lengthSquared() < 0.36,
          );
          if (neighbour) {
            audio.rattle(neighbour.color, pan);
            lastRattle = elapsed;
          }
        }
      }
      // A slow frame may contain several physics ticks. Keep bounce intervals
      // independent of the time the renderer takes to present that frame.
      const impactTime = world.stepnumber * physicsStep;
      if (impact > 0.6 && impactTime - lastSound > 0.07) {
        const volume = Math.min(0.045, impact * 0.007);
        const now = performance.now() / 1000;
        const answer =
          ball.launched &&
          !ball.reachedPile &&
          phrase.strike(impactTime / gameplaySpeed);
        audio.impact(
          impact,
          color,
          glassContact(setting.value, surface, body.position)
            ? "pane"
            : surface,
          volume,
          pan,
          immersion.level(now),
          answer,
          rooms[setting.value].slug === "eve",
        );
        if (
          feel.enabled &&
          (balls.length === 1 || surface === "felt" || surface === "floor")
        ) {
          audio.bodyNote(color, volume, pan, balls.length === 1);
        }
        lastSound = impactTime;
      }
    },
  );
  return ball;
}
function removeBall(ball: Ball) {
  aimDirty = true;
  contacts.forget(ball.body.id);
  if (activeThrow === ball) activeThrow = null;
  world.removeBody(ball.body);
  room.remove(ball.mesh);
  ball.mesh.material.dispose();
  balls = balls.filter((b) => b !== ball);
}
function seed() {
  const positions = [
    [-2.53, -2.49, 2],
    [-1.8, -2.5, 3],
    [-2.5, -1.75, 1],
    [-1.78, -1.74, 4],
    [-1.05, -2.48, 2],
    [-2.49, -1.01, 0],
    [-1.05, -1.75, 1],
    [-1.77, -1.01, 0],
  ];
  for (const [x, z, c] of positions)
    addBall(colorDraw.capture(c), new THREE.Vector3(x, 0.38, z));
}
function chooseColor() {
  return colorDraw.piece(balls.map((ball) => ball.color));
}
function trajectory() {
  return solveThrow(target);
}
let activeThrow: Ball | null = null;
let readySince = -10;
const rhythm = new Rhythm();
let buffered:
  { shot: ReturnType<typeof trajectory>; until: number } | undefined;
function readyToThrow(ahead = 0) {
  return (
    !activeThrow ||
    throwReadiness(
      elapsed - lastThrow + ahead,
      activeThrow.reachedPile,
      activeThrow.body.velocity.length(),
      rhythm.interval,
    )
  );
}
const immersion = new Immersion();
function throwBall() {
  if (dialogOpen() || !hasTarget) return;
  audio.unlock();
  if (!readyToThrow()) {
    if (!buffered && readyToThrow(0.08 * gameplaySpeed))
      buffered = { shot: trajectory(), until: performance.now() + 105 };
    return;
  }
  launch(trajectory());
}
function launch({ origin, velocity }: ReturnType<typeof trajectory>) {
  buffered = undefined;
  const now = performance.now() / 1000;
  rhythm.strike(now);
  audio.energy = rhythm.level(now);
  const b = addBall(current, origin, hand.material.userData.sparks);
  b.launched = true;
  if (feel.enabled) b.pullUntil = world.time + 2.5;

  shotSerial++;
  activeThrow = b;
  readySince = -1;
  b.body.velocity.set(velocity.x, velocity.y, velocity.z);
  b.body.angularVelocity.set(-5, 1.5, 4);
  lastThrow = elapsed;
  document.body.classList.add("playing");
  current = next;
  next = following;
  following = chooseColor();
  updateHand();
  immersion.attend(performance.now() / 1000);
  audio.launch(b.color);
  aimDirty = true;
}
const dotGeometry = new THREE.SphereGeometry(0.052, 12, 8);
const dotMaterial = new THREE.MeshMatcapMaterial({
  color: "#fffaf0",
  toneMapped: false,
});
const guideHandCircle = { value: new THREE.Vector3() };
const guideBufferHeight = { value: 1 };
const guideHandScreen = new THREE.Vector3();
const guideMaskDeclarations =
  "uniform vec3 uHandCircle; uniform float uBufferHeight;\n";
const guideMask =
  "diffuseColor.a *= smoothstep(uHandCircle.z, uHandCircle.z + .012, length(gl_FragCoord.xy / uBufferHeight - uHandCircle.xy));\n";
dotMaterial.transparent = true;
dotMaterial.depthWrite = false;
dotMaterial.onBeforeCompile = (shader) => {
  shader.uniforms.uHandCircle = guideHandCircle;
  shader.uniforms.uBufferHeight = guideBufferHeight;
  shader.vertexShader =
    "attribute float guideOpacity; varying float vGuideOpacity;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvGuideOpacity = guideOpacity;",
    );
  shader.fragmentShader =
    guideMaskDeclarations +
    "varying float vGuideOpacity;\n" +
    shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      "diffuseColor.a *= vGuideOpacity;\n" +
        guideMask +
        "#include <opaque_fragment>",
    );
  shader.fragmentShader = shader.fragmentShader.replace(
    "vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;",
    "float rim = smoothstep(0.38, 0.50, abs(dot(normal, viewDir))); vec3 outgoingLight = mix(vec3(0.105,0.12,0.085), diffuseColor.rgb, rim);",
  );
};
const dotOpacity = new THREE.InstancedBufferAttribute(new Float32Array(64), 1);
dotOpacity.setUsage(THREE.DynamicDrawUsage);
dotGeometry.setAttribute("guideOpacity", dotOpacity);
const dots = new THREE.InstancedMesh(dotGeometry, dotMaterial, 64);
dots.visible = false;
dots.frustumCulled = false;
dots.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
room.add(dots);
const aimTransform = new THREE.Object3D();
const preview = new ThrowPreview();
const markerEye = camera.position.clone().applyMatrix4(worldToRoomLighting);
const targetMarker = new THREE.Mesh(
  new THREE.RingGeometry(0.12, 0.17, 32),
  new THREE.MeshBasicMaterial({
    color: "#264947",
    side: THREE.DoubleSide,
    toneMapped: false,
    depthWrite: false,
  }),
);
targetMarker.material.transparent = true;
// A flat two-sided guide needs only one transparent draw.
targetMarker.material.forceSinglePass = true;
targetMarker.material.onBeforeCompile = (shader) => {
  shader.uniforms.uHandCircle = guideHandCircle;
  shader.uniforms.uBufferHeight = guideBufferHeight;
  shader.fragmentShader =
    guideMaskDeclarations +
    shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      guideMask + "#include <opaque_fragment>",
    );
};
room.add(targetMarker);
targetMarker.visible = false;
function drawAim(show: boolean) {
  aiming = show && hasTarget;
  dots.visible = aiming;
  targetMarker.visible = aiming;
  if (aiming) aimDirty = true;
}
function refreshAim() {
  const points = preview.trace(
    target,
    balls.map((b) => b.body),
    feel.enabled ? personality(current.color, current.perfect) : undefined,
  );
  dots.count = points.length;
  points.forEach((point, i) => {
    aimTransform.position.copy(point);
    const progress = Math.min(1, preview.distances[i] / 16);
    aimTransform.scale.setScalar(1 - progress * 0.62);
    dotOpacity.setX(
      i,
      0.95 * Math.pow(1 - progress, 0.7) * preview.visibility[i],
    );
    aimTransform.updateMatrix();
    dots.setMatrixAt(i, aimTransform.matrix);
  });
  dots.instanceMatrix.needsUpdate = true;
  dotOpacity.needsUpdate = true;
  // Pull the tilted ring clear of the skirting along the viewing ray,
  // keeping its centre under the pointer even at the join.
  const { x, y, z } = target.normal;
  targetMarker.position
    .copy(target.point)
    .addScaledVector(target.normal, 0.022)
    .lerp(markerEye, 0.08 * y * Math.hypot(x, z));
  targetMarker.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 0, 1),
    target.normal,
  );
  aimDirty = false;
}
function aimAt(x: number, y: number, userInput = true) {
  pointerPosition = { x, y };
  if (x < 0 || x > innerWidth || y < 0 || y > innerHeight) {
    hasTarget = false;
    drawAim(false);
    return;
  }
  camera.updateMatrixWorld();
  room.updateWorldMatrix(true, false);
  raycaster.setFromCamera(
    new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2),
    camera,
  );
  inverseRoom.copy(room.matrixWorld).invert();
  const hit = pickTarget(raycaster.ray.clone().applyMatrix4(inverseRoom));
  hasTarget = !!hit;
  if (hit) {
    if (userInput) immersion.attend(performance.now() / 1000);
    target = hit;
    aim = THREE.MathUtils.clamp((x / innerWidth - 0.5) * 2, -1, 1);
    power = THREE.MathUtils.clamp(trajectory().velocity.length() / 18, 0, 1);
    if (!document.body.classList.contains("playing")) {
      const hint =
        lastPointerType === "keyboard"
          ? "Arrows to aim · Space to throw"
          : lastPointerType === "touch"
            ? "Drag to aim · release to throw"
            : "Point to aim · click to throw";
      if ($("#hint").textContent !== hint) $("#hint").textContent = hint;
    }
  }
  drawAim(!!hit);
}
const smokeCanvas = document.createElement("canvas");
smokeCanvas.width = 64;
smokeCanvas.height = 64;
const ctx = smokeCanvas.getContext("2d")!;
const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
gradient.addColorStop(0, "#ffffffe6");
gradient.addColorStop(0.45, "#ffffff88");
gradient.addColorStop(1, "#ffffff00");
ctx.fillStyle = gradient;
ctx.fillRect(0, 0, 64, 64);
const smokeTexture = new THREE.CanvasTexture(smokeCanvas);
const mist = new MatchMist(smokeTexture);
room.add(mist.mesh);
const mistRotation = room.quaternion
  .clone()
  .invert()
  .multiply(camera.quaternion);
const flight = new Flight(mistRotation);
room.add(flight.mesh);
const prints = Array.from({ length: 4 }, () => {
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(0.79, 1, 36),
    new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  mesh.visible = false;
  mesh.renderOrder = -1;
  room.add(mesh);
  return { mesh, at: -10 };
});
let printIndex = 0;
function printBounce(ball: Ball, surface: ReturnType<typeof impactSurface>) {
  const mark = prints[printIndex++ % prints.length];
  mark.at = elapsed;
  const m = mark.mesh,
    p = ball.body.position;
  m.position.set(p.x, p.y, p.z);
  if (surface === "left") {
    m.rotation.set(0, Math.PI / 2, 0);
    m.position.x = -3.02;
  } else if (surface === "right") {
    m.rotation.set(0, 0, 0);
    m.position.z = -3.02;
  } else {
    m.rotation.set(-Math.PI / 2, 0, 0);
    m.position.y = 0.025;
  }
  m.material.color.set(palette[ball.color].color);
}
let sunriseAt = -10;
function puff(ball: Ball) {
  if (reduced.matches) return;
  mist.emit(ball.mesh.position, palette[ball.color].color);
}
const scoreToken = new ScoreToken($(".score-effects"), $("header"));
const matchLifecycle = new MatchLifecycle();
let lastClear = -10,
  chain = 0;
let shotSerial = 0,
  lastClearShot = -1;
type Ripple = {
  mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  age: number;
};
const rippleGeometry = new THREE.RingGeometry(0.86, 1, 48);
let ripples: Ripple[] = [];
function clearGroup(matched: Ball[], originatingShot: number) {
  if (matched.length < 3) {
    for (const ball of matched) ball.clearingAt = -1;
    return;
  }
  colorDraw.recordMatch(matched.map((ball) => ball.color));
  updateChanceLights();
  chain = nextChain(
    chain,
    elapsed - lastClear,
    originatingShot === lastClearShot,
  );
  lastClearShot = originatingShot;
  lastClear = elapsed;
  const banked = matched.some((b) => b.banked);
  const centre = new THREE.Vector3();
  for (const b of matched) centre.add(b.mesh.position);
  centre.divideScalar(matched.length);
  if (!reduced.matches) {
    const ring = new THREE.Mesh(
      rippleGeometry,
      new THREE.MeshBasicMaterial({
        color: palette[matched[0].color].color,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(centre.x, 0.026, centre.z);
    room.add(ring);
    ripples.push({ mesh: ring, age: 0 });
  }
  const screen = room.localToWorld(centre.clone()).project(camera);
  const clearedCorner = clearsTriangle(
    matched.map((ball) => ball.body.position),
    balls
      .filter((ball) => !matched.includes(ball))
      .map((ball) => ball.body.position),
  );
  const perfects = matched.filter((ball) => ball.perfect).length;
  const lightBonus = matched.reduce(
    (sum, b) => sum + extraLightPoints(b.lights),
    0,
  );
  const matchPoints = clearScore(
    matched.length,
    banked,
    chain,
    perfects,
    lightBonus,
  );
  const points = matchPoints + (clearedCorner ? clearCornerPoints : 0);

  score += points;
  $("#score").textContent = String(score);
  if (!reduced.matches) {
    scoreToken.release(
      matched.map((ball) => {
        const point = room
          .localToWorld(ball.mesh.position.clone())
          .project(camera);
        return {
          x: point.x,
          y: point.y,
          color: ball.color,
          count: ball.lights,
          perfect: ball.perfect,
        };
      }),
    );
  }
  if (score > best) {
    best = score;
    $("#best").textContent = String(best);
    saveBest(best, () => localStorage);
  }
  if (feel.enabled) release(balls, matched, world.time);
  for (const b of matched) {
    puff(b);
    removeBall(b);
  }
  // Removing supports must wake the pile so suspended marbles fall.
  for (const remaining of balls) remaining.body.wakeUp();
  if (clearedCorner) sunriseAt = elapsed;
  const families = new Set(matched.map((ball) => ball.color));
  families.delete(lightColor);
  audio.resolve(matched[0].color, chain, clearedCorner, [...families]);
  if (feel.enabled) {
    const sweep = balls.length === 0;
    if (sweep) {
      sweepAt = elapsed;
      sunriseAt = elapsed;
    }
    const traveler = matched.find((b) => b.journey.returned);
    const solo = matched.reduce((a, b) =>
      a.journey.banks >= b.journey.banks ? a : b,
    );
    audio.flourish(
      (traveler ?? solo).color,
      solo.journey.banks,
      !!traveler,
      sweep,
    );
  }
  scoreToken.show(
    points,
    matched.length,
    banked,
    screen,
    chain,
    clearedCorner,
    {
      colors: matched.map((ball) => ball.color),
      lights: matched.filter((ball) => ball.color === lightColor).length,
      perfects,
      lightBonus,
      perfectBonus:
        matchPoints - clearScore(matched.length, banked, chain, 0, lightBonus),
      shot: originatingShot,
    },
  );
}
function checkMatches() {
  const groups = findMatches(
    balls
      .filter((b) => elapsed - b.born > 0.35 && b.clearingAt < 0)
      .map((b) => ({
        id: b.body.id,
        color: b.color,
        x: b.body.position.x,
        y: b.body.position.y,
        z: b.body.position.z,
      })),
    radius * 2,
  );
  for (const group of matchLifecycle.observe(groups, elapsed, shotSerial)) {
    for (const ball of balls)
      if (group.ids.includes(ball.body.id)) ball.clearingAt = elapsed;
    audio.tone(660, 0.025, 0.22);
  }
}

function dialogOpen() {
  return !!document.querySelector("dialog[open]");
}
let drag: { id: number; width: number; height: number } | null = null;
let lastPointerType = "mouse";
const surface = $("#world");
// Claim gameplay touches before an embedded browser treats a drag as scrolling.
// Keep native touch behaviour on dialogs and buttons outside the play surface.
for (const type of ["touchstart", "touchmove"] as const) {
  surface.addEventListener(
    type,
    (event) => {
      if (!dialogOpen() && event.cancelable) event.preventDefault();
    },
    { passive: false },
  );
}

// Touch aims above the fingertip; the same mapping is used on release.
const touchFeedback = document.createElementNS(
  "http://www.w3.org/2000/svg",
  "svg",
);
touchFeedback.classList.add("touch-aim");
touchFeedback.setAttribute("aria-hidden", "true");
touchFeedback.innerHTML =
  '<line class="touch-aim-link"/><circle class="touch-aim-ring" r="10"/>';
document.body.appendChild(touchFeedback);
const touchLink = touchFeedback.querySelector("line")!;
const touchRing = touchFeedback.querySelector("circle")!;
const touchTargetScreen = new THREE.Vector3();
function aimFromPointer(e: PointerEvent) {
  const touch = e.pointerType === "touch";
  const point = pointerAim(
    e.clientX,
    e.clientY,
    touch,
    innerWidth,
    innerHeight,
  );
  if (!point) {
    hasTarget = false;
    cancelDrag();
    return;
  }
  aimAt(point.x, point.y);
  touchFeedback.classList.toggle("visible", touch && hasTarget);
  if (!touch || !hasTarget) return;
  touchTargetScreen
    .copy(target.point)
    .applyMatrix4(room.matrixWorld)
    .project(camera);
  const x = ((touchTargetScreen.x + 1) * innerWidth) / 2;
  const y = ((1 - touchTargetScreen.y) * innerHeight) / 2;
  const dx = x - e.clientX,
    dy = y - e.clientY;
  const distance = Math.hypot(dx, dy);
  const start = Math.min(24 / Math.max(1, distance), 1);
  const end = Math.max(0, 1 - 14 / Math.max(1, distance));
  touchLink.setAttribute("x1", String(e.clientX + dx * start));
  touchLink.setAttribute("y1", String(e.clientY + dy * start));
  touchLink.setAttribute("x2", String(e.clientX + dx * end));
  touchLink.setAttribute("y2", String(e.clientY + dy * end));
  touchLink.style.opacity = distance > 40 ? "1" : "0";
  touchRing.setAttribute("cx", String(x));
  touchRing.setAttribute("cy", String(y));
}

surface.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || !e.isPrimary || drag || dialogOpen()) return;
  buffered = undefined;
  lastPointerType = e.pointerType;
  surface.focus({ preventScroll: true });
  drag = { id: e.pointerId, width: innerWidth, height: innerHeight };

  surface.setPointerCapture(e.pointerId);
  aimFromPointer(e);
});
surface.addEventListener("pointermove", (e) => {
  if (dialogOpen() || !e.isPrimary || (drag && drag.id !== e.pointerId)) return;
  lastPointerType = e.pointerType;
  if (e.pointerType === "mouse" || drag) aimFromPointer(e);
});
function cancelDrag() {
  buffered = undefined;
  touchFeedback.classList.remove("visible");
  drag = null;

  drawAim(false);
}
surface.addEventListener("pointerup", (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  // A resize event may arrive after pointerup during rotation or viewport changes.
  if (drag.width !== innerWidth || drag.height !== innerHeight) {
    cancelDrag();
    return;
  }
  aimFromPointer(e);
  drag = null;

  if (hasTarget) throwBall();
  touchFeedback.classList.remove("visible");
  if (e.pointerType !== "mouse") drawAim(false);
});
surface.addEventListener("pointerleave", () => {
  if (!drag) drawAim(false);
});
surface.addEventListener("pointercancel", (e) => {
  if (drag?.id === e.pointerId) cancelDrag();
});
surface.addEventListener("lostpointercapture", (e) => {
  if (drag?.id === e.pointerId) cancelDrag();
});
window.addEventListener("blur", cancelDrag);
window.addEventListener("keydown", (e) => {
  if (
    dialogOpen() ||
    e.target instanceof HTMLButtonElement ||
    e.target instanceof HTMLSelectElement
  )
    return;
  if (e.code === "Escape") {
    cancelDrag();
    return;
  }
  if (
    ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(
      e.code,
    )
  ) {
    e.preventDefault();
    if (e.code === "Space") {
      if (e.repeat) return;
      throwBall();
      drawAim(true);
    } else {
      lastPointerType = "keyboard";
      aimAt(
        THREE.MathUtils.clamp(
          pointerPosition.x +
            (e.code === "ArrowLeft" ? -18 : e.code === "ArrowRight" ? 18 : 0),
          0,
          innerWidth,
        ),
        THREE.MathUtils.clamp(
          pointerPosition.y +
            (e.code === "ArrowUp" ? -18 : e.code === "ArrowDown" ? 18 : 0),
          0,
          innerHeight,
        ),
      );
    }
  }
});
$("#sound").onclick = () => {
  audio.setMuted(!audio.muted);
  $("#sound").innerHTML = svg(audio.muted ? icons.mute : icons.sound);
  $("#sound").setAttribute("aria-pressed", String(!audio.muted));
  $("#sound").setAttribute(
    "aria-label",
    audio.muted ? "Turn sound on" : "Turn sound off",
  );
  $("#sound").title = audio.muted ? "Turn sound on" : "Turn sound off";
  audio.tone(440, 0.03, 0.4);
};
lively.onchange = () => {
  feel.enabled = lively.checked;
  feel.configure(world);
  audio.silence();
  for (const b of balls) {
    feel.tune(b.body, b.color, b.perfect);
    b.pullUntil = -1;
  }
  aimDirty = true;
};
world.addEventListener("postStep", () => {
  if (!feel.enabled || shotSerial === 0) return;
  for (const b of balls)
    if (
      b.launched &&
      b.reachedPile &&
      !b.journey.returned &&
      b.body.sleepState !== CANNON.Body.SLEEPING
    )
      b.journey.track(b.body.position);
  if (world.stepnumber % 6 === 0) almost(balls, world.time, radius * 2);
});
$("#help").onclick = () => {
  $<HTMLDialogElement>("#help-dialog").showModal();
  cancelDrag();
};
$("#close-help").onclick = () => $<HTMLDialogElement>("#help-dialog").close();
$("#reset").onclick = () => {
  $<HTMLDialogElement>("#reset-dialog").showModal();
  cancelDrag();
};
$("#cancel-reset").onclick = () =>
  $<HTMLDialogElement>("#reset-dialog").close();
$("#confirm-reset").onclick = () => {
  for (const b of balls) removeBall(b);
  mist.clear();
  document.body.classList.remove("playing");
  matchLifecycle.reset();

  audio.silence();
  flight.clear();
  sunriseAt = sweepAt = lastRattle = lastKiss = -10;
  for (const mark of prints) mark.at = -10;
  $("#hint").textContent =
    lastPointerType === "touch"
      ? "Drag to aim · release to throw"
      : "Point to aim · click to throw";
  lastClear = -10;
  chain = 0;
  immersion.reset();
  rhythm.reset();
  shotSerial = 0;
  lastClearShot = -1;
  activeThrow = null;
  readySince = -10;
  for (const r of ripples) {
    room.remove(r.mesh);
    r.mesh.material.dispose();
  }
  ripples = [];
  score = 0;
  $("#last-clear").textContent = "Clear a group to see its score here.";
  $("#score").textContent = "0";
  colorDraw.reset();
  current = colorDraw.capture(0);
  next = colorDraw.capture(1);
  following = colorDraw.capture(3);
  aim = 0;
  power = 0.5;
  target = {
    point: new THREE.Vector3(0.1, 0, 0.2),
    normal: new THREE.Vector3(0, 1, 0),
    surface: "floor",
  };
  hasTarget = true;
  cancelDrag();
  lastThrow = -10;
  scoreToken.dismiss();
  seed();
  updateHand();
  $<HTMLDialogElement>("#reset-dialog").close();
};
let handRestY = 0;
let handRestX = 0;
let handLift = 0;
let handBaseScale = 0.38;
let handAvailability = 1;
function resize() {
  buffered = undefined;
  if (drag) cancelDrag();
  scoreToken.dismiss();
  quality.resize(innerWidth, innerHeight, devicePixelRatio);
  renderer.setPixelRatio(quality.ratio);
  renderer.setSize(innerWidth, innerHeight);
  frameRoom();
}
function frameRoom() {
  camera.aspect = innerWidth / innerHeight;
  camera.fov = innerWidth < 640 ? 56 : 43;
  camera.setViewOffset(
    innerWidth,
    innerHeight,
    0,
    -innerHeight * 0.045,
    innerWidth,
    innerHeight,
  );

  camera.updateProjectionMatrix();
  if (aiming) aimAt(pointerPosition.x, pointerPosition.y, false);
  handCamera.aspect = camera.aspect;
  handCamera.updateProjectionMatrix();
  const visibleHeight = 2 * Math.tan(THREE.MathUtils.degToRad(35 / 2)) * 5;
  // Keep the resting hand below the release point, leaving the pile visible.
  // This presentation offset does not change the physical launch or aiming.
  camera.updateMatrixWorld();
  room.updateWorldMatrix(true, false);
  const releaseWorld = room.localToWorld(throwOrigin.clone());
  const releaseScreen = releaseWorld.clone().project(camera);
  const cameraRight = new THREE.Vector3().setFromMatrixColumn(
    camera.matrixWorld,
    0,
  );
  const edgeScreen = releaseWorld
    .clone()
    .addScaledVector(cameraRight, radius)
    .project(camera);
  const pixelRadius =
    (Math.abs(edgeScreen.x - releaseScreen.x) * innerWidth) / 2;
  const compact = innerWidth < 640;
  const heldRadius = pixelRadius * (compact ? 0.78 : 0.84);
  const releaseY = ((1 - releaseScreen.y) * innerHeight) / 2;
  const heldY = Math.min(
    releaseY + pixelRadius * (compact ? 1.5 : 1.1),
    innerHeight - heldRadius - 110,
  );
  handRestX = (releaseScreen.x * visibleHeight * camera.aspect) / 2;
  handRestY = (0.5 - heldY / innerHeight) * visibleHeight;
  handLift = (8 * visibleHeight) / innerHeight;
  hand.position.set(handRestX, handRestY, 0);
  handBaseScale = (heldRadius * visibleHeight) / (innerHeight * radius);
  // The accessible status also marks the top of the held marble for score placement.
  $(".hand-label").style.top = `${heldY - heldRadius}px`;
  hand.scale.setScalar(handBaseScale);
}
const animateView = setupViews(
  $<HTMLSelectElement>("#room"),
  camera,
  room,
  renderer,
  frameRoom,
);
window.addEventListener("resize", resize);
resize();
seed();
updateHand();
// Advance simulation time faster without adding energy to collisions.
const gameplaySpeed = 1.38;
const accompaniment = $<HTMLInputElement>("#backing");
let previous = performance.now();
const handLabel = $(".hand-label");

let displayedReady: boolean | undefined;
let checkClock = 0;
let settledChecked = false;
let lastPreview = -10;
const impactRotation = new THREE.Quaternion();
let sceneryTime = 0;
let lastDraw = previous;
let drawInterval = 0;
function frame(now: number) {
  requestAnimationFrame(frame);
  const frameMs = now - previous;
  previous = now;
  if (document.hidden) return;
  const paused = dialogOpen();
  audio.forest(
    !paused && !document.hidden && rooms[setting.value].slug === "forest",
  );
  // The hand and room lighting change slowly on a settled board.
  // Exclude throttled frames from adaptive quality decisions.
  const asleep = balls.every((b) => b.body.sleepState === CANNON.Body.SLEEPING);
  if (!asleep) settledChecked = false;
  const settled = settledChecked && !matchLifecycle.busy;
  const idle =
    !(aiming && aimDirty) &&
    !drag &&
    !ripples.length &&
    !mist.mesh.count &&
    !flight.mesh.count &&
    elapsed - sunriseAt > 1.6 &&
    readySince >= 0 &&
    elapsed - readySince > 1 &&
    settled;
  if ((paused || idle) && now - lastDraw < 65) return;
  const resized = !paused && !idle && quality.sample(frameMs);
  const dt =
    Math.min(
      (idle || paused ? now - lastDraw : frameMs) / 1000,
      idle || paused ? 0.1 : 0.05,
    ) * gameplaySpeed;
  drawInterval = now - lastDraw;
  lastDraw = now;
  if (resized) {
    renderer.setPixelRatio(quality.ratio);
  }
  lighting.uRoomToView.value.multiplyMatrices(
    camera.matrixWorldInverse,
    room.matrixWorld,
  );
  roomVelocityToView.setFromMatrix4(lighting.uRoomToView.value);
  const seconds = now / 1000;
  audio.room = rooms[setting.value].name;
  audio.energy = rhythm.level(seconds);
  audio.backing(!paused && accompaniment.checked, balls);
  const energy = reduced.matches ? 0 : audio.energy;
  const resonance = reduced.matches
    ? 0
    : Math.min(1, immersion.level(seconds) + 0.42 * energy);
  if (!paused) {
    warmth.value = resonance * 0.68;
    elapsed += dt;
    // Let the room breathe after a sweep. A new throw immediately restores
    // normal ambient movement without skipping ahead in the scenery.
    const quiet = feel.enabled && balls.length === 0 && elapsed - sweepAt < 3.6;
    if (!quiet) sceneryTime += dt * (1 + 0.42 * energy);
    if (asleep) world.time += dt;
    else world.step(physicsStep, dt, 7);
    for (const celebration of matchLifecycle.takeReady(elapsed)) {
      clearGroup(
        balls.filter((b) => celebration.ids.includes(b.body.id)),
        celebration.shot,
      );
    }
    for (const r of ripples) {
      r.age += dt;
      r.mesh.scale.setScalar(0.35 + r.age * 2.5);
      r.mesh.material.opacity = Math.max(0, 0.24 * (1 - r.age / 0.8));
      if (r.age > 0.8) {
        room.remove(r.mesh);
        r.mesh.material.dispose();
        ripples = ripples.filter((x) => x !== r);
      }
    }
    for (const b of balls) {
      b.mesh.position.copy(b.body.interpolatedPosition);
      b.mesh.quaternion.copy(b.body.interpolatedQuaternion);
      const charge =
        b.clearingAt < 0
          ? 0
          : Math.sin(Math.min(1, (elapsed - b.clearingAt) / 0.3) * Math.PI);
      b.mesh.material.userData.glow.value = charge;
      const impactAge = elapsed - b.impact;
      const compression =
        impactAge < 0.12 && !reduced.matches
          ? Math.sin((impactAge / 0.12) * Math.PI) * b.squash
          : 0;
      b.mesh.material.userData.compression.value = compression;
      b.mesh.material.userData.impactNormal.value
        .copy(b.impactNormal)
        .applyQuaternion(impactRotation.copy(b.mesh.quaternion).invert());
      b.mesh.scale.setScalar(1 + (reduced.matches ? 0 : charge) * 0.085);
      if (
        b.body.position.x > 12 ||
        b.body.position.z > 14 ||
        b.body.position.y < -2
      ) {
        puff(b);
        removeBall(b);
      }
    }
    checkClock += dt;
    if (!settled && checkClock > 0.07) {
      // Run one final scan after sleep, including the dwell time of any match.
      settledChecked = asleep;
      checkMatches();
      checkClock = 0;
    }
    mist.update(dt, mistRotation);
    const motion = !reduced.matches;
    if (!motion) flight.clear();
    else if (
      activeThrow &&
      !activeThrow.reachedPile &&
      activeThrow.body.velocity.lengthSquared() > 6.25
    )
      flight.update(
        elapsed,
        activeThrow.mesh.position,
        activeThrow.color,
        resonance,
      );
    else flight.update(elapsed, undefined, 0, resonance);
    for (const { mesh, at } of prints) {
      const age = (elapsed - at) / 0.46;
      mesh.visible = motion && age < 1;
      if (mesh.visible) {
        mesh.scale.setScalar(0.19 + 0.56 * age);
        mesh.material.opacity = 0.54 * (1 - age) ** 2;
      }
    }
    daylight.value = motion ? 0.5 - 0.5 * Math.cos(elapsed * 0.0027) : 0;
    sunrise.value = motion
      ? Math.min(1, (elapsed - sunriseAt) / (sweepAt === sunriseAt ? 3.6 : 1.6))
      : 1;
  }
  if (buffered) {
    if (paused || drag || now > buffered.until) buffered = undefined;
    else if (readyToThrow()) launch(buffered.shot);
  }
  const ready = readyToThrow();
  // Leave the next aim visible without drawing over the shot in flight.
  dotMaterial.opacity = ready || drag ? 1 : 0.23;
  targetMarker.material.opacity = ready || drag ? 1 : 0.45;
  if (ready && readySince < 0) readySince = elapsed;
  handAvailability = THREE.MathUtils.lerp(
    handAvailability,
    ready ? 1 : 0.72,
    1 - Math.exp(-dt * 10),
  );
  if (ready !== displayedReady) {
    handLabel.textContent = ready ? "Ready to throw" : "Marble in play";
    displayedReady = ready;
  }
  const handEase = 1 - Math.exp(-dt * 22);
  hand.position.x +=
    (handRestX + (drag ? aim * handLift : 0) - hand.position.x) * handEase;
  hand.position.y +=
    (handRestY -
      (1 - handAvailability) * 0.12 +
      (drag ? power * handLift : 0) -
      hand.position.y) *
    handEase;
  if (!paused && !reduced.matches) hand.rotation.y += dt * (drag ? 0.7 : 0.12);
  const reveal = THREE.MathUtils.clamp(
    (elapsed - lastThrow - 0.06) / (0.22 - 0.08 * energy),
    0,
    1,
  );
  hand.visible = reveal > 0;
  const spring =
    1 -
    Math.pow(1 - reveal, 3) +
    Math.sin(reveal * Math.PI) * (reduced.matches ? 0 : 0.12);
  const grip = drag ? power * 0.055 : 0;
  const readyPulse =
    ready && !reduced.matches
      ? 1 +
        0.035 *
          Math.sin(
            THREE.MathUtils.clamp((elapsed - readySince) / 0.24, 0, 1) *
              Math.PI,
          )
      : 1;
  const scale = handBaseScale * spring * readyPulse * handAvailability;
  hand.scale.set(scale * (1 + grip), scale * (1 - grip), scale);
  if (
    aiming &&
    !paused &&
    (aimDirty ||
      (elapsed - lastPreview > 0.25 &&
        balls.some((b) => b.body.sleepState !== CANNON.Body.SLEEPING)))
  ) {
    refreshAim();
    lastPreview = elapsed;
  }
  handCamera.updateMatrixWorld();
  guideHandScreen.copy(hand.position).project(handCamera);
  guideHandCircle.value.set(
    (guideHandScreen.x + 1) * camera.aspect * 0.5,
    (guideHandScreen.y + 1) * 0.5,
    hand.visible
      ? (radius * hand.scale.x) /
          (10 * Math.tan(THREE.MathUtils.degToRad(17.5)))
      : 0,
  );
  guideBufferHeight.value = renderer.domElement.height;
  contacts.mesh.visible = !night.value;
  const step = paused ? 0 : dt;
  for (const ball of balls) {
    const v = ball.body.velocity;
    const spin = ball.body.angularVelocity;
    lightSpin.set(spin.x, spin.y, spin.z).applyMatrix3(roomVelocityToView);
    lightVelocity.set(v.x, v.y, v.z).applyMatrix3(roomVelocityToView);
    ball.mesh.material.userData.sparks.update(
      elapsed,
      step,
      lightVelocity,
      reduced.matches,
      lightSpin,
    );
  }
  hand.material.userData.sparks.update(
    elapsed,
    step,
    lightVelocity.set(0, 0, 0),
    reduced.matches,
  );
  updateLights(balls, energy);
  if (!night.value) contacts.update(balls, resonance, keySide.value < 0);

  lampPulse.value =
    energy * (0.55 + 0.45 * Math.cos(Math.max(0, elapsed - lastThrow) * 5));
  animateView(reduced.matches ? 0 : sceneryTime * 0.47);
  renderer.info.reset();
  renderer.autoClear = true;
  renderer.render(scene, camera);
  renderer.autoClear = false;
  renderer.clearDepth();
  lighting.uSourceCount.value = 0;
  renderer.render(handScene, handCamera);
}
document.addEventListener("visibilitychange", () => {
  lastDraw = previous = performance.now();
  quality.reset();
  if (document.hidden) audio.silence();
  cancelDrag();
});
const stats = new URLSearchParams(location.search).has("stats")
  ? document.createElement("output")
  : null;
if (stats) {
  stats.className = "performance";
  stats.setAttribute("aria-label", "Rendering performance");
  document.body.appendChild(stats);
  setInterval(() => {
    stats.textContent = `${drawInterval ? Math.round(1000 / drawInterval) : 0} fps · ${renderer.domElement.width} × ${renderer.domElement.height}`;
  }, 1000);
}
requestAnimationFrame(frame);
// Read-only diagnostics make physics and long-session checks reproducible in development.
if (import.meta.env.DEV)
  Object.defineProperty(window, "__terebore", {
    get: () => ({
      score,
      lively: feel.enabled,
      balls: balls.map((b) => ({
        color: b.color,
        perfect: b.perfect,
        lights: b.lights,
        position: {
          x: b.body.position.x,
          y: b.body.position.y,
          z: b.body.position.z,
        },
        sleep: b.body.sleepState,
        banked: b.banked,
        banks: b.journey.banks,
        returned: b.journey.returned,
        mass: b.body.mass,
        clearing: b.clearingAt >= 0,
      })),
      current: current.color,
      next: next.color,
      following,
      currentPerfect: current.perfect,
      nextPerfect: next.perfect,
      currentLights: current.lights,
      nextLights: next.lights,
      draw: {
        lightChance: colorDraw.lightChance,
        perfectChances: colorDraw.perfectChances,
      },
      elapsed,
      cadence: {
        ready: readyToThrow(),
        age: elapsed - lastThrow,
        interval: rhythm.interval,
        shots: shotSerial,
        energy: audio.energy,
      },
      celebrations: matchLifecycle.size,
      palette: palette.map((p) => ({ name: p.name, color: p.color })),
      release: { position: throwOrigin.toArray() },
      targeting: {
        pointer: [pointerPosition.x, pointerPosition.y],
        surface: target.surface,
        point: target.point.toArray(),
        visible: aiming,
        dots: dots.count,
      },
      rendering: {
        resonance: immersion.level(performance.now() / 1000),
        warmth: warmth.value,
        guideOpacity: dotMaterial.opacity,
        trail: flight.mesh.count,
        prints: prints.filter((m) => m.mesh.visible).length,
        sunrise: sunrise.value,
        fps: drawInterval ? Math.round(1000 / drawInterval) : 0,
        pixelRatio: quality.ratio,
        width: renderer.domElement.width,
        height: renderer.domElement.height,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        textures: renderer.info.memory.textures,
        geometries: renderer.info.memory.geometries,
        programs: renderer.info.programs?.length ?? 0,
        bodies: world.bodies.length,
        shadowCapacity: contacts.mesh.instanceMatrix.count,
      },
    }),
  });
