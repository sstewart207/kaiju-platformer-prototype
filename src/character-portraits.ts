import type { PlayableCharacterManifest } from "./types";

/** Reuse the actual sprite pixels and audited crop; never stretch an atlas cell. */
export function drawCharacterPortrait(canvas: HTMLCanvasElement, image: CanvasImageSource,
  manifest: PlayableCharacterManifest, direction: "right" | "left") {
  const frame = manifest.frames![direction][manifest.animations.idle.frames[0]];
  canvas.width = frame.width; canvas.height = frame.height;
  const context = canvas.getContext("2d")!;
  context.imageSmoothingEnabled = false;
  context.drawImage(image, frame.x, frame.y, frame.width, frame.height, 0, 0, frame.width, frame.height);
  // Atlas gutters differ between characters. Fit the visible silhouette equally,
  // retaining native source pixels and letting CSS perform nearest-neighbor scaling.
  const pixels = context.getImageData(0, 0, frame.width, frame.height).data;
  let left=frame.width,top=frame.height,right=0,bottom=0;
  for(let y=0;y<frame.height;y++)for(let x=0;x<frame.width;x++){
    if(pixels[(y*frame.width+x)*4+3]<100)continue;
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  const width=right-left+1,height=bottom-top+1,size=Math.ceil(Math.max(width,height)*1.2);
  canvas.width=canvas.height=size;
  context.imageSmoothingEnabled=false;
  context.drawImage(image,frame.x+left,frame.y+top,width,height,
    Math.round((size-width)/2),Math.round(size*.9-height),width,height);
}
