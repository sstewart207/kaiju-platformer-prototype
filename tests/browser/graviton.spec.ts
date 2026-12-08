import { test, expect, type Page } from "@playwright/test";

interface State {
  character: string;
  position: { x: number; y: number; z: number };
  direction: string;
  animation: string;
  animationAtlas: string;
  animationFrame: number;
  grounded: boolean;
  dashing: boolean;
  dashLines: number;
  walkSparkles: { emitted: number; active: { age: number; position: { x: number; y: number; z: number } }[] };
  combat: { enemyHp: number; swings: number; beams: number; fireballShots: number; blocking: boolean; attack: string | null };
}
const state = (page: Page) => page.evaluate(() => window.__solargon.state() as unknown as State);
const advance = (page: Page, n: number) => page.evaluate(n => window.__solargon.advance(n), n);
async function boot(page: Page, peaceful = true) {
  await page.addInitScript(() => Object.defineProperty(navigator, "getGamepads", { value: () => [], configurable: true }));
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(`/?test&character=graviton${peaceful ? "&peaceful" : ""}`);
  await page.waitForFunction(() => !!window.__solargon);
  await page.evaluate(() => window.__solargon.manual(true));
  await page.getByRole("button", { name: "Graviton", exact: true }).click();
  await expect(page.getByRole("button", { name: "Graviton", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "START", exact: true }).click();
  await advance(page, 20);
}

test("Graviton is selectable, has separate movement poses and walking-only sparkles that pause and expire", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await boot(page);
  expect((await state(page)).character).toBe("graviton");
  expect((await state(page)).animationAtlas).toContain("graviton-movement-v2.png");
  await expect(page.locator("#player-name")).toHaveText("GRAVITON");
  await expect(page.locator("#solar-status")).toBeHidden();
  await expect(page.locator("#controls")).not.toContainText("SOLAR");
  expect((await state(page)).walkSparkles.active).toHaveLength(0);
  for (const [direction, key] of [["right", "KeyD"], ["left", "KeyA"], ["back", "KeyW"], ["front", "KeyS"]]) {
    await page.keyboard.down(key); await advance(page, 18); await page.keyboard.up(key);
    const walking = await state(page);
    expect(walking.direction).toBe(direction);
    expect(walking.animation).toBe("running");
    expect(walking.walkSparkles.active.length).toBeGreaterThan(0);
    await page.screenshot({ path: info.outputPath(`walking-${direction}.png`) });
    await advance(page, 1);
  }
  const stopped = await state(page);
  await advance(page, 40);
  expect((await state(page)).walkSparkles.emitted).toBe(stopped.walkSparkles.emitted);
  expect((await state(page)).walkSparkles.active).toHaveLength(0);
  await page.keyboard.down("KeyD"); await advance(page, 12);
  await page.keyboard.press("Escape");
  const paused = await state(page);
  await advance(page, 90);
  expect((await state(page)).walkSparkles).toEqual(paused.walkSparkles);
  await page.keyboard.up("KeyD");
  await page.getByRole("button", { name: "RESUME", exact: true }).click();
  await page.keyboard.down("Space"); await advance(page, 8);
  expect((await state(page)).animation).toBe("jumping");
  expect((await state(page)).animationFrame).toBe(6);
  await page.keyboard.up("Space"); await advance(page, 12);
  expect((await state(page)).animation).toBe("falling");
  expect((await state(page)).animationFrame).toBe(7);
  await page.screenshot({ path: info.outputPath("falling.png") });
  await advance(page, 40);
  await page.keyboard.press("ShiftLeft"); await advance(page, 1);
  expect((await state(page)).dashing).toBe(true);
  expect((await state(page)).dashLines).toBe(6);
  await page.keyboard.press("KeyR"); await advance(page, 1);
  expect((await state(page)).character).toBe("graviton");
  expect((await state(page)).walkSparkles.active).toHaveLength(0);
  expect(errors).toEqual([]);
});

