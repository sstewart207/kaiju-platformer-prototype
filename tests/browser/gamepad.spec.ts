import { test, expect, type Page } from "@playwright/test";
interface FixturePad {
  connected: boolean;
  axes: number[];
  pressed: number[];
  mapping: string;
}
declare global {
  interface Window {
    __padFixture: FixturePad;
  }
}
async function setup(page: Page) {
  await page.addInitScript(() => {
    window.__padFixture = {
      connected: true,
      axes: [0, 0],
      pressed: [],
      mapping: "standard",
    };
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => {
        const p = window.__padFixture;
        return p.connected
          ? [
              {
                index: 0,
                id: "DualSense Wireless Controller (test fixture)",
                connected: true,
                mapping: p.mapping,
                axes: p.axes,
                buttons: Array.from({ length: 17 }, (_, i) => ({
                  pressed: p.pressed.includes(i),
                  value: p.pressed.includes(i) ? 1 : 0,
                })),
              },
            ]
          : [];
      },
    });
  });
  await page.goto("/?test");
  await page.waitForFunction(() => !!window.__solargon);
  await page.evaluate(() => window.__solargon.manual(true));
}
async function sample(
  page: Page,
  pressed: number[] = [],
  axes = [0, 0],
  frames = 1,
) {
  await page.evaluate(
    ({ pressed, axes, frames }) => {
      window.__padFixture.pressed = pressed;
      window.__padFixture.axes = axes;
      window.__solargon.advance(frames);
    },
    { pressed, axes, frames },
  );
}

test("L2 blocks a zombie strike and disconnect clears guard until the trigger is released", async ({page}) => {
  await setup(page);
  await page.getByRole("button", {name:"START",exact:true}).click();
  await sample(page, [], [0, 0], 20);
  await page.evaluate(() => window.__solargon.teleport({x:19.2,y:.75,z:-11}));
  await sample(page, [], [-1, 0]);
  await sample(page, [6], [0, 0], 35);
  const guardState = () => page.evaluate(() => (window.__solargon.state() as unknown as {combat: {
    health: number; blocks: number; blocking: boolean;
  }}).combat);
  expect((await guardState()).health).toBe(3);
  expect((await guardState()).blocks).toBeGreaterThan(0);
  await expect(page.locator("#controls")).toContainText("L2");
  await page.evaluate(() => {window.__padFixture.connected = false;});
  await sample(page, [6]);
  await expect(page.getByRole("button", {name:"RESUME",exact:true})).toBeVisible();
  expect((await guardState()).blocking).toBe(false);
  await page.getByRole("button", {name:"RESUME",exact:true}).click();
  // Preserve held L2 atomically on reconnect; an intervening neutral fixture
  // would correctly rearm input if requestAnimationFrame polls between calls.
  await page.evaluate(() => {
    window.__padFixture.pressed = [6];
    window.__padFixture.connected = true;
  });
  await sample(page, [6], [0, 0], 2);
  expect((await guardState()).blocking).toBe(false);
  await sample(page);
  await sample(page, [6]);
  expect((await guardState()).blocking).toBe(true);
});

test("L2 held on reconnect stays suppressed after switching to keyboard", async ({ page }) => {
  await setup(page);
  await page.getByRole("button", { name: "START", exact: true }).click();
  await sample(page, [], [0, 0], 20);
  await sample(page, [6], [0, 0], 1);
  await page.keyboard.press("KeyD");
  await page.evaluate(() => { window.__padFixture.connected = false; });
  await sample(page, [6], [0, 0], 2);
  expect((await page.evaluate(() => window.__solargon.state())).screen).toBe("playing");
  await page.evaluate(() => {
    window.__padFixture.pressed = [6];
    window.__padFixture.connected = true;
  });
  await sample(page, [6], [0, 0], 2);
  const blocking = () => page.evaluate(() =>
    (window.__solargon.state() as unknown as { combat: { blocking: boolean } }).combat.blocking);
  expect(await blocking()).toBe(false);
  await sample(page);
  await sample(page, [6]);
  expect(await blocking()).toBe(true);
});

test("R2 sustains the solar ray and releases safely on disconnect", async ({
  page,
}) => {
  await setup(page);
  await page.getByRole("button", { name: "START", exact: true }).click();
  await sample(page);
  await sample(page, [7], [0, 0], 120);
  const combat = () =>
    page.evaluate(
      () =>
        (
          window.__solargon.state() as unknown as {
            combat: { beamActive: boolean; beams: number };
          }
        ).combat,
    );
  expect((await combat()).beamActive).toBe(true);
  expect((await combat()).beams).toBe(1);
  await sample(page);
  expect((await combat()).beamActive).toBe(false);
  await sample(page, [], [0, 0], 96);
  await sample(page, [7], [0, 0], 50);
  expect((await combat()).beamActive).toBe(true);
  await page.evaluate(() => {
    window.__padFixture.connected = false;
  });
  await advancePadDisconnect(page);
  await page.getByRole("button", { name: "RESUME", exact: true }).click();
  await sample(page);
  expect((await combat()).beamActive).toBe(false);
});

