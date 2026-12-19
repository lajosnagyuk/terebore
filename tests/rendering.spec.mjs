import { test, expect, openGame, matchingPile } from "./fixtures.mjs";

test("shadow growth releases GPU buffers and repeated reuse stays bounded", async ({
  page,
}) => {
  await openGame(page);
  const result = await page.evaluate(async () => {
    const THREE = await import("/node_modules/three/build/three.module.js");
    const { ContactShadows } = await import("/src/contact-shadows.ts");
    const renderer = new THREE.WebGLRenderer();
    renderer.setSize(64, 64);
    const gl = renderer.getContext();
    const buffers = new Set();
    const create = gl.createBuffer.bind(gl),
      remove = gl.deleteBuffer.bind(gl);
    gl.createBuffer = () => {
      const buffer = create();
      buffers.add(buffer);
      return buffer;
    };
    gl.deleteBuffer = (buffer) => {
      buffers.delete(buffer);
      remove(buffer);
    };
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    camera.position.set(5, 5, 5);
    camera.lookAt(0, 0, 0);
    const shadows = new ContactShadows(scene, 0.36);
    const live = [];
    for (const count of [8, 65, 131, 8, 65, 131, 8]) {
      const balls = Array.from({ length: count }, (_, id) => ({
        body: { id },
        color: id % 5,
        mesh: { position: new THREE.Vector3(-2, 0.36, -2) },
      }));
      shadows.update(balls);
      renderer.render(scene, camera);
      live.push(buffers.size);
      for (const ball of balls) shadows.forget(ball.body.id);
    }
    shadows.dispose();
    renderer.render(scene, camera);
    const remaining = {
      buffers: buffers.size,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
    };
    renderer.dispose();
    return { live, remaining };
  });
  expect(new Set(result.live).size).toBe(1);
  expect(result.live[0]).toBeGreaterThan(0);
  expect(result.remaining).toEqual({ buffers: 0, geometries: 0, textures: 0 });
});

test("score numbers merge nearby clears and cancel their timers on reset", async ({
  page,
}) => {
  await openGame(page);
  await page.clock.install();
  await page.evaluate(async () => {
    const { ScoreToken } = await import("/src/score-token.ts");
    window.testToken = new ScoreToken(
      document.querySelector(".score-effects"),
      document.querySelector("header"),
    );
    window.testToken.show(30, 3, false, { x: 0, y: 0 }, 1);
  });
  await page.clock.fastForward(150);
  await page.evaluate(() =>
    window.testToken.show(55, 3, true, { x: 0, y: 0 }, 2),
  );
  await expect(page.locator(".score-points")).toHaveText("+85");
  await expect(page.locator(".score-detail")).toHaveText(
    "6 cleared · Multi\nWall +15 · Chain +10",
  );
  await expect(page.locator(".score-pop")).toHaveCount(1);
  await page.clock.fastForward(4250);
  await expect(page.locator(".score-pop")).toHaveCount(0);
  await page.evaluate(() => {
    window.testToken.show(40, 3, false, { x: 0, y: 0 }, 2);
    window.testToken.dismiss();
  });
  await page.clock.fastForward(5000);
  await expect(page.locator(".score-pop")).toHaveCount(0);
});

test("audio voices disconnect after playing and muted audio allocates none", async ({
  page,
}) => {
  await openGame(page);
  const result = await page.evaluate(async () => {
    const { GameAudio } = await import("/src/audio.ts");
    const create = AudioContext.prototype.createOscillator;
    const nodes = new Set();
    let created = 0;
    AudioContext.prototype.createOscillator = function () {
      const node = create.call(this),
        disconnect = node.disconnect.bind(node);
      nodes.add(node);
      created++;
      node.disconnect = () => {
        nodes.delete(node);
        disconnect();
      };
      return node;
    };
    try {
      const audio = new GameAudio();
      audio.tone(440);
      audio.impact(2, 0, "glass", 0.01);
      const mutedVoices = created;
      audio.muted = false;
      audio.tone(440, 0.01, 0.03);
      audio.impact(2, 0, "glass", 0.01);
      await new Promise((resolve) => setTimeout(resolve, 500));
      return { mutedVoices, created, remaining: nodes.size };
    } finally {
      AudioContext.prototype.createOscillator = create;
    }
  });
  expect(result).toEqual({ mutedVoices: 0, created: 4, remaining: 0 });
});

