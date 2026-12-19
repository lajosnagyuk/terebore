import {
  test,
  expect,
  openGame,
  state,
  reset,
  matchingPile,
} from "./fixtures.mjs";

for (const corrupt of ["Infinity", "-50", "abc", "1.5"]) {
  test(`corrupt stored best ${corrupt} cannot poison scoring`, async ({
    page,
  }) => {
    await page.addInitScript(
      (value) => localStorage.setItem("terebore-best", value),
      corrupt,
    );
    await openGame(page);
    await expect(page.locator("#best")).toHaveText("0");
  });
}
test("storage denied at property access still permits throwing and reset", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("denied", "SecurityError");
      },
    }),
  );
  await openGame(page);
  await page.mouse.click(450, 440);
  expect((await state(page)).current).toBe(1);
  await reset(page);
  expect((await state(page)).balls).toHaveLength(8);
  await expect(page.locator("#best")).toHaveText("0");
});
test("a banked throw respects cadence, then accepts the next throw", async ({
  page,
}) => {
  await openGame(page);
  await page.mouse.move(380, 180);
  expect((await state(page)).balls).toHaveLength(8);
  await page.mouse.click(380, 180);
  await page.mouse.click(380, 180);
  expect((await state(page)).balls).toHaveLength(9);
  await page.waitForFunction(
    () =>
      window.__terebore.balls.some((b) => b.banked) &&
      window.__terebore.cadence.ready,
  );
  await page.mouse.click(450, 440);
  expect((await state(page)).balls).toHaveLength(10);
});
for (const interrupt of ["blur", "resize", "visibility"]) {
  test(`${interrupt} cancels a drag without a delayed throw`, async ({
    page,
  }) => {
    await openGame(page);
    await page.mouse.move(450, 440);
    await page.mouse.down();
    if (interrupt === "resize")
      await page.setViewportSize({ width: 800, height: 650 });
    else if (interrupt === "blur")
      await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    else
      await page.evaluate(() =>
        document.dispatchEvent(new Event("visibilitychange")),
      );
    await page.mouse.up();
    expect((await state(page)).current).toBe(0);
    expect((await state(page)).balls).toHaveLength(8);
    expect((await state(page)).targeting.visible).toBe(false);
  });
}
test("secondary pointer cancellation does not cancel the primary drag", async ({
  page,
}) => {
  await openGame(page);
  await page.mouse.move(450, 440);
  await page.mouse.down();
  await page.evaluate(() => {
    const el = document.querySelector("#world");
    for (const type of ["pointercancel", "lostpointercapture"])
      el.dispatchEvent(
        new PointerEvent(type, {
          pointerId: 99,
          isPrimary: false,
          pointerType: "touch",
        }),
      );
  });
  expect((await state(page)).targeting.visible).toBe(true);
  await page.mouse.up();
  expect((await state(page)).current).toBe(1);
});
test("keyboard auto-repeat cannot auto-fire; a fresh press works", async ({
  page,
}) => {
  await openGame(page);
  await page.locator("#world").focus();
  await page.evaluate(() =>
    window.dispatchEvent(
      new KeyboardEvent("keydown", { code: "Space", repeat: true }),
    ),
  );
  expect((await state(page)).balls).toHaveLength(8);
  await page.keyboard.press("ArrowLeft");
  expect((await state(page)).targeting.visible).toBe(true);
  await page.keyboard.press("Space");
  expect((await state(page)).balls).toHaveLength(9);
});
test("dialogs pause simulation and block throws", async ({ page }) => {
  await openGame(page);
  await page.getByRole("button", { name: "How to play" }).click();
  const before = await state(page);
  await page.waitForTimeout(350);
  await page.evaluate(() =>
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space" })),
  );
  const after = await state(page);
  expect(after.elapsed).toBe(before.elapsed);
  expect(after.balls).toEqual(before.balls);
  await page.keyboard.press("Escape");
  await page.mouse.click(450, 440);
  expect((await state(page)).current).toBe(1);
});
test("reset cancels transient UI and preserves a valid personal best", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem("terebore-best", "650"));
  await openGame(page);
  await page.mouse.click(450, 440);
  await reset(page);
  await expect(page.locator("#score")).toHaveText("0");
  await expect(page.locator("#best")).toHaveText("650");
  await expect(page.locator("body")).not.toHaveClass(/playing/);
  await page.waitForTimeout(2000);
  await expect(page.locator("#hint")).toHaveText(
    "Point to aim · click to throw",
  );
  expect((await state(page)).balls).toHaveLength(8);
});
test("touch target stays above the finger, survives release, and cancels off-screen", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openGame(page);
  const cdp = await context.newCDPSession(page);
  const touch = (type, points) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
  await touch("touchStart", [{ x: 195, y: 650 }]);
  await touch("touchMove", [{ x: 200, y: 430 }]);
  const aim = (await state(page)).targeting;
  expect(aim.pointer).toEqual([200, 346]);
  await expect(page.locator(".touch-aim")).toHaveClass(/visible/);
  await touch("touchEnd", []);
  expect((await state(page)).targeting.point).toEqual(aim.point);
  expect((await state(page)).current).toBe(1);
  await reset(page);
  await page.evaluate(() =>
    document
      .querySelector("#world")
      .addEventListener(
        "pointerdown",
        (e) => (window.__touchId = e.pointerId),
        { once: true },
      ),
  );
  await touch("touchStart", [{ x: 195, y: 650 }]);
  await page.evaluate(() =>
    document.querySelector("#world").dispatchEvent(
      new PointerEvent("pointerup", {
        pointerId: window.__touchId,
        pointerType: "touch",
        isPrimary: true,
        clientX: 195,
        clientY: -10,
      }),
    ),
  );
  await touch("touchEnd", []);
  expect((await state(page)).current).toBe(0);
  await expect(page.locator(".touch-aim")).not.toHaveClass(/visible/);
});
test("a committed match celebrates, clears once, and wakes its remaining support", async ({
  page,
}) => {
  await matchingPile(page);
  await openGame(page);
  await page.waitForFunction(() => window.__terebore.celebrations === 1);
  await expect(page.locator("#score")).toHaveText("0");
  await expect(page.locator("#score")).toHaveText("30");
  await page.waitForFunction(
    () =>
      window.__terebore.balls.length === 1 &&
      window.__terebore.balls[0].position.y < 0.5,
  );
  await page.waitForTimeout(350);
  await expect(page.locator("#score")).toHaveText("30");
  await expect(page.locator("#best")).toHaveText("30");
  expect(await page.evaluate(() => localStorage.getItem("terebore-best"))).toBe(
    "30",
  );
});
test("reduced motion leaves a readable stationary score token", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await matchingPile(page);
  await openGame(page);
  await expect(page.locator("#score")).toHaveText("30");
  await expect(page.locator(".score-pop")).toHaveCSS("opacity", "1");
  await expect(page.locator(".released-light")).toHaveCount(0);
  const box = await page.locator(".score-pop").boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(12);
  expect(box.x + box.width).toBeLessThanOrEqual(900);
  await page.waitForTimeout(250);
  const later = await page.locator(".score-pop").boundingBox();
  expect(Math.abs(later.y - box.y)).toBeLessThan(1);
  await expect(page.locator(".score-pop")).toHaveCSS("pointer-events", "none");
});

