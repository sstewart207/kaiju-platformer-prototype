import test from "node:test";
import assert from "node:assert/strict";
import { Physics, RAPIER } from "../src/physics";
import { Player } from "../src/player";
import { Combat, PlayerVitals } from "../src/combat";
import { PlayerAttacks } from "../src/player-attacks";
import { PlayerGuard, GUARD } from "../src/player-guard";
import type { MovementInput } from "../src/types";

await RAPIER.init();
function fixture(x = 19.2) {
  const physics = new Physics();
  const player = new Player(physics);
  const vitals = new PlayerVitals();
  const enemy = new Combat(physics, undefined, vitals);
  const attacks = new PlayerAttacks(physics);
  const guard = new PlayerGuard(attacks.stamina);
  vitals.blockHit = direction => guard.tryBlock(direction, player.direction);
  player.reset({x, y: .75, z: -11});
  function step(input: Partial<MovementInput> = {}, count = 1) {
    for (let i = 0; i < count; i++) {
      const controls = {x: 0, z: 0, jumpPressed: false, jumpHeld: false, ...input};
      enemy.beginStep();
      guard.update(controls, player, attacks.kind !== null);
      player.update(controls);
      physics.step();
      attacks.update(controls, player, [enemy]);
      if (attacks.kind || !player.grounded || player.dashing) guard.cancel();
      vitals.tick();
      enemy.update(player);
    }
  }
  step({}, 2);
  player.direction = "left";
  return {physics, player, vitals, enemy, attacks, guard, step};
}

test("frontal guard blocks a zombie swipe and spends stamina at contact", () => {
  const {physics, vitals, enemy, attacks, guard, step} = fixture();
  step({blockHeld: true}, 35);
  assert.equal(vitals.health, 3);
  assert.equal(enemy.meleeHits, 0);
  assert.equal(guard.blocks, 1);
  assert.ok(attacks.stamina.value < 75);
  physics.dispose();
});

test("guard blocks an incoming fireball and consumes the projectile", () => {
  const {physics, vitals, enemy, guard, step} = fixture(24);
  step({blockHeld: true}, 100);
  assert.ok(enemy.shots > 0);
  assert.ok(guard.blocks > 0);
  assert.equal(vitals.health, 3);
  assert.equal(enemy.projectileHits, 0);
  assert.equal(enemy.projectiles.length, 0);
  physics.dispose();
});

test("rear hits and released guard still damage the player", () => {
  for (const held of [true, false]) {
    const {physics, player, vitals, guard, step} = fixture();
    player.direction = held ? "right" : "left";
    step({blockHeld: held}, 35);
    assert.equal(vitals.health, 2);
    assert.equal(guard.blocks, 0);
    physics.dispose();
  }
});

test("unaffordable hits break guard and held input cannot automatically restore it", () => {
  const {physics, player, vitals, attacks, guard, step} = fixture();
  attacks.stamina.value = GUARD.hitCost - 1;
  step({blockHeld: true}, 35);
  assert.equal(vitals.health, 2);
  assert.equal(guard.breaks, 1);
  assert.equal(guard.broken, true);
  assert.equal(guard.blocking, false);
  // Recovery can regenerate stamina, but another held press cannot rearm guard.
  attacks.stamina.value = 100;
  step({blockHeld: true}, 40);
  assert.equal(guard.blocking, false);
  step();
  guard.update({x: 0, z: 0, jumpPressed: false, jumpHeld: false, blockHeld: true}, player, false);
  assert.equal(guard.blocking, true);
  guard.reset();
  assert.equal(guard.blocks, 0);
  assert.equal(guard.breaks, 0);
  assert.equal(guard.blocking, false);
  physics.dispose();
});

test("several attackers share guard stamina and cannot drain it below zero", () => {
  const {physics, player, vitals, guard, attacks} = fixture();
  guard.update({x:0, z:0, jumpPressed:false, jumpHeld:false, blockHeld:true}, player, false);
  for (let i = 0; i < 3; i++)
    assert.equal(vitals.damage({x:1, y:0, z:0}), false);
  assert.equal(guard.blocks, 3);
  assert.equal(vitals.damage({x:1, y:0, z:0}), true);
  assert.equal(guard.breaks, 1);
  assert.equal(vitals.health, 2);
  assert.equal(attacks.stamina.value, 0);
  // Existing shared invulnerability still prevents stacked health damage.
  assert.equal(vitals.damage({x:1, y:0, z:0}), false);
  physics.dispose();
});

test("attacks, jumps and dashes lower guard; movement is slower while guarding", () => {
  const {physics, player, guard} = fixture();
  const base = {x: 0, z: 0, jumpPressed: false, jumpHeld: false, blockHeld: true};
  guard.update(base, player, false);
  assert.equal(guard.blocking, true);
  assert.equal(player.guardMoveScale, GUARD.moveScale);
  for (const action of ["attackPressed", "fireballPressed", "specialPressed", "jumpPressed", "dashPressed"]) {
    guard.update({...base, [action]: true}, player, false);
    assert.equal(guard.blocking, false);
  }
  guard.update(base, player, true);
  assert.equal(guard.blocking, false);
  assert.equal(player.guardMoveScale, 1);
  physics.dispose();
});
