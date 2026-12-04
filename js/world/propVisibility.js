// Hero head and body samples in world-render pixels, relative to their feet.
// Ignore the faint ground shadow and transparent canopy and arch pixels instead of fading the
// whole rectangular artwork bounds when passing through empty space.
const samples=[[0,-23],[-9,-39],[0,-39],[9,-39],[-8,-58],[0,-58],[8,-58],[0,-76]];
const masks=new WeakMap();

function makeAlphaMask(frame){
 const {cutX,cutY,cutWidth,cutHeight}=frame,image=frame.source?.image;
 if(!image||!Number.isInteger(cutWidth)||!Number.isInteger(cutHeight)||cutWidth<=0||cutHeight<=0||typeof document==='undefined')return null;
 try{
  const canvas=document.createElement('canvas');
  canvas.width=cutWidth;canvas.height=cutHeight;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)return null;
  ctx.drawImage(image,cutX,cutY,cutWidth,cutHeight,0,0,cutWidth,cutHeight);
  const rgba=ctx.getImageData(0,0,cutWidth,cutHeight).data,opaque=new Uint8Array(cutWidth*cutHeight);
  for(let i=0;i<opaque.length;i++)opaque[i]=rgba[i*4+3]>160;
  return {width:cutWidth,height:cutHeight,opaque};
 }catch{
  // If the renderer cannot read the atlas, preserve ordinary drawing and
  // collision rather than retrying the failing read every animation frame.
  return null;
 }
}

function propAlphaMask(frame){
 if(!frame||typeof frame!=='object')return null;
 if(!masks.has(frame))masks.set(frame,makeAlphaMask(frame));
 return masks.get(frame);
}

export function propCoversHero({bounds,depth,image,covered},feet,actorDepth){
 if(depth<=actorDepth||feet.x+9<bounds.x||feet.x-9>=bounds.right||
    feet.y-23<bounds.y||feet.y-76>=bounds.bottom)return false;
 if(covered)return samples.some(([dx,dy])=>covered(feet.x+dx,feet.y+dy));
 const mask=propAlphaMask(image.frame);
 if(!mask)return false;
 return samples.some(([dx,dy])=>{
  const x=Math.floor((feet.x+dx-bounds.x)*mask.width/bounds.width);
  const y=Math.floor((feet.y+dy-bounds.y)*mask.height/bounds.height);
  return x>=0&&y>=0&&x<mask.width&&y<mask.height&&mask.opaque[y*mask.width+x];
 });
}