async function advancePadDisconnect(page: Page) {
  await page.evaluate(() => window.__solargon.advance(1));
}

test("L1 fires a separate projectile, chains fresh taps and ignores held repeats", async ({
  page,
}) => {
  await setup(page);
  await page.getByRole("button", { name: "START", exact: true }).click();
  await sample(page);
  const fight = () =>
    page.evaluate(
      () =>
        (
          window.__solargon.state() as unknown as {
            combat: {
              fireballShots: number;
              stamina: number;
              beamActive: boolean;
              fireballs: unknown[];
            };
          }
        ).combat,
    );
  await sample(page, [4], [0, 0], 120);
  expect((await fight()).fireballShots).toBe(1);
  expect((await fight()).beamActive).toBe(false);
  await sample(page);
  await page.evaluate(() => {
    window.__padFixture.connected = false;
  });
  await sample(page);
  await page.getByRole("button", { name: "RESUME", exact: true }).click();
  await page.keyboard.press("KeyR");
  await page.evaluate(() => {
    window.__padFixture.connected = true;
  });
  await sample(page);
  for (let shot = 0; shot < 3; shot++) {
    await sample(page, [4], [0, 0], 16);
    await sample(page);
  }
  expect((await fight()).fireballShots).toBe(3);
  expect((await fight()).stamina).toBeCloseTo(46);
  await expect(page.locator("#controls")).toContainText("L1 FIREBALL");
});
test("DualSense start, analog/D-pad movement, jump, pause menus, restart and disconnect", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await setup(page);
  await sample(page, [0]);
  expect(await page.evaluate(() => window.__solargon.state().screen)).toBe(
    "playing",
  );
  await sample(page, [], [0, 0], 20);
  const origin = await page.evaluate(() => window.__solargon.state().position);
  await sample(page, [], [0.1, 0.1], 20);
  expect(
    (await page.evaluate(() => window.__solargon.state())).position.x,
  ).toBeCloseTo(origin.x, 3);
  await sample(page, [], [0.6, 0], 20);
  const moving = await page.evaluate(() => window.__solargon.state());
  expect(moving.position.x).toBeGreaterThan(origin.x + 0.2);
  await expect(page.locator("#controls")).toContainText("LEFT STICK");
  await sample(page, [0], [0, 0], 12);
  expect(
    (await page.evaluate(() => window.__solargon.state())).position.y,
  ).toBeGreaterThan(1.7);
  await sample(page, [], [0, 0], 60);
  expect((await page.evaluate(() => window.__solargon.state())).grounded).toBe(
    true,
  );
  await sample(page, [9]);
  expect((await page.evaluate(() => window.__solargon.state())).screen).toBe(
    "paused",
  );
  await expect(page.getByRole("button", { name: "RESUME" })).toBeFocused();
  await sample(page, [], [0, 0]);
  await sample(page, [13]);
  await expect(
    page.getByRole("button", { name: "Restart course" }),
  ).toBeFocused();
  await sample(page, []);
  await sample(page, [0]);
  await sample(page, [], [0, 0], 20);
  expect(
    (await page.evaluate(() => window.__solargon.state())).position.x,
  ).toBeCloseTo(-2.5);
  await sample(page, [15], [0, 0], 20);
  expect(
    (await page.evaluate(() => window.__solargon.state())).position.x,
  ).toBeGreaterThan(-2);
  await sample(page, []);
  await sample(page, [3]);
  await sample(page, [], [0, 0], 20);
  expect(
    (await page.evaluate(() => window.__solargon.state())).position.x,
  ).toBeCloseTo(-2.5);
  await sample(page, [9]);
  await sample(page, []);
  await sample(page, [1]);
  expect((await page.evaluate(() => window.__solargon.state())).screen).toBe(
    "playing",
  );
  await sample(page, []);
  await page.evaluate(() => {
    window.__padFixture.connected = false;
    window.__solargon.advance(1);
  });
  expect((await page.evaluate(() => window.__solargon.state())).screen).toBe(
    "paused",
  );
  await expect(page.locator("#menu-footer")).toContainText(
    "Controller disconnected",
  );
  await page.evaluate(() => {
    window.__padFixture.connected = true;
    window.__padFixture.pressed = [0];
    window.__solargon.advance(1);
  });
  expect((await page.evaluate(() => window.__solargon.state())).screen).toBe(
    "paused",
  );
  await sample(page, []);
  await sample(page, [0]);
  expect((await page.evaluate(() => window.__solargon.state())).screen).toBe(
    "playing",
  );
  await page.setViewportSize({ width: 539, height: 398 });
  await expect(page.locator("#controls")).toContainText("LEFT STICK");
  expect(
    await page.locator("#controls").evaluate((el) => el.scrollWidth),
  ).toBeLessThanOrEqual(539);
  await page.screenshot({ path: "test-results/dualsense-compact.png" });
  await page.setViewportSize({ width: 1280, height: 720 });
  await sample(page, []);
  await page.keyboard.down("KeyD");
  await sample(page, [], [0, 0], 10);
  await page.keyboard.up("KeyD");
  await expect(page.locator("#controls")).toContainText("W A S D");
  expect(errors).toEqual([]);
  await page.screenshot({ path: "test-results/dualsense-controls.png" });
});

