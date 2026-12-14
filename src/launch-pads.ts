import * as THREE from "three";
import type { Player } from "./player";
import { FOOT_OFFSET } from "./player";
import { EXTENSION_WALLS } from "./course-extension";

// At running speed the apex is about five units ahead of takeoff.
export function padLayout(cosmic: boolean) {
  if (cosmic) return [
    {x:33.7,y:.25,z:-5,dx:1,dz:0},
    {x:76,y:1.2,z:0,dx:1,dz:0},
    {x:85,y:1.2,z:4,dx:1,dz:0},
  ];
  const pads = [{x:35,y:.15,z:-5,dx:1,dz:0},{x:45,y:.15,z:5,dx:1,dz:0}];
  for (const wall of EXTENSION_WALLS) {
    if (wall.kind !== "wall") continue;
    const dz = wall.x < 260 || (wall.x>320 && wall.x<370) ? 1 : -1;
    pads.push({x:wall.x,y:1.5,z:wall.z-4*dz,dx:0,dz});
  }
  return pads;
}

export class LaunchPads {
  private pads;
  private previous = -1;
  constructor(scene: THREE.Scene, cosmic: boolean) {
    this.pads = padLayout(cosmic);
    const rim = new THREE.MeshBasicMaterial({color:cosmic ? "#73ffff" : "#ffe68b",toneMapped:false});
    const core = new THREE.MeshBasicMaterial({color:cosmic ? "#6536c8" : "#c43618"});
    for(const pad of this.pads) {
      const group = new THREE.Group();
      group.position.set(pad.x,pad.y+.046,pad.z);
      group.rotation.y = Math.atan2(pad.dx,pad.dz);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1,1,.07,12),core);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.99,.058,4,24),rim);
      ring.rotation.x = Math.PI/2;
      group.add(base,ring);
      for(const z of [-.32,.17])for(const sign of [-1,1]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(.68,.04,.16),rim);
        bar.position.set(sign*.26,.055,z);
        bar.rotation.y = sign*.57;
        group.add(bar);
      }
      scene.add(group);
    }
  }
  reset() { this.previous = -1; }
  step(player: Player) {
    const p = player.position;
    const index = this.pads.findIndex(pad=>Math.hypot(pad.x-p.x,pad.z-p.z)<.96);
    if (index < 0) this.previous = -1;
    if (index === -1 || index === this.previous || !player.grounded ||
        Math.abs(p.y-FOOT_OFFSET-this.pads[index].y) > .14) return false;
    this.previous = index;
    player.bounce(15.6);
    return true;
  }
}
