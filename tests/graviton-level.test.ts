import test from "node:test";
import assert from "node:assert/strict";
import { Physics, FIXED_DT, RAPIER } from "../src/physics";
import { Player, FOOT_OFFSET } from "../src/player";
import {
  GRAVITON_GROUND, GRAVITON_PLATFORMS, GRAVITON_RAMPS, GRAVITON_WALLS, GRAVITON_FINISH,
  GRAVITON_SPAWN, GRAVITON_WALK_ROUTE, GRAVITON_RELAYS, RelayObjective,
} from "../src/graviton-level";

async function fixture() {
  await RAPIER.init();
  const physics=new Physics({ ground:GRAVITON_GROUND,platforms:GRAVITON_PLATFORMS,
    ramps:GRAVITON_RAMPS,walls:GRAVITON_WALLS,finish:GRAVITON_FINISH });
  const player=new Player(physics);player.reset(GRAVITON_SPAWN);physics.step();
  return {physics,player};
}

test("relays require ground contact at their own height, activate once and reset for a new run",()=>{
  const relays=new RelayObjective(),first=GRAVITON_RELAYS[0];
  const p={...first,y:first.y+FOOT_OFFSET};
  assert.equal(relays.update(p,false,1),false);
  assert.equal(relays.update({...p,y:p.y+2},true,1),false);
  assert.equal(relays.update(p,true,1),true);
  assert.equal(relays.count,1);assert.equal(relays.activatedAt[0],1);
  assert.equal(relays.update(p,true,2),false);
  GRAVITON_RELAYS.slice(1).forEach((r,i)=>relays.update({...r,y:r.y+FOOT_OFFSET},true,i+3));
  assert.equal(relays.unlocked,true);
  relays.reset();assert.equal(relays.count,0);assert.equal(relays.unlocked,false);
});

test("Graviton's broad lower route reaches all relays and the portal without jumping or leaving solid ground",async()=>{
  const {physics,player}=await fixture();const relays=new RelayObjective();let ticks=0;
  for(let i=0;i<20;i++){player.update({x:0,z:0,jumpPressed:false,jumpHeld:false});physics.step();}
  for(const point of GRAVITON_WALK_ROUTE){
    let reached=false;
    for(let i=0;i<500;i++){
      const p=player.position,dx=point.x-p.x,dz=point.z-p.z;
      if(Math.hypot(dx,dz)<.3){reached=true;break;}
      physics.updatePlatforms(0);
      // Axis-aligned commands, with no diagonal counter-steering requirement.
      const x=Math.abs(dx)>.2?Math.sign(dx):0,z=x?0:Math.sign(dz);
      player.update({x,z,jumpPressed:false,jumpHeld:false});physics.step();ticks++;
      relays.update(player.position,player.grounded,ticks*FIXED_DT);
      assert.ok(player.position.y>-.5,JSON.stringify(player.position));
    }
    assert.ok(reached,JSON.stringify({point,position:player.position}));
  }
  assert.equal(relays.unlocked,true);assert.equal(player.jumps,0);
  assert.ok(Math.abs(player.position.y-FOOT_OFFSET-GRAVITON_FINISH.y)<.08);
  physics.dispose();
});

test("the gravity lift carries an idle player upward and downward through a full cycle",async()=>{
  const {physics,player}=await fixture();
  const lift=physics.platforms.find(p=>p.spec.id==="gravity-lift")!;
  player.reset({x:38,y:.25+FOOT_OFFSET+.04,z:-5});physics.step();
  for(let i=0;i<20;i++){physics.updatePlatforms(0);player.update({x:0,z:0,jumpPressed:false,jumpHeld:false});physics.step();}
  let maximum=0;
  for(let i=1;i<=300;i++){
    physics.updatePlatforms(i*FIXED_DT);player.update({x:0,z:0,jumpPressed:false,jumpHeld:false});physics.step();
    const top=lift.body.translation().y+1.4;
    maximum=Math.max(maximum,player.position.y-FOOT_OFFSET);
    assert.ok(Math.abs(player.position.y-FOOT_OFFSET-top)<.08,JSON.stringify({i,top,position:player.position}));
    assert.ok(Math.hypot(player.position.x-38,player.position.z+5)<.01);
  }
  assert.ok(maximum>2.45);assert.ok(player.position.y-FOOT_OFFSET<.32);
  physics.dispose();
});
