import * as THREE from "three";
import { Combat, type PlayerVitals } from "./combat";
import type { Physics } from "./physics";
import type { Player } from "./player";
import type { Vec3 } from "./types";

export function stomp(player: Player, enemy: Combat) {
  const p = player.position, e = enemy.position;
  if (enemy.hp <= 0 || player.velocity.y >= 0 || p.y-e.y < 1 ||
      p.y-e.y > 1.55 || Math.hypot(p.x-e.x,p.z-e.z) >= .84) return false;
  enemy.hit(2);
  player.bounce();
  return true;
}

// Shells sweep across a lane on a fixed rhythm. Their sensor is shared with
// the existing swipe, fireball and beam hit tests.
export class Beetle {
  readonly target: Combat;
  private group = new THREE.Group();
  private shell = new THREE.Group();
  private wings: THREE.Mesh[] = [];
  private defeated = false;
  constructor(scene: THREE.Scene, physics: Physics, private home: Vec3, cosmic: boolean) {
    this.target = new Combat(physics, {spawn:home});
    const armor = new THREE.MeshStandardMaterial({color:cosmic ? "#ff4389" : "#fe533f",
      emissive:"#6e101d", flatShading:true});
    const dark = new THREE.MeshStandardMaterial({color:"#282037", flatShading:true});
    const glow = new THREE.MeshBasicMaterial({color:cosmic ? "#72ffff" : "#fff499"});
    const ball = new THREE.IcosahedronGeometry(1,1);
    const body = new THREE.Mesh(ball, dark);
    body.scale.set(.64,.53,.55);
    this.shell.add(body);
    for (const side of [-1,1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(.12,.21,.08), glow);
      eye.position.set(side*.16,.01,.53);
      eye.rotation.z = side*.28;
      const wing = new THREE.Mesh(ball,armor);
      wing.position.set(side*.38,.16,-.05);
      wing.scale.set(.41,.49,.58);
      wing.castShadow = true;
      this.wings.push(wing);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(.14,.55,5), glow);
      horn.position.set(side*.37,.69,-.06);
      horn.rotation.z = -side*.54;
      this.shell.add(wing,horn,eye);
    }
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(.64,16),
      new THREE.MeshBasicMaterial({color:"#150b2a", transparent:true, opacity:.65,depthWrite:false}));
    shadow.rotation.x = -Math.PI/2;
    shadow.position.y = -.73;
    this.group.add(this.shell,shadow);
    scene.add(this.group);
    this.reset();
  }
  reset() {
    this.target.reset();
    this.target.hp = 1;
    this.defeated = false;
    this.group.visible = true;
  }
  step(player: Player, vitals: PlayerVitals, time: number) {
    if (this.defeated) return false;
    const e = this.target.position, p = player.position;
    const phase = time*2.3 + this.home.x;
    this.target.body.setNextKinematicTranslation({...this.home, z:this.home.z+Math.sin(phase)*1.7});
    const distance = Math.hypot(p.x-e.x,p.z-e.z);
    if (this.target.hp && !stomp(player,this.target) && Math.abs(p.y-e.y)<.98) {
      if (player.dashing && distance < .97) this.target.hit();
      else if (distance < .8) vitals.damage({x:p.x-e.x,y:0,z:p.z-e.z});
    }
    this.defeated = this.target.hp <= 0;
    return this.defeated;
  }
  render(time: number) {
    this.group.visible = !this.defeated;
    const p = this.target.position;
    this.group.position.set(p.x,p.y,p.z);
    this.shell.position.y = .12*Math.sin(time*7);
    this.shell.rotation.z = .12*Math.cos(time*4);
    this.wings.forEach((wing,i)=>wing.rotation.z=(i?1:-1)*(.45+.23*Math.sin(time*15)));
  }
}

export function patrols(cosmic: boolean) {
  const points = cosmic ?
    [[5,.78,4],[18,1.03,4],[38,1.03,7],[68,1.23,4],[101,2.38,2]] :
    [[5,.78,2],[34,.93,4],[55,.93,-5],[104,1.13,-7],[141,1.98,-23],
     [168,2.28,-42],[213,2.28,-42],[232,2.28,3],[300,2.28,-17],
     [329,2.28,-72],[348,2.28,20],[380,2.28,60],[414,2.28,16],[449,2.28,-42]];
  return points.map(([x,y,z])=>({x,y,z}));
}