test("an audio resume rejection cannot interrupt play", async ({ page }) => {
  await page.addInitScript(() => {
    AudioContext.prototype.resume = () =>
      Promise.reject(new DOMException("Audio denied", "NotAllowedError"));
  });
  await openGame(page);
  await page.getByRole("button", { name: "Turn sound on" }).click();
  await expect(
    page.getByRole("button", { name: "Turn sound off" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.mouse.click(450, 440);
  expect((await state(page)).balls).toHaveLength(9);
  await page.getByRole("button", { name: "Turn sound off" }).click();
});

test("room outlines fade through successive shells instead of drawing over the pile", async ({
  page,
}) => {
  await openGame(page);
  const contrast = await page.evaluate(async () => {
    const THREE = await import("/node_modules/three/build/three.module.js");
    const { roomOutline } = await import("/src/room-art.ts");
    const { createMarbleMaterial } = await import("/src/marble-art.ts");
    const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true });
    renderer.setSize(160, 160);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#f1e3cb");
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
    camera.position.z = 5;
    // Long room edges can have a sort centre closer than the balls even
    // though the visible segment is behind them. The second edge is offscreen.
    const line = roomOutline(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, -1, -5.2),
        new THREE.Vector3(0, 30, -5.2),
        new THREE.Vector3(30, 30, 20),
        new THREE.Vector3(31, 30, 20),
      ]),
      "#777464",
      0.6,
    );
    scene.add(line);
    const geometry = new THREE.SphereGeometry(1, 32, 20);
    const balls = Array.from({ length: 3 }, (_, i) => {
      const ball = new THREE.Mesh(
        geometry,
        createMarbleMaterial("#da527c", 0.5),
      );
      ball.position.z = -i * 2;
      scene.add(ball);
      return ball;
    });
    const gl = renderer.getContext();
    const read = () => {
      renderer.render(scene, camera);
      const pixels = new Uint8Array(4 * 4 * 4);
      // Sample the translucent shell above the opaque captive light.
      gl.readPixels(78, 102, 4, 4, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      return pixels;
    };
    const result = [0, 1, 3].map((count) => {
      balls.forEach((ball, i) => (ball.visible = i < count));
      line.visible = true;
      const withLine = read();
      line.visible = false;
      const withoutLine = read();
      return withLine.reduce(
        (sum, value, i) =>
          sum + (i % 4 === 3 ? 0 : Math.abs(value - withoutLine[i])),
        0,
      );
    });
    geometry.dispose();
    balls.forEach((ball) => ball.material.dispose());
    line.geometry.dispose();
    line.material.dispose();
    renderer.dispose();
    return result;
  });
  expect(contrast[0]).toBeGreaterThan(50);
  expect(contrast[1]).toBeLessThan(contrast[0] * 0.5);
  expect(contrast[2]).toBeLessThan(contrast[1] * 0.4);
});

