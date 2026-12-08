import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { WalkSparkles } from "../src/walk-sparkles";

test("walking emits a bounded sparkle trail; idle stops emission and the last glints expire", () => {
  const effect = new WalkSparkles({ primary: "#ad71ff", highlight: "#99efff" });
  const position = { x: 0, y: 1, z: 0 }, velocity = { x: 8.5, y: 0, z: 0 };
  for (let i = 0; i < 120; i++) effect.step(false, position, velocity);
  assert.equal(effect.snapshot().emitted, 0);
  for (let i = 0; i < 1200; i++) effect.step(true, position, velocity);
  const moving = effect.snapshot();
  assert.ok(moving.emitted > 200);
  assert.ok(moving.active.length > 0 && moving.active.length <= 24);
  effect.step(false, position, velocity);
  const stopping = effect.snapshot();
  assert.equal(stopping.emitted, moving.emitted);
  assert.ok(stopping.active.some(p => p.age > 0));
  for (let i = 0; i < 40; i++) effect.step(false, position, velocity);
  assert.equal(effect.snapshot().active.length, 0);
  effect.reset();
  assert.deepEqual(effect.snapshot(), { emitted: 0, active: [] });
});

test("sparkle rendering never advances simulation age, including repeated paused renders", () => {
  const effect = new WalkSparkles({ primary: "#ad71ff", highlight: "#99efff" });
  for (let i = 0; i < 20; i++) effect.step(true, { x: i / 10, y: 1, z: 0 }, { x: 8.5, y: 0, z: 0 });
  const before = effect.snapshot();
  const camera = new THREE.OrthographicCamera(-16, 16, 9, -9, 0.1, 200);
  camera.position.set(0, 16, 20); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  for (let i = 0; i < 100; i++) effect.update(camera, 18 / 1080, (i % 10) / 10);
  assert.deepEqual(effect.snapshot(), before);
  effect.reset(); effect.update(camera, 18 / 1080);
  assert.equal(effect.mesh.visible, false);
  assert.equal(effect.mesh.count, 0);
});
