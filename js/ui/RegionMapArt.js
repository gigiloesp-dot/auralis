import {project} from '../world/projection.js';
import {atlasPalette,atlasPaper,atlasTopography} from './WorldAtlasArt.js';
// A single, view-owned decoded raster. No global texture/bitmap cache and no
// animation loop: the scene still owns live marker updates.
export const regionMapVariant=(width,height)=>Math.abs(width/height-16/9)<=Math.abs(width/height-9/4)?'wide':'ultrawide';
// The full map uses the camera's ground axes, fitting the entire region
// without distorting angles. Applying this same transform to the baked
// texture and the vectors keeps roads, pins and player movement registered.
export function makeMapProjection(content,width,height){
 const w=content.width||1,h=content.height||1,corners=[project(0,0),project(w,0),project(w,h),project(0,h)];
 const minX=Math.min(...corners.map(p=>p.x)),maxX=Math.max(...corners.map(p=>p.x));
 const minY=Math.min(...corners.map(p=>p.y)),maxY=Math.max(...corners.map(p=>p.y));
 const scale=Math.min(Math.max(1,width-32)/(maxX-minX),Math.max(1,height-32)/(maxY-minY)),x=project(1,0),y=project(0,1);
 const tx=(width-(minX+maxX)*scale)/2,ty=(height-(minY+maxY)*scale)/2;
 const a=x.x*scale,b=x.y*scale,c=y.x*scale,d=y.y*scale;
 const point=p=>({x:a*p.x+c*p.y+tx,y:b*p.x+d*p.y+ty});
 return {a,b,c,d,tx,ty,scale,point,svg:`matrix(${a} ${b} ${c} ${d} ${tx} ${ty})`};
}
export const mapPoint=(content,point,width,height)=>makeMapProjection(content,width,height).point(point);
export class RegionMapArt{
 constructor(canvas){this.canvas=canvas;this.generation=0;this.bitmap=null;this.controller=null;this.decoded=0;this.released=0;}
 async load(content,width,height,projection=makeMapProjection(content,width,height)){
  this.release();const started=performance.now(),generation=this.generation,controller=this.controller=new AbortController();const ratio=Math.min(globalThis.devicePixelRatio||1,2,2048/width,1152/height);this.canvas.width=Math.ceil(width*ratio);this.canvas.height=Math.ceil(height*ratio);this.canvas.dataset.region=content.id;this.canvas.dataset.ready='false';
  const ctx=this.canvas.getContext?.('2d',{willReadFrequently:true}),palette=atlasPalette(content.id,content.dungeon);
  const rx=this.canvas.width/width,ry=this.canvas.height/height;
  if(ctx?.createRadialGradient)atlasPaper(ctx,this.canvas.width,this.canvas.height,palette);
  if(content.dungeon){this.canvas.dataset.ready='true';return;}
  const variant=regionMapVariant(width,height);this.canvas.dataset.variant=variant;
  try{const response=await fetch(`./assets/maps/${content.id}-${variant}.webp`,{signal:controller.signal});if(!response.ok)throw Error(`Region map art ${response.status}`);const bitmap=await createImageBitmap(await response.blob());this.decoded++;
   if(generation!==this.generation){bitmap.close();this.released++;return;}
   this.bitmap=bitmap;
   // Work at the actually visible projection size, not the source file's
   // full resolution. Recolor only this temporary offscreen terrain layer.
   let layer;
   if(ctx?.getImageData){
    layer=document.createElement('canvas');
    const sw=layer.width=Math.max(1,Math.ceil(Math.min(this.canvas.width,Math.hypot(projection.a*rx,projection.b*ry)*(content.width||1))));
    const sh=layer.height=Math.max(1,Math.ceil(Math.min(this.canvas.height,Math.hypot(projection.c*rx,projection.d*ry)*(content.height||1))));
    const terrain=layer.getContext('2d',{willReadFrequently:true});
    terrain.drawImage(bitmap,0,0,sw,sh);atlasTopography(terrain,sw,sh,palette);
   }
   const {a,b,c,d,tx,ty}=projection;ctx?.setTransform(a*rx,b*ry,c*rx,d*ry,tx*rx,ty*ry);
   ctx?.drawImage(layer||bitmap,0,0,content.width||1,content.height||1);if(layer)layer.width=layer.height=0;this.canvas.dataset.ready='true';this.canvas.dataset.loadMs=(performance.now()-started).toFixed(2);
  }catch(error){if(error.name!=='AbortError'&&generation===this.generation){this.canvas.dataset.error=error.message;console.error('Region map artwork:',error);}}
 }
 release(){this.generation++;this.controller?.abort();this.controller=null;if(this.bitmap){this.bitmap.close();this.bitmap=null;this.released++;}this.canvas.width=0;this.canvas.height=0;}
 destroy(){this.release();}
}
export {regionMapArrivals} from '../world/mapPresentation.js';
