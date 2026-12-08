import { test, expect, type Page } from "@playwright/test";

interface Presentation {
  solarPhase: string;
  beamLength: number;
  beamClearance: number;
  solarFires: number;
  effects: {
    solarRenderer: string;
    chargeProgress: number;
    chargeParticles: number;
    launchFlash: number;
    solarLight: number;
    impactFlareVisible: boolean;
    rayVisible: boolean;
    rayLength: number;
    muzzleVisible: boolean;
  };
}
const advance = (page: Page, ticks: number) => page.evaluate(n => window.__solargon.advance(n), ticks);
const combat = (page: Page) => page.evaluate(() =>
  (window.__solargon.state() as unknown as { combat: Presentation }).combat);
const drawCalls = (page: Page) => page.evaluate(() =>
  (window.__solargon.state() as unknown as { drawCalls: number }).drawCalls);

async function boot(page: Page) {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/?test&peaceful");
  await page.waitForFunction(() => !!window.__solargon);
  await page.evaluate(() => window.__solargon.manual(true));
  await page.getByRole("button", { name: "START", exact: true }).click();
  await advance(page, 20);
  await page.keyboard.down("KeyD");
  await advance(page, 1);
  await page.keyboard.up("KeyD");
}

test("solar gathers energy, flashes on release and renders a live white/gold core at 1080p", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await boot(page);
  const baselineCalls = await drawCalls(page);
  await page.keyboard.down("KeyK");
  await advance(page, 4);
  const early = await combat(page);
  await advance(page, 14);
  const charge = await combat(page);
  expect(charge.solarPhase).toBe("charge");
  expect(charge.effects.chargeProgress).toBeGreaterThan(early.effects.chargeProgress);
  expect(charge.effects.chargeParticles).toBeGreaterThan(early.effects.chargeParticles);
  expect(charge.effects.solarLight).toBeGreaterThan(early.effects.solarLight);
  expect(charge.effects.rayVisible).toBe(false);
  await page.screenshot({ path: info.outputPath("charge.png") });
  await advance(page, 6);
  const launch = await combat(page);
  expect(launch.solarPhase).toBe("fire");
  expect(launch.effects.launchFlash).toBeGreaterThan(0.3);
  expect(launch.effects.impactFlareVisible).toBe(true);
  expect(launch.effects.solarLight).toBeGreaterThan(charge.effects.solarLight);
  await page.screenshot({ path: info.outputPath("release.png") });
  await advance(page, 10);
  const held = await combat(page);
  expect(held.effects.solarRenderer).toBe("procedural");
  expect(held.effects.rayLength).toBeCloseTo(held.beamLength, 5);
  expect(held.effects.launchFlash).toBe(0);
  expect(held.effects.chargeParticles).toBe(0);
  const calls = await drawCalls(page);
  expect(calls - baselineCalls).toBeLessThanOrEqual(6);
  await page.screenshot({ path: info.outputPath("beam.png") });

  // Sample the beam away from Solargon/HUD. Verify the shader compiled and drew
  // both its white-hot core and saturated gold surround, rather than just flags.
  const png = (await page.screenshot({ clip: { x: 1140, y: 505, width: 240, height: 60 } })).toString("base64");
  const colors = await page.evaluate(async data => {
    const image = new Image(); image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width; canvas.height = image.height;
    const ctx = canvas.getContext("2d")!; ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, image.width, image.height).data;
    let white = 0, gold = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] > 240 && pixels[i + 1] > 235 && pixels[i + 2] > 210) white++;
      if (pixels[i] > 240 && pixels[i + 1] > 150 && pixels[i + 2] < 120) gold++;
    }
    return { white, gold };
  }, png);
  expect(colors.white).toBeGreaterThan(300);
  expect(colors.gold).toBeGreaterThan(300);
  await page.keyboard.press("Escape");
  const paused = await combat(page);
  await advance(page, 90);
  expect(await combat(page)).toEqual(paused);
  await page.getByRole("button", { name: "RESUME", exact: true }).click();
  await page.keyboard.up("KeyK");
  await advance(page, 1);
  expect((await combat(page)).effects.solarLight).toBe(0);
  expect((await combat(page)).effects.impactFlareVisible).toBe(false);
  expect(errors).toEqual([]);
});

test("solar presentation clips at cover and clears its light and particles on cancellation/restart", async ({ page }, info) => {
  await boot(page);
  await page.evaluate(() => window.__solargon.teleport({ x: 37, y: 1, z: -5 }));
  await advance(page, 20);
  await page.keyboard.down("KeyD");
  await advance(page, 1);
  await page.keyboard.up("KeyD");
  await page.keyboard.down("KeyK");
  await advance(page, 34);
  const wall = await combat(page);
  expect(wall.effects.rayLength).toBeGreaterThan(0);
  expect(wall.effects.rayLength).toBeLessThan(1.4);
  expect(wall.effects.rayLength).toBeLessThanOrEqual(wall.beamClearance);
  expect(wall.effects.impactFlareVisible).toBe(true);
  await page.screenshot({ path: info.outputPath("wall-impact.png") });
  await page.keyboard.press("ShiftLeft");
  await advance(page, 1);
  let effects = (await combat(page)).effects;
  expect(effects.rayVisible || effects.muzzleVisible || effects.impactFlareVisible).toBe(false);
  expect(effects.solarLight).toBe(0);
  await page.keyboard.up("KeyK");
  await page.keyboard.press("KeyR");
  await advance(page, 20);
  await page.keyboard.down("KeyK");
  await advance(page, 15);
  expect((await combat(page)).effects.chargeParticles).toBeGreaterThan(0);
  await page.keyboard.press("KeyR");
  await advance(page, 1);
  effects = (await combat(page)).effects;
  expect(effects.chargeParticles).toBe(0);
  expect(effects.solarLight).toBe(0);
  expect(effects.rayVisible || effects.muzzleVisible).toBe(false);
  await page.keyboard.up("KeyK");
});
