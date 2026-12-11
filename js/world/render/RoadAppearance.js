import {bridgeCoordinates,bridgeLayout} from '../regionalBridges.js';
import {regionRoads} from '../chunkGeometry.js';
import {appendRoadFillet,isTrail,paintedRoadPlan,roadDisplayWidth} from './RoadCurves.js';
export {isTrail,roadDisplayWidth} from './RoadCurves.js';

export const ROAD_ART_KEY='auralis-approved-road-materials';
export const ROAD_ART_URL='./assets/terrain/roads-approved.webp';
export const ROAD_STYLES=Object.freeze({
 forest:Object.freeze({row:0,road:'B',trail:'B',scale:[.85,.64],edge:['#806b4e','#797445']}),
 north:Object.freeze({row:1,road:'B',trail:'B',scale:[.91,.73],edge:['#c9d9e8','#dce9f2']}),
 ancient:Object.freeze({row:2,road:'B',trail:'A',scale:[1.02,.71],edge:['#777254','#93916e']}),
 desert:Object.freeze({row:3,road:'B',trail:'A',scale:[1.04,.83],edge:['#c7995d','#d5a467']})
});
const clamp=n=>Math.max(0,Math.min(1,n));
const smooth=n=>{const t=clamp(n);return t*t*(3-2*t);};
const ripple=(x,y)=>Math.sin((x+y*2)/21)*1.8+Math.sin((x*3-y)/71)*1.3;

// Only the paint narrows to meet an existing deck. Traversability, bridge
// geometry, routes, camp placements and deterministic decoration are unchanged.
export function roadRadiusAt(road,x,y,bridges=[]){
 const base=roadDisplayWidth(road)/2;
 let r=base;
 for(const b of bridges){
  const reach=b.halfLength+108;
  if(Math.abs(x-b.x)>reach+b.halfDeck||Math.abs(y-b.y)>reach+b.halfDeck)continue;
  const {u,v}=bridgeCoordinates(b,x,y),d=Math.abs(u),across=Math.abs(v);
  if(d>reach||across>b.halfDeck+base*.45)continue;
  const blend=smooth((reach-d)/108)*smooth((b.halfDeck+base*.45-across)/Math.max(9,base*.71));
  const mouth=Math.min(base,Math.max(base*.50,b.halfDeck-4-across));
  r=Math.min(r,base+(mouth-base)*blend);
 }
 return Math.max(2,r+ripple(x,y));
}

const materials=new WeakMap();
function material(image,style,part){
 let pool=materials.get(image);
 if(!pool)materials.set(image,pool=new Map());
 const key=style.row*2+part;
 if(!pool.has(key)){
  const tile=document.createElement('canvas'),size=Math.round(256*style.scale[part]);
  // The atlas stores unbent trail strips square. Restore their aspect so
  // their cobbles remain irregular stones rather than horizontal streaks.
  tile.width=part?Math.round(size*.41):size;tile.height=size;
  tile.getContext('2d').drawImage(image,part*256,style.row*256,256,256,0,0,tile.width,tile.height);
  pool.set(key,tile);
 }
 return pool.get(key);
}
let mask;
function maskContext(chunk){
 mask??=document.createElement('canvas');
 if(mask.width!==chunk.width||mask.height!==chunk.height){mask.width=chunk.width;mask.height=chunk.height;}
 return mask.getContext('2d');
}