test("consecutive corner bonuses remain accurate in a combined score number", async ({
  page,
}) => {
  await openGame(page);
  await page.evaluate(async () => {
    const { ScoreToken } = await import("/src/score-token.ts");
    const token = new ScoreToken(
      document.querySelector(".score-effects"),
      document.querySelector("header"),
    );
    token.show(55, 3, false, { x: 0, y: 0 }, 1, true);
    token.show(55, 3, false, { x: 0, y: 0 }, 1, true);
  });
  await expect(page.locator(".score-points")).toHaveText("+110");
  await expect(page.locator(".score-detail")).toHaveText(
    "6 cleared · Multi\nCorner +50",
  );
});

test("room corners darken and contact shadows fade as balls lift, with visible colour spill", async ({
  page,
}) => {
  await openGame(page);
  const pixels = await page.evaluate(async () => {
    const THREE = await import("/node_modules/three/build/three.module.js");
    const { ContactShadows } = await import("/src/contact-shadows.ts");
    const { roomMaterial } = await import("/src/room-art.ts");
    const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true });
    renderer.setSize(256, 256);
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-4, 4, 4, -4, 0.1, 20);
    camera.position.set(0, 8, 0);
    camera.up.set(0, 0, -1);
    camera.lookAt(0, 0, 0);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 8),
      roomMaterial("#cccccc"),
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);
    const gl = renderer.getContext();
    const sample = (x, z) => {
      const point = new THREE.Vector3(x, 0, z).project(camera);
      const pixel = new Uint8Array(4);
      gl.readPixels(
        Math.floor((point.x + 1) * 128),
        Math.floor((point.y + 1) * 128),
        1,
        1,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        pixel,
      );
      return [...pixel].slice(0, 3);
    };
    renderer.render(scene, camera);
    const corner = sample(-2.85, -2.85),
      open = sample(1, 1);
    floor.material.dispose();
    floor.material = new THREE.MeshBasicMaterial({ color: "#cccccc" });
    const shadows = new ContactShadows(scene, 0.36);
    const ball = {
      body: { id: 1 },
      color: 0,
      mesh: { position: new THREE.Vector3(0, 0.36, 0) },
    };
    shadows.update([ball]);
    renderer.render(scene, camera);
    const grounded = sample(0, 0),
      red = sample(-0.48, 0.08);
    ball.mesh.position.y = 2;
    shadows.update([ball]);
    renderer.render(scene, camera);
    const airborne = sample(0, 0);
    shadows.forget(1);
    ball.color = 1;
    ball.mesh.position.y = 0.36;
    shadows.update([ball]);
    renderer.render(scene, camera);
    const blue = sample(-0.48, 0.08);
    shadows.dispose();
    floor.geometry.dispose();
    floor.material.dispose();
    renderer.dispose();
    return { corner, open, grounded, airborne, red, blue };
  });
  const brightness = (rgb) => rgb.reduce((a, b) => a + b, 0);
  expect(brightness(pixels.corner)).toBeLessThan(
    brightness(pixels.open) * 0.96,
  );
  expect(brightness(pixels.grounded)).toBeLessThan(
    brightness(pixels.airborne) * 0.85,
  );
  expect(pixels.red[0]).toBeGreaterThan(pixels.blue[0]);
  expect(pixels.blue[2]).toBeGreaterThan(pixels.red[2]);
});

