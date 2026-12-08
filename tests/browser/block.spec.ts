import { test, expect, type Page } from "@playwright/test";

async function advance(page: Page, ticks: number) {
  await page.evaluate(n => window.__solargon.advance(n), ticks);
}
async function combat(page: Page) {
  return page.evaluate(() => (window.__solargon.state() as unknown as {combat: {
    health: number; blocks: number; blocking: boolean; guardBreaks: number;
    stamina: number; fireballShots: number;
  }}).combat);
}
async function boot(page: Page) {
  await page.addInitScript(() => Object.defineProperty(navigator, "getGamepads", {
    value: () => [], configurable: true,
  }));
  await page.setViewportSize({width: 1920, height: 1080});
  await page.goto("/?test");
  await page.waitForFunction(() => !!window.__solargon);
  await page.evaluate(() => window.__solargon.manual(true));
  await page.getByRole("button", {name: "START", exact: true}).click();
  await advance(page, 20);
}
async function face(page: Page, key: string) {
  await page.keyboard.down(key);
  await advance(page, 1);
  await page.keyboard.up(key);
}

test("keyboard block protects against a real zombie swipe; release and rear hits deal damage", async ({page}) => {
  await boot(page);
  for (const [held, facing] of [[true, "KeyA"], [false, "KeyA"], [true, "KeyD"]] as const) {
    await page.keyboard.press("KeyR");
    await advance(page, 20);
    await page.evaluate(() => window.__solargon.teleport({x:19.2,y:.75,z:-11}));
    await face(page, facing);
    if (held) await page.keyboard.down("KeyF");
    await advance(page, 35);
    const state = await combat(page);
    if (held && facing === "KeyA") {
      expect(state.health).toBe(3);
      expect(state.blocks).toBeGreaterThan(0);
      expect(state.stamina).toBeLessThan(75);
      await expect(page.locator("#guard-status")).toHaveText("BLOCKING");
      await page.screenshot({path:"art/playtest/solargon-block-melee.png"});
    } else {
      expect(state.health).toBe(2);
      expect(state.blocks).toBe(0);
    }
    await page.keyboard.up("KeyF");
  }
});

test("keyboard block stops real enemy projectiles and attacks lower the guard", async ({page}) => {
  await boot(page);
  await page.evaluate(() => window.__solargon.teleport({x:24,y:.75,z:-11}));
  await face(page, "KeyA");
  await page.keyboard.down("KeyF");
  await advance(page, 85);
  expect((await combat(page)).blocks).toBeGreaterThan(0);
  expect((await combat(page)).health).toBe(3);
  await page.screenshot({path:"art/playtest/solargon-block-fireball.png"});
  await page.keyboard.press("KeyL");
  await advance(page, 9);
  expect((await combat(page)).blocking).toBe(false);
  expect((await combat(page)).fireballShots).toBe(1);
  await page.keyboard.up("KeyF");
});

test("guard slows movement, clears on pause and restart, and exhausts without automatic rearming", async ({page}) => {
  await boot(page);
  await page.keyboard.down("KeyF");
  await page.keyboard.down("KeyD");
  const start = await page.evaluate(() => window.__solargon.state().position.x);
  await advance(page, 30);
  const moved = await page.evaluate(() => window.__solargon.state().position.x);
  expect(moved-start).toBeGreaterThan(.5);
  expect(moved-start).toBeLessThan(2);
  await page.keyboard.up("KeyD");
  await page.keyboard.press("Escape");
  expect((await combat(page)).blocking).toBe(false);
  const paused = await combat(page);
  await advance(page, 60);
  expect(await combat(page)).toEqual(paused);
  await page.getByRole("button", {name:"RESUME",exact:true}).click();
  await advance(page, 1);
  expect((await combat(page)).blocking).toBe(false);
  await page.keyboard.up("KeyF");
  await page.keyboard.down("KeyF");
  await advance(page, 800);
  expect((await combat(page)).guardBreaks).toBe(1);
  expect((await combat(page)).blocking).toBe(false);
  await advance(page, 100);
  expect((await combat(page)).blocking).toBe(false);
  await page.keyboard.up("KeyF");
  await advance(page, 40);
  await page.keyboard.down("KeyF");
  await advance(page, 1);
  expect((await combat(page)).blocking).toBe(true);
  await page.keyboard.press("KeyR");
  await advance(page, 1);
  expect((await combat(page)).blocking).toBe(false);
  expect((await combat(page)).guardBreaks).toBe(0);
  await page.keyboard.up("KeyF");
});
