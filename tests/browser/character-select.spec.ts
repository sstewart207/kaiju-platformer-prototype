import { test, expect, type Page } from "@playwright/test";

type SelectionState = { character:string;activeCharacter:string;level:string;screen:string;animationAtlas:string;time:number };
const state=(page:Page)=>page.evaluate(()=>window.__solargon.state() as unknown as SelectionState);
async function ready(page:Page,url="/?test&peaceful") {
  await page.goto(url);await page.waitForFunction(()=>!!window.__solargon);
  await page.evaluate(()=>window.__solargon.manual(true));
  await expect(page.getByRole("button",{name:"START",exact:true})).toBeEnabled();
}

test("character selection shows the actual sprites and their exclusive levels",async({page},info)=>{
  await page.setViewportSize({width:1920,height:1080});await ready(page);
  await expect(page.getByRole("heading",{name:"SELECT CHARACTER",exact:true})).toBeVisible();
  await expect(page.locator("#solargon-level")).toHaveText("LEVEL RUINS");
  await expect(page.locator("#graviton-level")).toHaveText("LEVEL GRAVITON'S LEVEL");
  for(const id of ["solargon","graviton"]){
    const pixels=await page.locator(`#portrait-${id}`).evaluate(el=>{
      const c=el as HTMLCanvasElement,data=c.getContext("2d")!.getImageData(0,0,c.width,c.height).data;
      let n=0;for(let i=3;i<data.length;i+=4)if(data[i]>100)n++;return n;
    });expect(pixels).toBeGreaterThan(5000);
  }
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("button",{name:"Graviton",exact:true})).toHaveAttribute("aria-pressed","true");
  // Selection is independent of the immutable, hidden course scene.
  expect((await state(page)).activeCharacter).toBe("solargon");
  await page.screenshot({path:info.outputPath("character-select.png")});
  const navigation=page.waitForURL(/character=graviton.*level=graviton/);
  await page.keyboard.press("Enter");await navigation;await page.waitForFunction(()=>!!window.__solargon);
  const playing=await state(page);expect(playing.screen).toBe("playing");expect(playing.activeCharacter).toBe("graviton");
  expect(playing.level).toBe("graviton");expect(playing.animationAtlas).toContain("graviton-movement");
  await expect(page.locator("#kill-status")).toHaveText("RELAYS 0/3");
});

for(const [character,forbidden,expected] of [["graviton","ruins","graviton"],["solargon","graviton","ruins"]] as const){
  test(`${character} cannot enter ${forbidden} through a URL or restart`,async({page})=>{
    await page.goto(`/?test&peaceful&character=${character}&level=${forbidden}&play=1`);
    await page.waitForFunction(()=>!!window.__solargon);await page.evaluate(()=>window.__solargon.manual(true));
    expect((await state(page)).level).toBe(expected);expect((await state(page)).activeCharacter).toBe(character);
    expect(new URL(page.url()).searchParams.get("level")).toBe(expected);
    await expect(page).toHaveTitle(character === "graviton" ? /GRAVITON'S LEVEL/ : /RUINS/);
    await page.keyboard.press("KeyR");
    expect((await state(page)).level).toBe(expected);expect((await state(page)).screen).toBe("playing");
    await page.keyboard.press("Escape");await page.getByRole("button",{name:"Restart course",exact:true}).click();
    expect((await state(page)).level).toBe(expected);expect((await state(page)).activeCharacter).toBe(character);
  });
}

test("returning to character selection ends the old run and starts only the new owner's course",async({page})=>{
  await page.goto("/?test&peaceful&character=graviton&play=1");await page.waitForFunction(()=>!!window.__solargon);
  await page.evaluate(()=>window.__solargon.manual(true));
  await page.keyboard.press("Escape");
  const menu=page.waitForURL(url=>!url.searchParams.has("play"));
  await page.getByRole("button",{name:"CHARACTERS",exact:true}).click();await menu;
  await page.waitForFunction(()=>!!window.__solargon);await page.evaluate(()=>window.__solargon.manual(true));
  await expect(page.getByRole("heading",{name:"SELECT CHARACTER",exact:true})).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  const start=page.waitForURL(/character=solargon/);await page.keyboard.press("Enter");await start;
  await page.waitForFunction(()=>!!window.__solargon);
  expect((await state(page)).level).toBe("ruins");expect((await state(page)).activeCharacter).toBe("solargon");
  await expect(page.locator("#kill-status")).toHaveText("KILLS 0/12");
});

test("character cards and Start fit compact screens",async({page},info)=>{
  await ready(page);
  for(const viewport of [{width:539,height:398},{width:375,height:812}]){
    await page.setViewportSize(viewport);
    for(const selector of ["#menu-title","#choose-solargon","#choose-graviton","#primary-button","#menu-footer"]){
      const box=await page.locator(selector).boundingBox();expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.x+box!.width).toBeLessThanOrEqual(viewport.width);expect(box!.y+box!.height).toBeLessThanOrEqual(viewport.height);
    }
    await page.screenshot({path:info.outputPath(`select-${viewport.width}.png`)});
  }
});