for (const height of [640, 844]) {
  test(`portrait score token clears the hand and instructions at ${height}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height });
    await matchingPile(page);
    await openGame(page);
    await expect(page.locator("#score")).toHaveText("30");
    await page.waitForTimeout(600);
    const token = await page.locator(".score-pop").boundingBox();
    for (const selector of [".hand-label", ".instructions", "header"]) {
      const other = await page.locator(selector).boundingBox();
      expect(
        token.y + token.height <= other.y ||
          other.y + other.height <= token.y ||
          token.x + token.width <= other.x ||
          other.x + other.width <= token.x,
      ).toBe(true);
    }
    expect(token.x).toBeGreaterThanOrEqual(0);
    expect(token.x + token.width).toBeLessThanOrEqual(390);
  });
}

test("gameplay claims touch scrolling while controls retain native touches", async ({
  page,
}) => {
  await openGame(page);
  const prevented = await page.evaluate(() => {
    const send = (selector, type) => {
      const event = new Event(type, { bubbles: true, cancelable: true });
      document.querySelector(selector).dispatchEvent(event);
      return event.defaultPrevented;
    };
    return [
      send("#world", "touchstart"),
      send("#world", "touchmove"),
      send("#help", "touchstart"),
    ];
  });
  expect(prevented).toEqual([true, true, false]);
  await expect(page.locator("html")).toHaveCSS("overscroll-behavior", "none");
});

for (const support of ["none", "outside"]) {
  test(`clearing the corner awards 25 once with ${support} remaining support`, async ({
    page,
  }) => {
    await matchingPile(page, support);
    await openGame(page);
    await expect(page.locator("#score")).toHaveText("55");
    await expect(page.locator(".score-points")).toHaveText("+55");
    await expect(page.locator(".score-detail")).toHaveText(
      "3 cleared\nCorner +25",
    );
    await expect(page.locator("#best")).toHaveText("55");
    expect((await state(page)).balls).toHaveLength(support === "none" ? 0 : 1);
    await page.waitForTimeout(1000);
    await expect(page.locator("#score")).toHaveText("55");
    await reset(page);
    await expect(page.locator("#score")).toHaveText("0");
    // A new round may earn the bonus again.
    await expect(page.locator("#score")).toHaveText("55");
  });
}

for (const colors of [
  [0, 5, 0],
  [6, 5, 6],
  [5, 6, 6],
  [6, 6, 5],
]) {
  test(`Light clears its touching neighbours ${colors.join("-")}`, async ({
    page,
  }) => {
    await matchingPile(page, "none", colors);
    await openGame(page);
    await expect(page.locator("#score")).toHaveText("63");
    expect((await state(page)).balls).toHaveLength(0);
  });
}
test("three Clay balls remain inert in the physical pile", async ({ page }) => {
  await matchingPile(page, "none", [6, 6, 6]);
  await openGame(page);
  await page.waitForTimeout(1500);
  await expect(page.locator("#score")).toHaveText("0");
  expect((await state(page)).balls).toHaveLength(3);
});

test("a completed match raises Light odds until it enters the pocket", async ({
  page,
}) => {
  await matchingPile(page, "none");
  await openGame(page);
  await expect(page.locator("#score")).toHaveText("55");
  expect((await state(page)).draw.lightChance).toBe(2 / 42);
  // This ticket is primary at base odds, but Light after one match.
  await page.evaluate(() => (Math.random = () => 0.94));
  await page.mouse.click(450, 440);
  expect((await state(page)).following.color).toBe(5);
  expect((await state(page)).draw.lightChance).toBe(1 / 42);
  await expect(page.locator("#following")).toHaveAttribute(
    "aria-label",
    /Then Light/,
  );
  await page.waitForFunction(() => window.__terebore.cadence.ready);
  await page.mouse.click(450, 440);
  await expect(page.locator("#next-name")).toHaveText("Light");
  await reset(page);
  expect((await state(page)).draw.lightChance).toBe(1 / 42);
});

for (const count of [1, 2, 3]) {
  test(`${count} Perfects match their ordinary family and add score before the corner bonus`, async ({
    page,
  }) => {
    await matchingPile(
      page,
      "none",
      [0, 0, 0],
      [count >= 1, count >= 2, count >= 3],
    );
    await openGame(page);
    await expect(page.locator(".chance-lights i")).toHaveCount(5);
    await expect
      .poll(async () => (await state(page)).score)
      .toBe([0, 88, 133, 190][count]);
    await expect(page.locator(".score-detail")).toContainText(
      `${count} Perfect${count === 1 ? "" : "s"} +${[0, 21, 54, 99][count]}`,
    );
    expect(
      await page
        .locator(".score-pop")
        .evaluate((el) => el.style.getPropertyValue("--score-color")),
    ).toBe((await state(page)).palette[0].color);
    expect((await state(page)).balls).toHaveLength(0);
    expect((await state(page)).draw.perfectChances[0]).toBe(2 / 6);
    await expect(page.locator(".chance-lights")).toHaveAttribute(
      "aria-label",
      /Perfect Cherry blossom: growing/,
    );
    expect(
      await page
        .locator(".chance-lights i")
        .first()
        .evaluate((el) => Number(el.style.getPropertyValue("--chance-glow"))),
    ).toBeGreaterThan(0);
    await reset(page);
    expect((await state(page)).draw.perfectChances).toEqual(
      Array(5).fill(1 / 6),
    );
  });
}
test("a Perfect moves from pocket to hand to pile with its identity intact", async ({
  page,
}) => {
  await openGame(page);
  await page.evaluate(() => {
    Math.random = () => 0;
  });
  await page.mouse.click(450, 440);
  await expect(page.locator("#following")).toHaveAttribute(
    "data-finish",
    "perfect",
  );
  await page.waitForFunction(() => window.__terebore.cadence.ready);
  await page.mouse.click(450, 440);
  await expect(page.locator("#next-name")).toHaveText("Perfect Wild plum");
  await expect(page.locator(".pocket-ball")).toHaveAttribute(
    "data-finish",
    "perfect",
  );
  await page.waitForFunction(() => window.__terebore.cadence.ready);
  await page.mouse.click(450, 440);
  expect((await state(page)).currentPerfect).toBe(true);
  await page.waitForFunction(() => window.__terebore.cadence.ready);
  await page.mouse.click(450, 440);
  expect(
    (await state(page)).balls.some((ball) => ball.color === 2 && ball.perfect),
  ).toBe(true);
});

test("Light between different primary colours stays unmatched", async ({
  page,
}) => {
  await matchingPile(page, "none", [0, 5, 1]);
  await openGame(page);
  await page.waitForTimeout(1500);
  await expect(page.locator("#score")).toHaveText("0");
  expect((await state(page)).balls).toHaveLength(3);
});

test("Light clears two qualifying families together and counts itself once", async ({
  page,
}) => {
  await matchingPile(page, "none", [0, 5, 1], undefined, [
    [0, -2.5, 0.38, -1.78],
    [1, -1.06, 0.38, -1.78],
  ]);
  await openGame(page);
  await expect(page.locator("#score")).toHaveText("93");
  await expect(page.locator(".score-detail")).toHaveText(
    "5 cleared · Multi\nLight\nExtra lights +8 · Group +10 · Corner +25",
  );
  expect(
    await page
      .locator(".score-pop")
      .evaluate((el) => el.style.getPropertyValue("--score-color")),
  ).toBe("#39576f");
  expect((await state(page)).balls).toHaveLength(0);
  expect((await state(page)).draw.perfectChances.slice(0, 2)).toEqual([
    2 / 6,
    2 / 6,
  ]);
  expect((await state(page)).draw.lightChance).toBe(2 / 42);
});
test("Light completes a pair without clearing the other colour touching it", async ({
  page,
}) => {
  await matchingPile(page, "none", [0, 0, 5], undefined, [
    [1, -1.06, 0.38, -1.78],
  ]);
  await openGame(page);
  await expect(page.locator("#score")).toHaveText("38");
  expect((await state(page)).balls.map((ball) => ball.color)).toEqual([1]);
  expect((await state(page)).draw.perfectChances.slice(0, 2)).toEqual([
    2 / 6,
    1 / 6,
  ]);
});

test("settled board throttles redraws and wakes for a throw", async ({
  page,
}) => {
  await openGame(page);
  await page.waitForFunction(
    () =>
      window.__terebore.balls.every((b) => b.sleep === 2) &&
      window.__terebore.rendering.fps <= 16,
  );
  await page.keyboard.press("ArrowRight");
  await expect
    .poll(async () => (await state(page)).targeting.dots)
    .toBeGreaterThan(0);
  await page.keyboard.press("Space");
  await expect(page.locator(".hand-label")).toHaveText("Marble in play");
  await expect
    .poll(async () => (await state(page)).balls.some((b) => b.sleep === 0))
    .toBe(true);
});

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [667, 375],
]) {
  test(`next marble and controls stay separate at ${width}×${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await openGame(page);
    const pocket = await page.locator(".pocket").boundingBox();
    const hint = await page.locator(".instructions").boundingBox();
    expect(pocket.x + pocket.width).toBeLessThanOrEqual(hint.x);
    expect(hint.x + hint.width).toBeLessThanOrEqual(width);
  });
}

