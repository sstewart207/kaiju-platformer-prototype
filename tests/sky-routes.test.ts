import test from "node:test";
import assert from "node:assert/strict";
import { Physics, RAPIER } from "../src/physics";
import { Player, FOOT_OFFSET } from "../src/player";
import { PLATFORMS, SPAWN } from "../src/course";
import { GRAVITON_GROUND, GRAVITON_PLATFORMS, GRAVITON_RAMPS, GRAVITON_WALLS,
  GRAVITON_FINISH, GRAVITON_SPAWN } from "../src/graviton-level";
import { Combat } from "../src/combat";
import { stomp } from "../src/beetles";

await RAPIER.init();
const idle = {x:0,z:0,jumpHeld:false,jumpPressed:false};

for (const cosmic of [false,true]) {
  test((cosmic ? "Moon" : "Sun") + " upper trail can be jumped from spawn without dash", () => {
    const platforms = cosmic ? GRAVITON_PLATFORMS : PLATFORMS;
    const physics = new Physics(cosmic ? {ground:GRAVITON_GROUND,platforms,ramps:GRAVITON_RAMPS,
      walls:GRAVITON_WALLS,finish:GRAVITON_FINISH} : undefined);
    const player = new Player(physics);
    player.reset(cosmic ? GRAVITON_SPAWN : SPAWN);
    physics.step();
    for(let i=0;i<15;i++){player.update(idle);physics.step();}
    for (const step of platforms.filter(p=>p.thickness)) {
      let jumped = false;
      for(let i=0;i<70;i++) {
        const p=player.position, dx=step.x-p.x, dz=step.z-p.z;
        const dist=Math.hypot(dx,dz);
        const jumpPressed: boolean=!jumped && dist<5.3;
        player.update({x:dist>.6?dx/dist:0,z:dist>.6?dz/dist:0,jumpHeld:true,jumpPressed});
        jumped ||= jumpPressed;
        physics.step();
        if(jumped && player.grounded)break;
      }
      assert.ok(player.grounded && Math.abs(player.position.y-FOOT_OFFSET-step.top)<.1,
        JSON.stringify({id:step.id,p:player.position}));
    }
    physics.dispose();
  });
}

test("descending onto an enemy gives one bounce and defeats the target",()=>{
  const physics=new Physics(),player=new Player(physics);
  const enemy=new Combat(physics,{spawn:{x:0,y:.77,z:0}});
  player.reset({x:0,y:3.3,z:0});
  physics.step();
  for(let i=0;i<40;i++){
    player.update(idle); physics.step();
    if(stomp(player,enemy))break;
  }
  assert.equal(enemy.hp,0);
  assert.ok(player.velocity.y>9);
  assert.equal(stomp(player,enemy),false);
  physics.dispose();
});

import * as THREE from "three";
import { LaunchPads } from "../src/launch-pads";

test("running onto a pad vaults the gallery wall without holding jump",()=>{
  const physics=new Physics(),player=new Player(physics);
  const pads=new LaunchPads(new THREE.Scene(),false);
  player.reset({x:32,y:.95,z:-5});
  physics.step();
  let launches=0,peak=0;
  for(let i=0;i<105;i++){
    player.update({...idle,x:1});
    physics.step();
    if(pads.step(player)) launches++;
    peak=Math.max(peak,player.position.y);
  }
  assert.equal(launches,1);
  assert.ok(peak>5 && player.position.x>42 && player.grounded,JSON.stringify(player.position));
  physics.dispose();
});
