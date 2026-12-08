import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { WalkMotion } from "../src/walk-motion";
import type { Direction, WalkMotionOptions } from "../src/types";

const options: WalkMotionOptions = {
  seconds: 0.48, stride: 0.13, lift: 0.16,
  footCenters: { right: [0.42, 0.79], left: [0.22, 0.60], front: [0.28, 0.70], back: [0.35, 0.73] },
};
const pixel = 18 / 1080, scale = new THREE.Vector3(2, 2, 1);

test("each foot takes a lifted swing and a grounded support phase in every direction", () => {
  for (const direction of Object.keys(options.footCenters) as Direction[]) {
    const motion = new WalkMotion(options);
    const attribute = motion.geometry.getAttribute("position");
    const rest = Float32Array.from(attribute.array);
    const footVertices = options.footCenters[direction].map(center => {
      let best = 0, distance = Infinity;
      for (let i = 0; i < attribute.count; i++) {
        const d = Math.hypot(rest[i * 3] + 0.5 - center, rest[i * 3 + 1] + 0.5 - 0.05);
        if (d < distance) { best = i; distance = d; }
      }
      return best;
    });
    for (const [time, swinging] of [[0.12, 0], [0.36, 1]]) {
      motion.update("running", direction, time, pixel, scale);
      footVertices.forEach((vertex, leg) => {
        const rise = (attribute.getY(vertex) - rest[vertex * 3 + 1]) * scale.y;
        if (leg === swinging) assert.ok(rise >= 9 * pixel, `${direction} leg ${leg} must lift`);
        else assert.ok(Math.abs(rise) < 1e-6, `${direction} supporting foot must stay grounded`);
      });
      for (let i = 0; i < attribute.count; i++) {
        if (rest[i * 3 + 1] + 0.5 >= 0.28) {
          assert.equal(attribute.getX(i), rest[i * 3]);
          assert.equal(attribute.getY(i), rest[i * 3 + 1]);
        }
      }
    }
    motion.update("idle", direction, 0.4, pixel, scale);
    assert.deepEqual(Float32Array.from(attribute.array), rest);
    motion.geometry.dispose();
  }
});

test("gait poses are deterministic, freeze on pause and reset for action poses", () => {
  const motion = new WalkMotion(options), attribute = motion.geometry.getAttribute("position");
  const rest = Float32Array.from(attribute.array);
  motion.update("running", "right", 0.12, pixel, scale);
  const paused = Float32Array.from(attribute.array);
  for (let i = 0; i < 30; i++) motion.update("running", "right", 0.12, pixel, scale);
  assert.deepEqual(Float32Array.from(attribute.array), paused);
  for (const state of ["jumping", "falling", "dashing", "block", "swipe", "hurt", "defeat"]) {
    motion.update(state, "right", 0.12, pixel, scale);
    assert.deepEqual(Float32Array.from(attribute.array), rest);
  }
  motion.geometry.dispose();
});
