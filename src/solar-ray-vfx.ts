import * as THREE from "three";
import { ATTACK, type PlayerAttacks } from "./player-attacks";
import { placeRibbon } from "./pixel-fx";

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// World-length sampling keeps the ripples small instead of stretching an image.
const beamFragment = `
  varying vec2 vUv;
  uniform float age, length, energy, flash;
  void main() {
    float x = floor(vUv.x * length * 60.0) / 60.0;
    float y = floor((vUv.y - 0.5) * 60.0) / 60.0;
    float taper = mix(0.48, 1.0, smoothstep(0.0, 0.8, vUv.x));
    float wave = (sin(x * 8.0 - age * 39.0) + sin(x * 17.0 + age * 53.0)) * 0.012;
    float d = abs(y - wave * taper) / taper;
    float pulse = 0.94 + 0.06 * sin(x * 13.0 - age * 66.0);
    float halo = pow(max(0.0, 1.0 - d * 2.0), 2.5);
    float gold = 1.0 - smoothstep(0.13 * pulse, 0.23 * pulse, d);
    float core = 1.0 - smoothstep(0.055 * pulse, 0.085 * pulse, d);
    float filament = (1.0 - smoothstep(0.008, 0.018, abs(d - 0.12 - wave))) * 0.35;
    vec3 color = mix(vec3(1.0, 0.30, 0.025), vec3(1.0, 0.77, 0.10), gold);
    color = mix(color, vec3(1.0, 0.99, 0.91), max(core, filament));
    float alpha = max(halo * 0.48, max(gold * 0.93, core));
    // Both ends remain inside the simulation's clipped segment.
    alpha *= smoothstep(0.0, 0.035, vUv.x * length);
    gl_FragColor = vec4(mix(color, vec3(1.0, 0.98, 0.8), flash * 0.3), alpha * energy);
  }
`;

const flareFragment = `
  varying vec2 vUv;
  uniform float age, energy, rays;
  void main() {
    vec2 p = floor((vUv - 0.5) * 48.0) / 24.0;
    float radius = length(p);
    float angle = atan(p.y, p.x);
    float spokes = pow(abs(cos(angle * 4.0 + age * 3.0)), 18.0);
    float halo = pow(max(0.0, 1.0 - radius), 3.0);
    float star = max(0.0, 1.0 - radius / (0.22 + spokes * 0.63)) * rays;
    float ring = (1.0 - smoothstep(0.025, 0.065,
      abs(radius - (0.70 - 0.10 * sin(age * 18.0))))) * (1.0 - rays) * 0.35;
    float core = 1.0 - smoothstep(0.04, 0.23, radius);
    vec3 color = mix(vec3(1.0, 0.38, 0.035), vec3(1.0, 0.85, 0.32), halo);
    color = mix(color, vec3(1.0, 1.0, 0.94), core);
    gl_FragColor = vec4(color, max(max(halo, star), ring) * energy);
  }
`;

