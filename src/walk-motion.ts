import * as THREE from "three";
import type { Direction, WalkMotionOptions } from "./types";

/** Two independently weighted feet; source pixels/UVs and physics stay intact. */
export class WalkMotion {
  readonly geometry = new THREE.PlaneGeometry(1, 1, 48, 40);
  private attribute = this.geometry.getAttribute("position") as THREE.BufferAttribute;
  private rest = Float32Array.from(this.attribute.array);

  constructor(private options: WalkMotionOptions) {}

  update(state: string, direction: Direction, seconds: number,
    pixelSize: number, scale: THREE.Vector3) {
    const active = state === "running";
    const phase = seconds / this.options.seconds * Math.PI * 2;
    const side = direction === "right" ? 1 : direction === "left" ? -1 : 0;
    const centers = this.options.footCenters[direction];
    const offsets = centers.map((_, leg) => {
      const angle = phase + leg * Math.PI;
      // Swing travels back-to-front with a bent/lifted foot. During support,
      // the planted foot travels front-to-back with no vertical lift.
      const stride = -Math.cos(angle) * this.options.stride;
      const lift = Math.max(0, Math.sin(angle)) * this.options.lift;
      return {
        x: Math.round(stride * side / pixelSize) * pixelSize / scale.x,
        y: Math.round(lift / pixelSize) * pixelSize / scale.y,
      };
    });
    for (let i = 0; i < this.rest.length; i += 3) {
      const x = this.rest[i], y = this.rest[i + 1];
      let dx = 0, dy = 0;
      if (active) {
        // Full foot translation below the ankle, blended into the short leg;
        // head, orbit ring, chest and upper torso never inherit the deformation.
        const legHeight = 1 - THREE.MathUtils.smoothstep(y + 0.5, 0.13, 0.28);
        for (let leg = 0; leg < 2; leg++) {
          const distance = Math.abs(x + 0.5 - centers[leg]);
          const weight = legHeight * (1 - THREE.MathUtils.smoothstep(distance, 0.085, 0.16));
          dx += offsets[leg].x * weight;
          dy += offsets[leg].y * weight;
        }
      }
      this.attribute.setXYZ(i / 3, dx ? x + dx : x, dy ? y + dy : y, this.rest[i + 2]);
    }
    this.attribute.needsUpdate = true;
  }
}