test("independent score bursts stay bounded, rise slowly before fading, and clear on resize", async ({
  page,
}) => {
  await openGame(page);
  const result = await page.evaluate(async () => {
    const { ScoreToken } = await import("/src/score-token.ts");
    const token = new ScoreToken(
      document.querySelector(".score-effects"),
      document.querySelector("header"),
    );
    for (let shot = 1; shot <= 4; shot++)
      token.show(30, 3, false, { x: 0, y: 0 }, 1, false, {
        colors: [shot % 5],
        shot,
      });
    const elements = [...document.querySelectorAll(".score-pop")];
    const keyframes = elements[2].getAnimations()[0].effect.getKeyframes();
    const styles = getComputedStyle(elements[2].querySelector(".score-points"));
    const output = {
      count: elements.length,
      keyframes,
      stroke: styles.webkitTextStrokeWidth,
      background: getComputedStyle(elements[2]).backgroundColor,
    };
    token.dismiss();
    return output;
  });
  expect(result.count).toBe(3);
  expect(result.stroke).toBe("0px");
  expect(result.background).toBe("rgba(0, 0, 0, 0)");
  expect(result.keyframes.map((frame) => frame.offset)).toEqual([
    0, 0.16, 0.79, 1,
  ]);
  expect(result.keyframes.map((frame) => frame.opacity)).toEqual([
    "0",
    "1",
    "1",
    "0",
  ]);
  await expect(page.locator(".score-pop")).toHaveCount(0);
  // The actual game controller dismisses its score effects when the viewport changes.
  await matchingPile(page);
  await page.reload();
  await expect(page.locator(".score-pop")).toHaveCount(1);
  await page.setViewportSize({ width: 700, height: 600 });
  await expect(page.locator(".score-pop")).toHaveCount(0);
});

test("flight leaves a bounded stroke and a short-lived print", async ({
  page,
}) => {
  await openGame(page);
  await page.mouse.click(450, 440);
  await page.waitForFunction(() => window.__terebore.rendering.trail > 0);
  await page.waitForFunction(() => window.__terebore.rendering.prints > 0);
  await page.waitForFunction(
    () =>
      window.__terebore.rendering.trail === 0 &&
      window.__terebore.rendering.prints === 0,
  );
});
test("reduced motion keeps the shot without decorative flight effects", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openGame(page);
  await page.mouse.click(450, 440);
  await expect(page.locator(".hand-label")).toHaveText("Marble in play");
  expect(await page.evaluate(() => window.__terebore.rendering)).toMatchObject({
    trail: 0,
    prints: 0,
  });
});
test("clearing the corner lights the mural once", async ({ page }) => {
  await matchingPile(page, "none");
  await openGame(page);
  await page.waitForFunction(() => window.__terebore.rendering.sunrise < 1);
  await page.waitForFunction(() => window.__terebore.rendering.sunrise === 1);
  await expect(page.locator("#score")).toHaveText("55");
});

test("guide yields to a bank shot and returns when ready", async ({ page }) => {
  await openGame(page);
  await page.mouse.click(380, 180);
  await page.waitForFunction(
    () => window.__terebore.rendering.guideOpacity < 0.5,
  );
  await page.waitForFunction(
    () =>
      window.__terebore.cadence.ready &&
      window.__terebore.rendering.guideOpacity === 1,
  );
});
test("hiding the room stops the ringing voices", async ({ page }) => {
  await openGame(page);
  await page.evaluate(() => {
    const stop = OscillatorNode.prototype.stop;
    window.hushed = 0;
    OscillatorNode.prototype.stop = function (when) {
      if (when === undefined) window.hushed++;
      return stop.call(this, when);
    };
  });
  await page.locator("#sound").click();
  const stopped = await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: true });
    document.dispatchEvent(new Event("visibilitychange"));
    return window.hushed;
  });
  expect(stopped).toBeGreaterThan(0);
});