test("Graviton uses his own guard/claw art and cannot accidentally cast Solargon's attacks", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await boot(page, false);
  await page.keyboard.down("KeyK"); await page.keyboard.press("KeyL"); await advance(page, 40); await page.keyboard.up("KeyK");
  let s = await state(page);
  expect(s.combat.beams).toBe(0); expect(s.combat.fireballShots).toBe(0);
  await page.keyboard.down("KeyF"); await advance(page, 1);
  expect((await state(page)).combat.blocking).toBe(true);
  await page.screenshot({ path: info.outputPath("block.png") });
  await page.keyboard.up("KeyF"); await advance(page, 1);
  await page.evaluate(() => {
    const enemy=(window.__solargon.state() as unknown as {combat:{enemies:{position:{x:number;y:number;z:number}}[]}}).combat.enemies[0].position;
    window.__solargon.teleport({x:enemy.x-1.7,y:enemy.y,z:enemy.z});
  });
  await page.keyboard.down("KeyD"); await advance(page, 1); await page.keyboard.up("KeyD");
  await page.keyboard.press("KeyJ"); await advance(page, 8);
  s = await state(page);
  expect(s.combat.swings).toBe(1); expect(s.combat.enemyHp).toBe(1);
  await page.screenshot({ path: info.outputPath("claw.png") });
  await advance(page, 34);
  await page.keyboard.press("KeyJ"); await advance(page, 8);
  expect((await state(page)).combat.enemyHp).toBe(0);
  expect(errors).toEqual([]);
});

test("keyboard character choice preserves Solargon as the default", async ({ page }) => {
  await page.goto("/?test"); await page.waitForFunction(() => !!window.__solargon);
  await page.evaluate(() => window.__solargon.manual(true));
  expect((await state(page)).character).toBe("solargon");
  await page.keyboard.press("ArrowDown");
  expect((await state(page)).character).toBe("graviton");
  await page.keyboard.press("ArrowUp");
  expect((await state(page)).character).toBe("solargon");
  await page.getByRole("button", { name: "START", exact: true }).click();
  await advance(page, 20);
  expect((await state(page)).animationAtlas).toContain("solargon-atlas-v2.png");
});

test("synthetic DualSense selects Graviton horizontally, walks with glints and guards with L2", async ({ page }) => {
  await page.addInitScript(() => {
    const fixture = { pressed: [] as number[] };
    Object.assign(window, { gravitonPad: fixture });
    Object.defineProperty(navigator, "getGamepads", { configurable: true, value: () => [{
      index: 0, id: "DualSense (synthetic Graviton test)", connected: true, mapping: "standard", axes: [0, 0],
      buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: fixture.pressed.includes(i), value: fixture.pressed.includes(i) ? 1 : 0 })),
    }] });
  });
  await page.goto("/?test&peaceful"); await page.waitForFunction(() => !!window.__solargon);
  await page.evaluate(() => window.__solargon.manual(true));
  const sample = (buttons: number[], frames = 1) => page.evaluate(({ buttons, frames }) => {
    (window as unknown as { gravitonPad: { pressed: number[] } }).gravitonPad.pressed = buttons;
    window.__solargon.advance(frames);
  }, { buttons, frames });
  await sample([15]);
  expect((await state(page)).character).toBe("graviton");
  await sample([]);
  const navigation=page.waitForURL(/character=graviton/);
  await sample([0]);await navigation;
  await page.waitForFunction(()=>!!window.__solargon&&(window.__solargon.state() as unknown as {level:string;screen:string}).level==="graviton"&&window.__solargon.state().screen==="playing");
  await page.evaluate(()=>window.__solargon.manual(true));
  await sample([],20);
  const origin = (await state(page)).position.x;
  await sample([15], 18);
  expect((await state(page)).position.x).toBeGreaterThan(origin + 1);
  expect((await state(page)).walkSparkles.active.length).toBeGreaterThan(0);
  await sample([]); await sample([6]);
  expect((await state(page)).combat.blocking).toBe(true);
  await expect(page.locator("#controls")).toContainText("L2 BLOCK");
  await expect(page.locator("#controls")).not.toContainText("R2");
});

test("Graviton walking glints maintain 1080p frame pacing", async ({ page }, info) => {
  await boot(page);
  const started = await page.evaluate(() => window.__solargon.state().elapsed);
  await page.keyboard.down("KeyD");
  await page.evaluate(() => window.__solargon.manual(false));
  await page.waitForFunction(target => window.__solargon.state().elapsed >= target, started + 2.2);
  const result = await page.evaluate(() => window.__solargon.state() as unknown as {
    fps: number; frameP95: number; samples: number; walkSparkles: { emitted: number; active: unknown[] };
  });
  expect(result.walkSparkles.emitted).toBeGreaterThan(15);
  expect(result.fps).toBeGreaterThanOrEqual(55);
  expect(result.frameP95).toBeLessThan(1000 / 55);
  await info.attach("graviton-frame-pacing", {
    body: JSON.stringify({ ...result, browser: "Edge headless, 1920x1080 render/viewport, peaceful starting-area walk with glints", gpu: await page.evaluate(() => window.__solargon.gpu()) }, null, 2),
    contentType: "application/json",
  });
  await page.keyboard.up("KeyD");
});
