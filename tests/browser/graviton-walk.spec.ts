import { test, expect } from "@playwright/test";

test.use({ viewport: { width: 1920, height: 1080 }, video: { mode: "on", size: { width: 1920, height: 1080 } } });
test("both visible clawed feet alternate lift and support through the rendered gait", async ({ page }, info) => {
  const errors: string[]=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto("/tests/fixtures/graviton-walk.html");
  await page.waitForFunction(()=> (window as unknown as {walkCheckReady:boolean}).walkCheckReady);
  const samples: number[][]=[];
  for(const time of [0.12,0.36]) {
    const feet=await page.evaluate(time=>(window as unknown as {
      walkCheck:{sample:(t:number)=>{direction:string;points:{x:number;y:number}[]}[]}
    }).walkCheck.sample(time),time);
    const png=(await page.screenshot({path:info.outputPath(`gait-${time}.png`)})).toString("base64");
    samples.push(await page.evaluate(async ({png,feet})=>{
      const image=new Image();image.src=`data:image/png;base64,${png}`;await image.decode();
      const canvas=document.createElement("canvas");canvas.width=1920;canvas.height=1080;
      const ctx=canvas.getContext("2d")!;ctx.drawImage(image,0,0);
      const data=ctx.getImageData(0,0,1920,1080).data;
      return feet.flatMap(({points})=>points.map(({x,y})=>{
        let lowest=-1;
        for(let sy=y-70;sy<y+8;sy++) for(let sx=x-15;sx<x+16;sx++) {
          const i=(sy*1920+sx)*4,r=data[i],g=data[i+1],b=data[i+2];
          if(b>140 && b>r*1.12 && g>55)lowest=Math.max(lowest,sy);
        }
        return lowest;
      }));
    },{png,feet}));
  }
  for(let direction=0;direction<4;direction++){
    const a=direction*2,b=a+1;
    expect(samples[0][a]).toBeGreaterThan(450);
    expect(samples[1][b]).toBeGreaterThan(450);
    expect(samples[1][a]-samples[0][a],`direction ${direction}, foot 1 lift`).toBeGreaterThan(15);
    expect(samples[0][b]-samples[1][b],`direction ${direction}, foot 2 lift`).toBeGreaterThan(15);
  }
  await page.evaluate(()=>(window as unknown as {walkCheck:{play:()=>void}}).walkCheck.play());
  await page.waitForTimeout(1600);
  expect(errors).toEqual([]);
});
