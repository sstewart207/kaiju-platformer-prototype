import * as THREE from "three";
import { ATTACK, type PlayerAttacks } from "./player-attacks";
import { FIREBALL } from "./player-projectiles";
import { PixelSheet, PixelSprite, recolorPixelEffect } from "./pixel-fx";
import { SolarRayVfx } from "./solar-ray-vfx";
import type { PlayableCharacterManifest } from "./types";

export class AttackEffects {
  readonly swipe: THREE.Mesh;
  private claw = new PixelSheet("solar-claw");
  private solar: SolarRayVfx;
  private muzzle = new PixelSprite("solar-mouth", 0.022);
  private contacts = Array.from(
    { length: 16 },
    () => new PixelSprite("solar-hit", 0.035, { x: 0, y: -20 }),
  );
  private fireballs = Array.from(
    { length: 12 },
    () => new PixelSprite("solar-fireball", FIREBALL.radius / 6),
  );
  private fading = 0;
  private active = false;
  constructor(scene: THREE.Scene, palette?: PlayableCharacterManifest["palette"]) {
    const slash = new THREE.PlaneGeometry(1, 2);
    slash.translate(0.5, 0, 0);
    slash.rotateX(-Math.PI / 2);
    this.swipe = new THREE.Mesh(slash, this.claw.material);
    this.solar = new SolarRayVfx(scene);
    if (palette) {
      recolorPixelEffect(this.claw.material, palette);
      for (const fx of this.contacts) recolorPixelEffect(fx.sprite.material, palette);
    }
    this.swipe.visible = false;
    scene.add(
      this.swipe,
      this.muzzle.sprite,
      ...this.contacts.map((fx) => fx.sprite),
      ...this.fireballs.map((fx) => fx.sprite),
    );
  }
  update(attack: PlayerAttacks, camera: THREE.Camera, alpha: number) {
    const end = ATTACK.swipeWindup + ATTACK.swipeActive;
    this.active =
      attack.kind === "swipe" &&
      attack.age >= ATTACK.swipeWindup &&
      attack.age < end;
    const follow =
      attack.kind === "swipe" && attack.age >= end && attack.age < end + 0.12;
    this.swipe.visible = (this.active || follow) && attack.swipeLength > 0.04;
    this.fading = this.active
      ? 1
      : follow
        ? 0.42 * (1 - (attack.age - end) / 0.12)
        : 0;
    // Retimed tear, contact and closure within the existing strike and recovery.
    this.claw.frame(
      this.active
        ? 0.04 + ((attack.age - ATTACK.swipeWindup) / ATTACK.swipeActive) * 0.13
        : 0.24 + Math.max(0, attack.age - end) * 2,
    );
    this.claw.material.opacity = this.fading;
    this.swipe.position.set(
      attack.origin.x,
      attack.origin.y - 0.08,
      attack.origin.z,
    );
    this.swipe.rotation.y = -Math.atan2(attack.direction.z, attack.direction.x);
    this.swipe.scale.set(attack.swipeLength, 1, ATTACK.swipeHalfWidth);

    this.contacts.forEach((fx, index) => {
      const impact = attack.impacts[index];
      fx.sprite.visible = !!impact;
      if (!impact) return;
      fx.sprite.position.copy(impact.position);
      fx.frame(impact.age);
      fx.aim(impact.direction, camera);
    });

    this.solar.update(attack, camera);

    this.muzzle.sprite.visible =
      attack.kind === "fireball" && attack.pose === "charge" &&
      attack.beamClearance > 0.01;
    this.muzzle.sprite.position.set(
      attack.origin.x +
        attack.direction.x * attack.solarMuzzle,
      attack.origin.y + (attack.solarPhase === "charge" ? 0.4 : 0),
      attack.origin.z + attack.direction.z * ATTACK.solarMuzzle,
    );
    this.muzzle.frame(attack.age * 2);
    const muzzleSize = Math.min(
      0.9,
      attack.beamClearance * 1.6,
    );
    this.muzzle.sprite.scale.set(muzzleSize, muzzleSize, 1);

    this.fireballs.forEach((fx, index) => {
      const ball = attack.projectiles.balls[index];
      fx.sprite.visible = !!ball;
      if (!ball) return;
      // The front-facing drawing has a higher mouth in screen space. Blend
      // its launch socket onto the simulated path within the first body-width.
      const mouthLift = ball.direction.z > 0
        ? 0.5 * Math.max(0, 1 - FIREBALL.speed * ball.age / FIREBALL.sideMuzzle)
        : 0;
      fx.sprite.position.set(
        THREE.MathUtils.lerp(ball.previous.x, ball.position.x, alpha),
        THREE.MathUtils.lerp(ball.previous.y, ball.position.y, alpha) + mouthLift,
        THREE.MathUtils.lerp(ball.previous.z, ball.position.z, alpha),
      );
      fx.frame(ball.age);
      const unitsPerPixel = FIREBALL.radius / 6;
      fx.revealTrail(6 + FIREBALL.speed * ball.age / unitsPerPixel, unitsPerPixel);
      fx.aim(ball.direction, camera);
    });
  }
  snapshot() {
    const solar = this.solar.snapshot();
    return {
      swipeVisible: this.swipe.visible,
      swipeActive: this.swipe.visible && this.active,
      swipeOpacity: this.fading,
      swipeLength: this.swipe.scale.x,
      ...solar,
      muzzleVisible: this.muzzle.sprite.visible || solar.muzzleVisible,
      fireballsVisible: this.fireballs.filter((fx) => fx.sprite.visible).length,
      library: "pixelfx",
      clawFrame: this.claw.frameIndex,
      fireballFrames: this.fireballs
        .filter((fx) => fx.sprite.visible)
        .map((fx) => fx.sheet.frameIndex),
      contactFrames: this.contacts
        .filter((fx) => fx.sprite.visible)
        .map((fx) => fx.sheet.frameIndex),
    };
  }
}
