import { test, expect, type Page } from "@playwright/test";
import { GRAVITON_WALK_ROUTE, GRAVITON_RELAYS, gravityOrbPosition } from "../../src/graviton-level";
const advance=(page:Page,n:number)=>page.evaluate(n=>window.__solargon.advance(n),n);
const state=(page:Page)=>page.evaluate(()=>window.__solargon.state() as unknown as {
  level:string;position:{x:number;y:number;z:number};screen:string;checkpoint:number;falls:number;
  exitUnlocked:boolean;relays:{count:number;activatedAt:number[]};time:number;combat:{health:number};
});
async function boot(page:Page,peaceful=true){
  await page.setViewportSize({width:1920,height:1080});
  await page.goto(`/?test&character=graviton${peaceful?"&peaceful":""}`);await page.waitForFunction(()=>!!window.__solargon);
  await page.evaluate(()=>window.__solargon.manual(true));
  await page.getByRole("button",{name:"START",exact:true}).click();await advance(page,20);
}
test("Graviton's cosmic course completes through three relays without jumping or falling",async({page},info)=>{
  const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text());});
  await boot(page);expect((await state(page)).level).toBe("graviton");
  await expect(page.locator("#kill-status")).toHaveText("RELAYS 0/3");
  await page.screenshot({path:info.outputPath("entry.png")});
  const held=new Set<string>();
  for(const point of GRAVITON_WALK_ROUTE){
    for(let step=0;step<160;step++){
      const s=await state(page),dx=point.x-s.position.x,dz=point.z-s.position.z;
      if(s.screen==="finished")break;
      if(Math.hypot(dx,dz)<.35)break;
      const next=new Set<string>();
      if(Math.abs(dx)>.25)next.add(dx>0?"KeyD":"KeyA");else next.add(dz>0?"KeyS":"KeyW");
      for(const key of held)if(!next.has(key))await page.keyboard.up(key);
      for(const key of next)if(!held.has(key))await page.keyboard.down(key);
      held.clear();next.forEach(k=>held.add(k));await advance(page,3);
      if(step===159)throw new Error(JSON.stringify({point,state:await state(page)}));
    }
    for(const key of held)await page.keyboard.up(key);held.clear();await advance(page,1);
    if(point.x===49)await page.screenshot({path:info.outputPath("orbital-deck.png")});
    if(point.x===85&&point.z===8)await page.screenshot({path:info.outputPath("hazard-court.png")});
  }
  const completed=await state(page);expect(completed.screen).toBe("finished");expect(completed.relays.count).toBe(3);
  expect(completed.falls).toBe(0);expect(completed.exitUnlocked).toBe(true);
  await page.screenshot({path:info.outputPath("complete.png")});expect(errors).toEqual([]);
});

test("orbiting hazards damage on contact and respect the normal protection window",async({page})=>{
  await boot(page,false);
  const before=await state(page),orb=gravityOrbPosition(0,before.time+1/60);
  await page.evaluate(p=>window.__solargon.teleport(p),orb);await advance(page,1);
  expect((await state(page)).combat.health).toBe(before.combat.health-1);
  for(let i=0;i<10;i++){
    const next=gravityOrbPosition(0,(await state(page)).time+1/60);
    await page.evaluate(p=>window.__solargon.teleport(p),next);await advance(page,1);
  }
  expect((await state(page)).combat.health).toBe(before.combat.health-1);
});
test("relay progress freezes on pause, survives checkpoint recovery and clears on restart",async({page})=>{
  await boot(page);
  const relay=GRAVITON_RELAYS[0];
  await page.evaluate(r=>window.__solargon.teleport({x:r.x,y:r.y+.78,z:r.z}),relay);await advance(page,10);
  expect((await state(page)).relays.count).toBe(1);
  await page.keyboard.press("Escape");const paused=await state(page);await advance(page,80);expect(await state(page)).toEqual(paused);
  await page.getByRole("button",{name:"RESUME",exact:true}).click();
  await page.evaluate(()=>window.__solargon.teleport({x:23,y:1.03,z:1}));await advance(page,15);
  expect((await state(page)).checkpoint).toBe(0);
  await page.evaluate(()=>window.__solargon.teleport({x:23,y:-20,z:1}));await advance(page,1);
  expect((await state(page)).relays.count).toBe(1);expect((await state(page)).position.x).toBeCloseTo(23);
  await page.keyboard.press("KeyR");await advance(page,1);expect((await state(page)).relays.count).toBe(0);
});

test("choosing Graviton from the title screen starts his separate course in one Start action",async({page})=>{
  await page.goto("/?test&peaceful");await page.waitForFunction(()=>!!window.__solargon);
  await page.evaluate(()=>window.__solargon.manual(true));
  await page.getByRole("button",{name:"Graviton",exact:true}).click();
  const navigation=page.waitForURL(/character=graviton/);
  await page.getByRole("button",{name:"START",exact:true}).click();await navigation;
  await page.waitForFunction(()=>!!window.__solargon&&(window.__solargon.state() as unknown as {level:string}).level==="graviton");
  expect((await state(page)).screen).toBe("playing");
  await expect(page.locator("#kill-status")).toHaveText("RELAYS 0/3");
});