test("switching views leaves the same playable pile and hand", async ({
  page,
}) => {
  await openGame(page);
  await page.mouse.click(450, 440);
  const shot = await state(page);
  expect(shot.balls).toHaveLength(9);
  for (const room of [
    "solarium",
    "workshop",
    "pavilion",
    "starship",
    "warship",
    "midnight",
    "eve",
    "forest",
    "courtyard",
    "kitchen",
    "nook",
  ]) {
    await page.selectOption("#room", room);
    await expect(page.locator("body")).toHaveAttribute("data-room", room);
    const current = await state(page);
    expect(current.current).toBe(shot.current);
    expect(current.next).toBe(shot.next);
    expect(current.elapsed).toBeGreaterThanOrEqual(shot.elapsed);
  }
  await page.waitForFunction(() => window.__terebore.cadence.ready);
  await page.mouse.click(450, 440);
  await expect(page.locator(".hand-label")).toHaveText("Marble in play");
});

for (const [room, x, side, material] of [
  ["nook", 300, "left wall", "pane"],
  ["nook", 590, "right wall", "right"],
  ["solarium", 300, "left wall", "pane"],
  ["solarium", 590, "right wall", "right"],
  ["workshop", 590, "right wall", "pane"],
  ["pavilion", 300, "left wall", "pane"],
  ["courtyard", 590, "right wall", "pane"],
  ["kitchen", 300, "left wall", "left"],
  ["kitchen", 590, "right wall", "pane"],
  ["starship", 590, "right wall", "pane"],
  ["warship", 300, "left wall", "pane"],
]) {
  test(`${room} bank hits the visible ${side} surface`, async ({ page }) => {
    await openGame(page);
    if (room !== "nook") await page.selectOption("#room", room);
    await expect(page.locator("body")).toHaveAttribute("data-room", room);
    await page.evaluate(async () => {
      const { GameAudio } = await import("/src/audio.ts");
      GameAudio.prototype.impact = (_speed, _color, surface) => {
        window.firstContact ??= surface;
      };
    });
    await page.mouse.move(x, 220);
    expect((await state(page)).targeting.surface).toBe(side);
    await page.mouse.click(x, 220);
    await expect
      .poll(() => page.evaluate(() => window.firstContact))
      .toBe(material);
    await expect
      .poll(async () => (await state(page)).balls.some((b) => b.banked))
      .toBe(true);
  });
}