test("stick noise and release stay still; right needs no counter-steering", async ({
  page,
}) => {
  await setup(page);
  await sample(page, [0]);
  await sample(page, [], [0, 0], 20);
  const origin = await page.evaluate(() => window.__solargon.state().position);
  for (const axes of [
    [0.2, 0.2],
    [-0.2, 0.2],
    [0.17, -0.2],
    [0, 0],
  ])
    await sample(page, [], axes, 180);
  const still = await page.evaluate(() => window.__solargon.state().position);
  expect(still.x).toBeCloseTo(origin.x, 3);
  expect(still.z).toBeCloseTo(origin.z, 3);
  await sample(page, [], [1, 0.13], 40);
  const moved = await page.evaluate(() => window.__solargon.state().position);
  expect(moved.x).toBeGreaterThan(origin.x + 2);
  expect(moved.z).toBeCloseTo(origin.z, 3);
  await sample(page, [], [0, 0], 1);
  const stopped = await page.evaluate(() => window.__solargon.state().position);
  await sample(page, [], [0.2, -0.2], 600);
  const rested = await page.evaluate(() => window.__solargon.state().position);
  expect(rested.x).toBeCloseTo(stopped.x, 3);
  expect(rested.z).toBeCloseTo(stopped.z, 3);
});

test("DualSense Square and R1 dash with a short repeatable cooldown", async ({
  page,
}) => {
  await setup(page);
  await sample(page, [0]);
  await sample(page, [], [0, 0], 20);
  await page.evaluate(() =>
    window.__solargon.teleport({ x: -70, y: 0.8, z: 40 }),
  );
  await sample(page, [], [0, 0], 20);
  await sample(page, [2], [1, 0], 8);
  expect((await page.evaluate(() => window.__solargon.state())).dashes).toBe(1);
  const burst = await page.evaluate(() => window.__solargon.state());
  expect(burst.grounded).toBe(true);
  expect(burst.animation).toBe("dashing");
  expect(burst.jumps).toBe(0);
  await sample(page, [], [1, 0], 1);
  await sample(page, [5], [1, 0], 1);
  await sample(page, [], [1, 0], 5);
  expect((await page.evaluate(() => window.__solargon.state())).dashes).toBe(2);
  await expect(page.locator("#controls")).toContainText("DASH");
  await sample(page, [], [0, 0], 90);
  expect((await page.evaluate(() => window.__solargon.state())).dashing).toBe(
    false,
  );
});

test("DualSense Circle attacks and R2 fires solar without held-button repeats", async ({
  page,
}) => {
  await setup(page);
  await sample(page, [0]);
  await sample(page, [], [0, 0], 20);
  const fight = () =>
    page.evaluate(
      () =>
        (
          window.__solargon.state() as unknown as {
            combat: { enemyHp: number; swings: number; beams: number };
          }
        ).combat,
    );
  await page.evaluate(() => {
    window.__solargon.teleport({ x: 16.5, y: 0.75, z: -11 });
    window.__solargon.advance(15);
  });
  await sample(page, [], [1, 0], 1);
  await sample(page, [1], [0, 0], 10);
  expect((await fight()).enemyHp).toBe(1);
  await sample(page, [1], [0, 0], 25);
  expect((await fight()).swings).toBe(1);
  // Move out of the flanking zombie's incoming shot before the longer windup.
  await page.evaluate(() => {
    const p = (
      window.__solargon.state() as unknown as {
        combat: { enemyPosition: { x: number; z: number } };
      }
    ).combat.enemyPosition;
    window.__solargon.teleport({ x: p.x, y: 0.75, z: p.z + 5 });
  });
  await sample(page, [], [0, -1], 1);
  await sample(page, [], [0, 0], 1);
  await sample(page, [7], [0, 0], 34);
  expect((await fight()).enemyHp).toBe(0);
  await sample(page, [7], [0, 0], 100);
  expect((await fight()).beams).toBe(1);
  await expect(page.locator("#controls")).toContainText("R2");
});
