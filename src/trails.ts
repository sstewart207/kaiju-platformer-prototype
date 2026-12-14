import * as THREE from "three";
import type { PlatformSpec, Vec3 } from "./types";
import { padLayout } from "./launch-pads";
import type { ImpactAudio } from "./impact-audio";

type Gem = Vec3 & { taken: number; value: number };

export function trailLayout(platforms: PlatformSpec[], cosmic: boolean) {
  const gems: Gem[] = [];
  function line(x: number, z: number, top: number, dx: number, dz: number, count: number) {
    for (let i = 0; i < count; i++)
      gems.push({ x: x + dx*i, z: z + dz*i, y: top + .8, taken: -1, value: 1 });
  }
  for (const p of platforms) {
    if (/^(moon|sun)-/.test(p.id))
      gems.push({ x:p.x, z:p.z, y:p.top + .8, taken:-1, value:3 });
  }
  for (const pad of padLayout(cosmic)) {
    for (const distance of [2,4,6]) {
      const t=(distance+.8)/8.5;
      const y=pad.y+.8+15.6*t-13*t*t;
      gems.push({x:pad.x+pad.dx*distance, z:pad.z+pad.dz*distance,
        y, taken:-1, value:distance===4 ? 3 : 1});
    }
  }
  if (cosmic) {
    line(0,3,0,2,0,6);
    line(12,2,.25,0,-2,3);
    line(14,-2,.25,2,0,3);
    line(25,4,.25,1,1,4);
    line(28,-4,.25,2,0,4);
    line(32,7,.25,2,0,10);
    line(43,-5,2.5,2,0,3);
    line(65,7,.45,0,-2,3);
    line(75,3,1.2,0,2,4);
    line(77,9,1.2,2,0,4);
    line(95,2,1.6,2,0,8);
  } else {
    line(.5,1,0,2,0,5);
    line(11,0,.15,2,0,5);
    line(19,-2,.15,0,-2,4);
    line(33,6,.15,2,0,5);
    line(44,5,.15,0,-2,6);
    line(46,-6,.15,2,0,6);
    line(62,-7,.15,0,-2,6);
    line(65,-20,.35,2,0,6);
    line(85,-24,2.5,2,0,4);
    line(88,-12,.35,0,2,3);
    line(91,-7,.35,2,0,14);
    line(118,-24,2.5,2,0,3);
    line(140,-25,1.2,0,-2,5);
    line(151,-46,1.5,2,0,16);
    line(184,-42,1.5,2,0,23);
    line(237,60,1.5,2,0,29);
    line(303,-72,1.5,2,0,22);
    line(352,60,1.5,2,0,29);
    line(419,-42,1.5,2,0,33);
  }
  return gems;
}

export class Trails {
  readonly gems: Gem[];
  score = 0;
  chain = 0;
  private last = -10;
  private counter = document.getElementById("shards")!;
  private stones: THREE.InstancedMesh;
  private spark: THREE.InstancedMesh;
  private transform = new THREE.Object3D();
  constructor(scene: THREE.Scene, platforms: PlatformSpec[], cosmic: boolean) {
    this.gems = trailLayout(platforms, cosmic);
    const material = new THREE.MeshStandardMaterial({
      color: cosmic ? "#74ffff" : "#fff097",
      emissive: cosmic ? "#009bda" : "#e67c06",
      flatShading: true, roughness: .28, toneMapped: false,
    });
    this.stones = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), material, this.gems.length);
    this.spark = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
      new THREE.MeshBasicMaterial({color: cosmic ? "#d5ffff" : "#fff5b2", toneMapped:false}), 128);
    for (const mesh of [this.stones,this.spark]) {
      mesh.frustumCulled = false;
      mesh.count = 0;
      scene.add(mesh);
    }
    this.reset();
  }
  private bursts: Gem[] = [];
  bonus(p: Vec3, time: number) {
    this.score += 3;
    this.bursts.push({...p, taken:time, value:3});
    this.counter.textContent = "◆ " + this.score;
  }
  reset() {
    this.bursts = [];
    this.score = this.chain = 0;
    this.last = -10;
    for (const gem of this.gems) gem.taken = -1;
    this.counter.textContent = "◆ 0";
  }
  collect(p: Vec3, time: number, audio: ImpactAudio) {
    if (time - this.last > 1.6 && this.chain) {
      this.chain = 0;
      this.counter.textContent = "◆ " + this.score;
    }
    let reward = false;
    for (const g of this.gems) {
      if (g.taken >= 0 || Math.abs(p.y-g.y) > (g.value === 3 ? .75 : 1.1) ||
          Math.hypot(p.x-g.x,p.z-g.z) > (this.chain >= 5 ? 1.65 : 1)) continue;
      g.taken = this.last = time;
      this.chain++;
      this.score += g.value;
      reward ||= this.chain % 5 === 0;
      audio.pickup(this.chain);
      this.counter.textContent = "◆ " + this.score + (this.chain > 1 ? "  ×" + this.chain : "");
      this.counter.animate([{transform:"scale(1.16)"},{transform:"scale(1)"}], {duration:160});
    }
    return reward;
  }
  render(p: Vec3, time: number) {
    const t = this.transform;
    let count = 0, sparks = 0;
    this.bursts = this.bursts.filter(g => time-g.taken < .38);
    for (const g of this.bursts.length ? this.gems.concat(this.bursts) : this.gems) {
      if (Math.abs(g.x-p.x)>20 || Math.abs(g.z-p.z)>26) continue;
      const phase = time*4 + g.x*.5 + g.z*.5;
      if (g.taken < 0) {
        t.position.set(g.x,g.y+.12*Math.sin(phase),g.z);
        t.rotation.set(0,phase,0);
        t.scale.set(.28,.53,.28).multiplyScalar(g.value===3 ? 1.65 : 1);
        t.updateMatrix();
        this.stones.setMatrixAt(count++,t.matrix);
      } else {
        const age = (time-g.taken)/.38;
        if (age >= 1) continue;
        for (let j=0; j<8 && sparks < 128; j++) {
          const a = j*Math.PI/4;
          t.position.set(g.x+age*Math.cos(a),g.y+age*(1.6+Math.sin(a)),g.z);
          t.rotation.set(0,0,a);
          t.scale.set(.07,.23,.07).multiplyScalar(1-age);
          t.updateMatrix();
          this.spark.setMatrixAt(sparks++,t.matrix);
        }
      }
    }
    this.stones.count = count;
    this.spark.count = sparks;
    this.stones.instanceMatrix.needsUpdate = this.spark.instanceMatrix.needsUpdate = true;
  }
}