test("switch feel on the same pile, keeping the hand and score", async ({
  page,
}) => {
  await matchingPile(page, "none", [6, 5, 3]);
  await openGame(page);
  await page.locator("#help").click();
  const before = await state(page);
  expect(before.balls.map((b) => b.mass)).toEqual([1.38, 0.82, 1]);
  await page.locator("#lively").uncheck();
  const classic = await state(page);
  expect(classic.balls.map((b) => b.mass)).toEqual([1, 1, 1]);
  expect(classic.balls.map((b) => b.position)).toEqual(
    before.balls.map((b) => b.position),
  );
  expect(classic.score).toBe(before.score);
  expect(classic.current).toBe(before.current);
  expect(classic.next).toBe(before.next);
  await page.locator("#lively").check();
  expect((await state(page)).balls.map((b) => b.mass)).toEqual([1.38, 0.82, 1]);
});
test("classic link keeps the old feel through reset", async ({ page }) => {
  await page.goto("/?room=kitchen&feel=classic");
  await page.waitForFunction(() => window.__terebore?.elapsed > 0.4);
  expect((await state(page)).lively).toBe(false);
  await page.mouse.click(300, 220);
  await expect
    .poll(async () => (await state(page)).balls.some((b) => b.banked))
    .toBe(true);
  await reset(page);
  expect((await state(page)).lively).toBe(false);
});
test("a clean sweep lights the empty table without blocking a throw", async ({
  page,
}) => {
  await matchingPile(page, "none");
  await openGame(page);
  await page.waitForFunction(() => window.__terebore.balls.length === 0);
  const clear = await state(page);
  expect(clear.score).toBe(55);
  expect(clear.rendering.sunrise).toBeLessThan(1);
  expect(clear.cadence.ready).toBe(true);
  await page.mouse.click(450, 440);
  await expect.poll(async () => (await state(page)).balls.length).toBe(1);
});

