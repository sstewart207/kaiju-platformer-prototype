import * as THREE from "three";
import type { PlayerGuard } from "./player-guard";
import type { Direction, Vec3, PlayableCharacterManifest } from "./types";

export class BlockView {
  private group = new THREE.Group();
  private fill = new THREE.MeshBasicMaterial({
    color: "#efb34e", transparent: true, opacity: 0.12,
    depthTest: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
  private edge = new THREE.LineBasicMaterial({
    color: "#ffe8ab", transparent: true, opacity: 0.8,
    depthTest: true, depthWrite: false, toneMapped: false,
  });
  constructor(scene: THREE.Scene, private palette?: PlayableCharacterManifest["palette"]) {
    if (palette) this.fill.color.set(palette.primary);
    const vertices: number[] = [], indices: number[] = [];
    const bottom: THREE.Vector3[] = [], top: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = -Math.PI / 3 + i / 24 * Math.PI * 2 / 3;
      const x = Math.cos(a) * 0.8, z = Math.sin(a) * 0.8;
      vertices.push(x, -0.24, z, x, 0.75, z);
      bottom.push(new THREE.Vector3(x, -0.24, z));
      top.push(new THREE.Vector3(x, 0.75, z));
      if (i < 24) {
        const n = i * 2;
        indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    this.group.add(new THREE.Mesh(geometry, this.fill));
    this.group.add(new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints([...bottom, ...top.reverse()]), this.edge,
    ));
    this.group.visible = false;
    scene.add(this.group);
  }
  update(guard: PlayerGuard, position: Vec3, direction: Direction) {
    this.group.visible = guard.blocking || guard.flash > 0;
    this.group.position.set(position.x, position.y, position.z);
    this.group.rotation.y = direction === "right" ? 0 : direction === "left" ? Math.PI
      : direction === "front" ? -Math.PI / 2 : Math.PI / 2;
    this.fill.opacity = guard.flash > 0 ? 0.45 : 0.12;
    this.edge.color.set(guard.flash > 0 ? (this.palette?.highlight ?? "#fffbed")
      : (this.palette?.primary ?? "#ffe8ab"));
  }
}
