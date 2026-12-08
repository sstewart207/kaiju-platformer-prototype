import * as THREE from "three";
import { FIXED_DT } from "./physics";
import type { PlayableCharacterManifest, Vec3 } from "./types";

const CAPACITY = 24;
const LIFE = 0.55;
interface Glint {
  age: number;
  position: THREE.Vector3;
  previous: THREE.Vector3;
  drift: THREE.Vector3;
  seed: number;
}

/** A small fixed pool, advanced only by fixed simulation steps. */
export class WalkSparkles {
  readonly mesh: THREE.InstancedMesh;
  private glints: Glint[] = Array.from({ length: CAPACITY }, (_, seed) => ({
    age: LIFE, position: new THREE.Vector3(), previous: new THREE.Vector3(),
    drift: new THREE.Vector3(), seed,
  }));
  private accumulator = 0;
  private emitted = 0;
  private cursor = 0;
  private dummy = new THREE.Object3D();
  private color = new THREE.Color();
  private colors: THREE.Color[];

  constructor(palette: PlayableCharacterManifest["palette"]) {
    // A tiny code-native cross-shaped glint, sampled without filtering.
    const pixels = new Uint8Array(5 * 5 * 4);
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
      if (x !== 2 && y !== 2) continue;
      const i = (y * 5 + x) * 4;
      pixels.set([255, 255, 255, 255], i);
    }
    const texture = new THREE.DataTexture(pixels, 5, 5);
    texture.magFilter = texture.minFilter = THREE.NearestFilter;
    texture.needsUpdate = true;
    this.colors = [palette.primary, palette.highlight, "#ffffff"].map(c => new THREE.Color(c));
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: texture, transparent: true, depthTest: true, depthWrite: false,
        blending: THREE.AdditiveBlending, toneMapped: false,
      }), CAPACITY);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < CAPACITY; i++) this.mesh.setColorAt(i, this.colors[i % 3]);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.count = 0;
    this.mesh.renderOrder = 1;
  }

  reset() {
    for (const glint of this.glints) glint.age = LIFE;
    this.accumulator = this.emitted = this.cursor = 0;
    this.mesh.visible = false;
    this.mesh.count = 0;
  }

  step(walking: boolean, position: Vec3, velocity: Vec3) {
    for (const glint of this.glints) {
      if (glint.age >= LIFE) continue;
      glint.previous.copy(glint.position);
      glint.age += FIXED_DT;
      glint.position.addScaledVector(glint.drift, FIXED_DT);
    }
    if (!walking) { this.accumulator = 0; return; }
    this.accumulator += FIXED_DT;
    if (this.accumulator < 0.07) return;
    this.accumulator -= 0.07;
    const glint = this.glints[this.cursor++ % CAPACITY];
    const seed = ++this.emitted;
    const side = Math.sin(seed * 2.39996);
    const speed = Math.max(1, Math.hypot(velocity.x, velocity.z));
    glint.age = 0;
    glint.seed = seed;
    glint.position.set(
      position.x - velocity.x / speed * 0.5 + side * 0.45,
      position.y + 0.12 + ((seed * 0.618034) % 1) * 1.0,
      position.z - velocity.z / speed * 0.5 + Math.cos(seed * 2.39996) * 0.3,
    );
    glint.previous.copy(glint.position);
    glint.drift.set(side * 0.25, 0.4 + (seed % 3) * 0.1, -0.15);
  }

  update(camera: THREE.Camera, pixelSize: number, alpha = 1) {
    let index = 0;
    this.dummy.quaternion.copy(camera.quaternion);
    for (const glint of this.glints) {
      if (glint.age >= LIFE) continue;
      const progress = glint.age / LIFE;
      const fade = Math.sin(progress * Math.PI);
      const pulse = 0.5 + Math.sin(glint.age * 25 + glint.seed) ** 2 * 0.5;
      this.dummy.position.lerpVectors(glint.previous, glint.position, alpha);
      this.dummy.position.applyMatrix4(camera.matrixWorldInverse);
      this.dummy.position.x = Math.round(this.dummy.position.x / pixelSize) * pixelSize;
      this.dummy.position.y = Math.round(this.dummy.position.y / pixelSize) * pixelSize;
      this.dummy.position.applyMatrix4(camera.matrixWorld);
      const size = Math.max(1, Math.round((5 + glint.seed % 3) * pulse)) * pixelSize;
      this.dummy.scale.set(size, size, 1);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(index, this.dummy.matrix);
      this.color.copy(this.colors[glint.seed % 3]).multiplyScalar(fade * pulse);
      this.mesh.setColorAt(index++, this.color);
    }
    this.mesh.count = index;
    this.mesh.visible = index > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  snapshot() {
    return {
      emitted: this.emitted,
      active: this.glints.filter(p => p.age < LIFE).map(p => ({
        age: p.age, position: { x: p.position.x, y: p.position.y, z: p.position.z },
      })),
    };
  }
}