test("aiming alone warms the room and reset clears it", async ({ page }) => {
  await openGame(page);
  await page.mouse.move(380, 180);
  await page.waitForFunction(() => window.__terebore.rendering.warmth > 0.005);
  expect(await page.evaluate(() => window.__terebore.balls.length)).toBe(8);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForFunction(() => window.__terebore.rendering.warmth === 0);
  expect(
    await page.evaluate(() => window.__terebore.rendering.resonance),
  ).toBeGreaterThan(0);
  await page.locator("#reset").click();
  await page.locator("#confirm-reset").click();
  expect(await page.evaluate(() => window.__terebore.rendering.resonance)).toBe(
    0,
  );
});
test("bounce harmonics follow the marble colour and respect mute", async ({
  page,
}) => {
  await openGame(page);
  const counts = await page.evaluate(async () => {
    const { GameAudio } = await import("/src/audio.ts");
    const game = new GameAudio();
    const pitches = [];
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      pitches.push(this.frequency.value);
      return start.apply(this, args);
    };
    try {
      game.impact(3, 0, "floor", 0.02, 0, 1, true);
      const muted = pitches.length;
      game.muted = false;
      game.impact(3, 0, "floor", 0.02);
      const plain = pitches.length;
      game.impact(3, 0, "floor", 0.02, 0, 1, true);
      game.impact(3, 1, "floor", 0.02, 0, 1, true);
      game.silence();
      return { muted, plain, pitches };
    } finally {
      OscillatorNode.prototype.start = start;
    }
  });
  expect(counts.muted).toBe(0);
  expect(counts.plain).toBe(3);
  expect(counts.pitches).toHaveLength(13);
  expect(counts.pitches[4]).toBeCloseTo(261.63 / 2);
  expect(counts.pitches[9]).toBeCloseTo(293.66 / 2);
});

test("one floor throw can produce its own answering note", async ({ page }) => {
  await openGame(page);
  await page.locator("#sound").click();
  await page.evaluate(async () => {
    const { GameAudio } = await import("/src/audio.ts");
    const impact = GameAudio.prototype.impact;
    window.answers = 0;
    GameAudio.prototype.impact = function (...args) {
      if (args[6]) window.answers++;
      return impact.apply(this, args);
    };
  });
  await page.mouse.click(450, 610);
  // Software rendering can take several seconds to simulate a single bounce.
  await page.waitForFunction(
    () =>
      window.__terebore.cadence.shots === 1 &&
      window.__terebore.cadence.age >= 1.8,
    undefined,
    { timeout: 30000 },
  );
  expect(await page.evaluate(() => window.answers)).toBe(1);
});

test("the little contact and travel phrases respect mute and schedule their answers", async ({
  page,
}) => {
  await openGame(page);
  const counts = await page.evaluate(async () => {
    const { GameAudio } = await import("/src/audio.ts");
    const audio = new GameAudio();
    const start = OscillatorNode.prototype.start;
    const starts = [];
    OscillatorNode.prototype.start = function (time) {
      starts.push(time);
      return start.call(this, time);
    };
    try {
      audio.flourish(0, 3, true, true);
      const mute = starts.length;
      audio.muted = false;
      audio.kiss(0, 0);
      audio.rattle(1, 0.25);
      audio.bodyNote(0, 0.01, 0.2, true);
      const contact = starts.length;
      audio.flourish(0, 2, false, false);
      const double = starts.length - contact;
      audio.flourish(0, 3, true, true);
      return {
        mute,
        contact,
        double,
        all: starts.length,
        span: Math.max(...starts) - Math.min(...starts),
      };
    } finally {
      audio.silence();
      OscillatorNode.prototype.start = start;
    }
  });
  expect(counts).toMatchObject({ mute: 0, contact: 5, double: 2, all: 15 });
  expect(counts.span).toBeGreaterThan(0.4);
});

test("a Midnight bank carries shell spin and a brief collision pulse into the captive lights", async ({
  page,
}) => {
  await openGame(page);
  await page.selectOption("#room", "midnight");
  await page.evaluate(async () => {
    const { CaptiveLights } = await import("/src/captive-lights.ts");
    const update = CaptiveLights.prototype.update;
    window.spinSeen = false;
    window.pulseSeen = false;
    CaptiveLights.prototype.update = function (...args) {
      update.apply(this, args);
      if (args[4]?.length() > 1) window.spinSeen = true;
      if (this.points[0].w > 1.05) window.pulseSeen = true;
    };
  });
  await page.mouse.click(380, 180);
  await page.waitForFunction(() => window.spinSeen && window.pulseSeen);
  await expect
    .poll(() =>
      page.evaluate(() => window.__terebore.balls.some((b) => b.banked)),
    )
    .toBe(true);
});