function material(fragmentShader: string, additive = false) {
  return new THREE.ShaderMaterial({
    vertexShader, fragmentShader,
    uniforms: {
      age: { value: 0 }, length: { value: 0 }, energy: { value: 0 },
      flash: { value: 0 }, rays: { value: 1 },
    },
    transparent: true, depthWrite: false, depthTest: true,
    side: THREE.DoubleSide, toneMapped: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}

/** Pooled, simulation-clock VFX. No textures, postprocessing or per-frame spawns. */
export class SolarRayVfx {
  readonly beam: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private mouth = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material(flareFragment, true));
  private tip = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material(flareFragment, true));
  private aura = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material(flareFragment, true));
  private light = new THREE.PointLight("#ffbf43", 0, 5, 2);
  private particles = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      color: "#ffcb42", transparent: true, opacity: 0.95,
      depthWrite: false, toneMapped: false,
    }), 28,
  );
  private socket = new THREE.Vector3();
  private endpoint = new THREE.Vector3();
  private right = new THREE.Vector3();
  private up = new THREE.Vector3();
  private dummy = new THREE.Object3D();
  private launchFlash = 0;
  private charge = 0;

  constructor(scene: THREE.Scene) {
    const geometry = new THREE.PlaneGeometry(1, 1);
    geometry.translate(0.5, 0, 0);
    this.beam = new THREE.Mesh(geometry, material(beamFragment));
    this.aura.material.uniforms.rays.value = 0;
    this.particles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Instances move away from their initial origin; never use that stale bound.
    this.particles.frustumCulled = false;
    for (const mesh of [this.beam, this.mouth, this.tip, this.aura, this.particles]) {
      mesh.visible = false;
      mesh.renderOrder = 1;
    }
    // Keep the light in the scene at zero intensity to avoid shader recompiles.
    scene.add(this.beam, this.mouth, this.tip, this.aura, this.particles, this.light);
  }

  update(attack: PlayerAttacks, camera: THREE.Camera) {
    const charging = attack.solarPhase === "charge";
    const firing = attack.beamActive;
    const recovering = attack.solarPhase === "recover";
    const clear = attack.beamClearance > 0.01;
    const length = attack.solarVisualLength;
    this.charge = charging ? Math.min(1, attack.age / ATTACK.solarCharge) : 0;
    this.launchFlash = firing ? Math.max(0, 1 - attack.solarFireAge / 0.10) ** 2 : 0;
    const fade = recovering ? Math.max(0, 1 - attack.solarRecoveryProgress * 3.4) : 1;
    const thickness = ATTACK.solarHalfHeight * 2 * attack.solarWidthScale;
    this.socket.set(
      attack.origin.x + attack.direction.x * attack.solarMuzzle,
      attack.origin.y + (charging ? 0.4 : 0),
      attack.origin.z + attack.direction.z * attack.solarMuzzle,
    );
    this.endpoint.copy(this.socket).addScaledVector(
      this.dummy.position.set(attack.direction.x, 0, attack.direction.z),
      Math.max(0, length - Math.min(0.08, length / 2)),
    );
    this.right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    this.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    this.beam.visible = length > 0.01;
    placeRibbon(this.beam, this.socket, attack.direction, length, thickness * 2.4, camera);
    this.beam.material.uniforms.age.value = attack.solarFireAge;
    this.beam.material.uniforms.length.value = length;
    this.beam.material.uniforms.energy.value = fade;
    this.beam.material.uniforms.flash.value = this.launchFlash;

    this.mouth.visible = clear && (charging || firing || (recovering && fade > 0));
    this.mouth.position.copy(this.socket);
    this.mouth.quaternion.copy(camera.quaternion);
    this.mouth.scale.setScalar(Math.min(
      charging ? 0.35 + this.charge * 0.7 : 0.8 + this.launchFlash * 1.25,
      attack.beamClearance * 1.6,
    ));
    this.mouth.material.uniforms.age.value = attack.age;
    this.mouth.material.uniforms.energy.value = charging
      ? 0.25 + this.charge * 0.8 : fade * (0.8 + this.launchFlash);

    this.tip.visible = firing && length > 0.12;
    this.tip.position.copy(this.endpoint);
    this.tip.quaternion.copy(camera.quaternion);
    this.tip.scale.setScalar(Math.min(length * 0.8, 0.95 + Math.sin(attack.solarFireAge * 48) * 0.10));
    this.tip.material.uniforms.age.value = attack.solarFireAge * 2;
    this.tip.material.uniforms.energy.value = 0.95;

    this.aura.visible = charging || (firing && this.launchFlash > 0);
    this.aura.position.set(attack.origin.x, attack.origin.y - 0.1, attack.origin.z);
    this.aura.quaternion.copy(camera.quaternion);
    this.aura.material.uniforms.age.value = attack.age;
    const pulse = Math.sin(attack.age * 39) * 0.5 + 0.5;
    this.aura.scale.setScalar(2.2 + this.charge * 0.5 + pulse * 0.12);
    this.aura.material.uniforms.energy.value = charging
      ? this.charge * (0.24 + pulse * 0.14) : this.launchFlash * 0.45;

    this.particles.visible = clear && (charging || (firing && length > 0.12));
    this.particles.count = charging ? 12 + Math.floor(this.charge * 16) : 28;
    if (this.particles.visible) {
      this.dummy.quaternion.copy(camera.quaternion);
      for (let i = 0; i < this.particles.count; i++) {
        const seed = i * 0.61803398875;
        const t = (attack.age * (charging ? 2.8 : 4.5) + seed) % 1;
        const angle = i * 2.39996 + (charging ? t * 0.7 : 0);
        // Charging motes converge; sparks at the front/mouth scatter out.
        const radius = charging ? (1 - t) ** 1.5 * (1.1 + (i % 4) * 0.22) : t * 0.65;
        this.dummy.position.copy(charging || i < 6 ? this.socket : this.endpoint);
        this.dummy.position.addScaledVector(this.right, Math.cos(angle) * radius);
        this.dummy.position.addScaledVector(this.up, Math.sin(angle) * radius - (charging ? 0 : t * t * 0.18));
        if (!charging) {
          const along = (this.dummy.position.x - this.socket.x) * attack.direction.x
            + (this.dummy.position.z - this.socket.z) * attack.direction.z;
          const clipped = THREE.MathUtils.clamp(along, 0, length) - along;
          this.dummy.position.x += attack.direction.x * clipped;
          this.dummy.position.z += attack.direction.z * clipped;
        }
        const size = charging ? 0.05 + t * 0.06 : 0.075 * (1 - t);
        this.dummy.scale.set(size, size * (charging ? 1.5 : 1), 1);
        this.dummy.updateMatrix();
        this.particles.setMatrixAt(i, this.dummy.matrix);
      }
      this.particles.instanceMatrix.needsUpdate = true;
    }

    this.light.position.copy(this.socket);
    if (firing) this.light.position.lerp(this.endpoint, 0.4);
    this.light.distance = firing ? Math.min(6, length + 1) : 3;
    this.light.intensity = clear
      ? charging ? this.charge * 1.4 : firing ? 4 + this.launchFlash * 7 : 0
      : 0;
  }

  snapshot() {
    return {
      rayVisible: this.beam.visible,
      rayLength: this.beam.scale.x,
      rayThickness: this.beam.scale.y / 2.4,
      muzzleVisible: this.mouth.visible,
      solarRenderer: "procedural",
      chargeProgress: this.charge,
      chargeParticles: this.particles.visible && this.charge > 0 ? this.particles.count : 0,
      impactFlareVisible: this.tip.visible,
      launchFlash: this.launchFlash,
      solarLight: this.light.intensity,
    };
  }
}