test("sound retries interrupted mobile audio on the next throw", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "audioSession", {
      value: { type: "auto" },
    });
    window.resumeAttempts = 0;
    Object.defineProperty(AudioContext.prototype, "state", {
      get: () => "interrupted",
    });
    AudioContext.prototype.resume = async function () {
      window.resumeAttempts++;
    };
  });
  await openGame(page);
  const sound = page.locator("#sound");
  await sound.click();
  expect(await page.evaluate(() => navigator.audioSession.type)).toBe(
    "playback",
  );
  expect(await page.evaluate(() => window.resumeAttempts)).toBe(1);
  await page.mouse.click(450, 440);
  expect(await page.evaluate(() => window.resumeAttempts)).toBe(2);
  await sound.click();
  expect(await page.evaluate(() => navigator.audioSession.type)).toBe("auto");
  expect(await page.evaluate(() => window.resumeAttempts)).toBe(2);
});

test("ambient audio opts into mixing only after a tap", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "audioSession", {
      value: { type: "auto" },
    });
  });
  await page.goto("/?audio=ambient");
  const mode = () => page.evaluate(() => navigator.audioSession.type);
  const sound = page.locator("#sound");
  expect(await mode()).toBe("auto");
  await sound.click();
  expect(await mode()).toBe("ambient");
  await page.mouse.click(450, 440);
  expect(await mode()).toBe("ambient");
  await sound.click();
  expect(await mode()).toBe("auto");
});