// Tessellate only the part near this chunk, using the same sample indices
// on both sides of a streaming seam. Every layer is a union, not one outline
// per segment, so T junctions and acute bends cannot acquire a dark crossbar.
function roadShape(path,road,chunk,extra,bridges){
 const a=road.from,b=road.to,dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
 if(len<.01)return;
 const nx=-dy/len,ny=dx/len,pad=roadDisplayWidth(road)/2+18;
 let lo=0,hi=1;
 for(const [p,v,min,max] of [[a.x,dx,chunk.x-pad,chunk.x+chunk.width+pad],[a.y,dy,chunk.y-pad,chunk.y+chunk.height+pad]]){
  if(v===0){if(p<min||p>max)return;continue;}
  const t0=(min-p)/v,t1=(max-p)/v;
  lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));
 }
 if(lo>hi)return;
 const n=Math.max(1,Math.ceil(len/9)),i0=Math.max(0,Math.floor(lo*n)),i1=Math.min(n,Math.ceil(hi*n));
 const edge=(i,side)=>{
  const t=i/n,x=a.x+dx*t,y=a.y+dy*t,r=Math.max(1,roadRadiusAt(road,x,y,bridges)+extra);
  return [x-chunk.x+nx*r*side,y-chunk.y+ny*r*side];
 };
 path.moveTo(...edge(i0,-1));
 for(let i=i0+1;i<=i1;i++)path.lineTo(...edge(i,-1));
 for(let i=i1;i>=i0;i--)path.lineTo(...edge(i,1));
 path.closePath();
 for(const p of [{...a,show:i0===0},{...b,show:i1===n}]){
  if(!p.show)continue;
  const r=Math.max(1,roadRadiusAt(road,p.x,p.y,bridges)+extra),x=p.x-chunk.x,y=p.y-chunk.y;
  path.moveTo(x+r,y);path.arc(x,y,r,0,Math.PI*2);path.closePath();
 }
}
export function paintApprovedRoads(ctx,scene,content,chunk,roads){
 const style=ROAD_STYLES[content.id];
 if(!style||!roads?.length||!scene.textures.exists(ROAD_ART_KEY))return false;
 const image=scene.textures.get(ROAD_ART_KEY).getSourceImage();
 if(!image||image.width!==512||image.height!==1024)return false;
 const bridges=bridgeLayout(content),scratch=maskContext(chunk),painted=paintedRoadPlan(regionRoads(content),roads,chunk);
 // Lay the narrower trail first. At the join it dissolves under the
 // feathered shoulder of the road rather than covering its paving.
 for(const part of [1,0]){
  const list=painted.filter(({road})=>Number(!!isTrail(road))===part);if(!list.length)continue;
  const pattern=scratch.createPattern(material(image,style,part),'repeat');
  pattern.setTransform(new DOMMatrix().translate(-chunk.x,-chunk.y));
  for(const [extra,opacity,brush] of [[6,.25,style.edge[part]],[2.5,.58,pattern],[-1.2,1,pattern]]){
   const path=new Path2D();for(const {road,fillets,filletOnly} of list){
    if(!filletOnly)roadShape(path,road,chunk,extra,bridges);
    for(const f of fillets)appendRoadFillet(path,f,chunk,extra);
   }
   scratch.clearRect(0,0,chunk.width,chunk.height);scratch.fillStyle='#fff';scratch.fill(path);
   scratch.globalCompositeOperation='source-in';scratch.fillStyle=brush;scratch.fillRect(0,0,chunk.width,chunk.height);
   scratch.globalCompositeOperation='source-over';ctx.save();ctx.globalAlpha=opacity;ctx.drawImage(mask,0,0);ctx.restore();
  }
 }
 if(content.brastok||content.eldoras||content.sarvel){
  const prefix=content.brastok?'brastok-':content.eldoras?'eldoras-':'sarvel-';
  const cityRoads=painted.filter(({road})=>road.id?.startsWith(prefix)&&road.id!==prefix+'approach');
  if(cityRoads.length){
   const path=new Path2D();
   for(const {road,fillets,filletOnly} of cityRoads){
    if(!filletOnly)roadShape(path,road,chunk,-2,bridges);
    for(const fillet of fillets)appendRoadFillet(path,fillet,chunk,-2);
   }
   ctx.save();ctx.fillStyle=content.eldoras?'rgba(147,154,140,.43)':content.sarvel?'rgba(243,212,153,.44)':'rgba(137,101,70,.24)';ctx.fill(path);ctx.restore();
  }
 }
 return true;
}
