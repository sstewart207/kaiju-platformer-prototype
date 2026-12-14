import * as THREE from "three";
import type { Vec3 } from "./types";
import { RENDER_HEIGHT } from "./rendering";

export class FollowCamera {
  readonly camera: THREE.OrthographicCamera;
  readonly pixelSize: number;
  private focus = new THREE.Vector3();
  private offset = new THREE.Vector3(0, 16, 20);
  private lead = new THREE.Vector3();
  private initialized = false;
  constructor(renderHeight = RENDER_HEIGHT, offset?: Vec3) {
    if (offset) this.offset.set(offset.x, offset.y, offset.z);
    this.pixelSize = 18 / renderHeight;
    this.camera = new THREE.OrthographicCamera(
      (-18 * 16) / 9 / 2,
      (18 * 16) / 9 / 2,
      9,
      -9,
      0.1,
      240,
    );
  }
  update(position: Vec3, velocity: Vec3, dt: number, snap = false) {
    // Ease toward the next landing without following the full dash impulse.
    if (snap) this.lead.set(0, 0, 0);
    else this.lead.lerp(new THREE.Vector3(velocity.x, 0, velocity.z)
      .clampLength(0, 8.5).multiplyScalar(.24), 1 - Math.exp(-dt * 4));
    const target = new THREE.Vector3(
      position.x + this.lead.x,
      Math.max(position.y, 0) + 1.55,
      position.z + this.lead.z,
    );
    if (!this.initialized || snap) {
      this.focus.copy(target);
      this.initialized = true;
    } else this.focus.lerp(target, 1 - Math.exp(-dt * 12));
    this.camera.position.copy(this.focus).add(this.offset);
    this.camera.lookAt(this.focus);
    // Snap in the fixed camera's screen plane, preserving depth and smooth simulation.
    const rotation = new THREE.Matrix4().extractRotation(
      this.camera.matrixWorld,
    );
    const right = new THREE.Vector3(1, 0, 0).applyMatrix4(rotation);
    const up = new THREE.Vector3(0, 1, 0).applyMatrix4(rotation);
    const sx = this.camera.position.dot(right),
      sy = this.camera.position.dot(up);
    this.camera.position.addScaledVector(
      right,
      Math.round(sx / this.pixelSize) * this.pixelSize - sx,
    );
    this.camera.position.addScaledVector(
      up,
      Math.round(sy / this.pixelSize) * this.pixelSize - sy,
    );
    this.camera.updateMatrixWorld();
  }
  /** Render-only, pixel-snapped kick; simulation age freezes it on pause. */
  solarKick(fireAge: number) {
    const envelope = Math.max(0, 1 - fireAge / 0.14) ** 2;
    if (envelope === 0) return;
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
    this.camera.position.addScaledVector(right,
      Math.round(Math.cos(fireAge * 115) * envelope * -4) * this.pixelSize);
    this.camera.position.addScaledVector(up,
      Math.round(Math.cos(fireAge * 89) * envelope * 2) * this.pixelSize);
    this.camera.updateMatrixWorld();
  }
}