test("released lights travel to Score and its breakdown remains available", async ({
  page,
}) => {
  await matchingPile(page, "none", [0, 0, 5]);
  await openGame(page);
  await expect(page.locator("#score")).toHaveText("63");
  await expect(page.locator(".released-light")).toHaveCount(7);
  await page.locator("#score").click();
  await expect(page.locator("#last-clear")).toBeVisible();
  await expect(page.locator("#last-clear")).toContainText("Extra lights +8");
  await expect(page.locator(".released-light")).toHaveCount(0);
  await expect(page.locator(".score-pop")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.locator("#last-clear")).toBeHidden();
});

test("the forest fire follows sound, room and pause controls", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.fires = 0;
    const start = AudioBufferSourceNode.prototype.start;
    const stop = AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) window.fires++;
      return start.apply(this, args);
    };
    AudioBufferSourceNode.prototype.stop = function (...args) {
      if (this.loop) window.fires--;
      return stop.apply(this, args);
    };
  });
  await page.goto("/?room=forest");
  await expect(page.locator("body")).toHaveAttribute("data-room", "forest");
  const fires = () => page.evaluate(() => window.fires);
  expect(await fires()).toBe(0);
  await page.locator("#sound").click();
  await expect.poll(fires).toBe(1);
  await page.locator("#help").click();
  await expect.poll(fires).toBe(0);
  await page.locator("#close-help").click();
  await expect.poll(fires).toBe(1);
  await page.selectOption("#room", "eve");
  await expect.poll(fires).toBe(0);
  await page.selectOption("#room", "forest");
  await expect.poll(fires).toBe(1);
  await page.locator("#sound").click();
  await expect.poll(fires).toBe(0);
});

test("Christmas Eve adds an answering bell on strong impacts", async ({
  page,
}) => {
  await page.goto("/?room=eve");
  await expect(page.locator("body")).toHaveAttribute("data-room", "eve");
  await page.evaluate(async () => {
    const { GameAudio } = await import("/src/audio.ts");
    const impact = GameAudio.prototype.impact;
    GameAudio.prototype.impact = function (...args) {
      if (args[0] > 2) window.bells = args[7];
      return impact.apply(this, args);
    };
  });
  await page.locator("#sound").click();
  await page.mouse.click(380, 180);
  await expect.poll(() => page.evaluate(() => window.bells)).toBe(true);
});

test("a mixed-charge clear frees exactly the lights each marble kept", async ({
  page,
}) => {
  await page.route("**/src/main.ts*", async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(
      /function seed\(\) \{[\s\S]*?\n\}\nfunction chooseColor/,
      `function seed(){
      const first=colorDraw.capture(0);
      colorDraw.recordMatch([0]);
      const second=colorDraw.capture(0);
      const perfect=colorDraw.piece([0],()=>0);
      [first,second,perfect].forEach((piece,i)=>addBall(piece,new THREE.Vector3(-2.5+.72*i,.38,-2.5)));
    }
function chooseColor`,
    );
    await route.fulfill({
      response,
      body: "/* test-only starting pile */\n" + body,
    });
  });
  await openGame(page);
  await expect(page.locator("#score")).toHaveText("91");
  await expect(page.locator(".released-light")).toHaveCount(10);
  await expect(page.locator("#last-clear")).toContainText("Extra lights +14");
  const after = await state(page);
  expect(after.currentLights).toBe(1);
  expect(after.nextLights).toBe(1);
  expect(after.draw.perfectChances[0]).toBe(2 / 6);
});

test("score breakdown toggles and dismisses without spending a marble", async ({
  page,
}) => {
  await openGame(page);
  const score = page.locator("#score"),
    panel = page.locator("#last-clear");
  await score.click();
  await expect(panel).toBeVisible();
  await page.locator("#score-toggle .eyebrow").click();
  await expect(panel).toBeHidden();
  await score.click();
  await score.click();
  await expect(panel).toBeHidden();
  await score.click();
  await panel.click();
  await expect(panel).toBeVisible();
  await page.mouse.click(450, 440);
  await expect(panel).toBeHidden();
  expect((await state(page)).balls).toHaveLength(8);
  await page.mouse.click(450, 440);
  expect((await state(page)).balls).toHaveLength(9);
});

test("touch dismisses the score breakdown without throwing", async ({
  browser,
}) => {
  const page = await browser.newPage({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  try {
    await openGame(page);
    await page.locator("#score-toggle").tap();
    await expect(page.locator("#last-clear")).toBeVisible();
    await page.touchscreen.tap(180, 480);
    await expect(page.locator("#last-clear")).toBeHidden();
    expect((await state(page)).balls).toHaveLength(8);
    await page.touchscreen.tap(180, 480);
    expect((await state(page)).balls).toHaveLength(9);
  } finally {
    await page.close();
  }
});

test("pile music follows sound and its independent switch", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const start = OscillatorNode.prototype.start,
      stop = OscillatorNode.prototype.stop;
    const sustained = new Set();
    window.pileVoices = () => sustained.size;
    OscillatorNode.prototype.start = function (...args) {
      if (!args.length) sustained.add(this);
      return start.apply(this, args);
    };
    OscillatorNode.prototype.stop = function (...args) {
      sustained.delete(this);
      return stop.apply(this, args);
    };
  });
  await openGame(page);
  const voices = () => page.evaluate(() => window.pileVoices());
  expect(await voices()).toBe(0);
  await page.locator("#sound").click();
  await expect.poll(voices).toBe(7);
  await page.locator("#help").click();
  await expect.poll(voices).toBe(0);
  await page.locator("#backing").uncheck();
  await page.locator("#close-help").click();
  await page.waitForTimeout(250);
  expect(await voices()).toBe(0);
  await page.locator("#help").click();
  await page.locator("#backing").check();
  await page.locator("#close-help").click();
  await expect.poll(voices).toBe(7);
  await page.locator("#sound").click();
  await expect.poll(voices).toBe(0);
});
