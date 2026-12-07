import {project} from './projection.js';
import {bridgeDescriptors,riverX} from './chunkGeometry.js';
import {terrainSurfaceHeight} from './surface.js';

const DESERT=Object.freeze({x:12140,y:7600+440*2450/2600,angle:Math.atan2(2450,2600),width:86,kind:'bridge'});
export const oasisBridge=content=>content.id==='desert'&&!content.dungeon&&!content.arena?DESERT:null;
const layouts=new WeakMap();
const smooth=t=>t*t*(3-2*t);
const bounded=(x,a,b)=>Math.max(a,Math.min(x,b));
const clamp=t=>Math.max(0,Math.min(1,t));
export function bridgeLayout(c){
 if(layouts.has(c))return layouts.get(c);
 const crossings=c.arena?[]:bridgeDescriptors(c);
 const all=crossings.map((d,i)=>{
  const direction=angle=>{const x=Math.cos(angle),y=Math.sin(angle),sign=x<0?-1:1;return {x:x*sign,y:y*sign};};
  const approaches=[d,...(d.parallelApproaches??[])],shared=approaches.length>1;
  const vectors=approaches.map(p=>direction(p.angle)),bearing=Math.atan2(vectors.reduce((a,p)=>a+p.y,0),vectors.reduce((a,p)=>a+p.x,0));
  const ux=Math.cos(bearing),uy=Math.sin(bearing);
  const x=approaches.reduce((a,p)=>a+p.x,0)/approaches.length,y=approaches.reduce((a,p)=>a+p.y,0)/approaches.length;
  // Existing adjacent roads can merge into one raised crossing. Center its
  // deck between their lanes instead of letting one pass beside the railing.
  const transverse=Math.max(...approaches.map(p=>Math.abs((p.y-y)*ux-(p.x-x)*uy)));
  const l=Math.ceil((3*(c.river?.halfWidth??24)+25)/Math.max(.5,ux))+19;
  const deck=Math.max(29,d.width/2-2,shared?Math.ceil(transverse)+29:0);
  // A soft bend in the approaches exposes the arches in the fixed camera,
  // but remains inside the road's walkable corridor (including hero radius).
  const isolated=!crossings.some(other=>other!==d&&Math.hypot(other.x-d.x,other.y-d.y)<155);
  const bend=isolated&&!shared?bounded(Math.tan(bearing-.11)*l/Math.PI,-Math.max(0,deck-20),Math.max(0,deck-20)):0;
  return {...d,x,y,id:`${c.id}-bridge-${i}`,ux,uy,halfLength:l,halfDeck:deck,bend,peak:c.id==='ancient'?49:c.id==='north'?35:c.id==='desert'?50:37};
 });layouts.set(c,all);return all;
}
// Warp only the short raised deck. At both ends the original road stays
// connected; bridgePoint and bridgeCoordinates are exact inverses.
const deckOffset=(b,u)=>{const t=u/b.halfLength;if(Math.abs(t)>=1)return 0;return -b.bend*Math.sin(t*Math.PI)*(1-.18*t*t);};
export function bridgeCoordinates(b,x,y){
 const dx=x-b.x,dy=y-b.y,u=dx*b.ux+dy*b.uy;
 return {u,v:dy*b.ux-dx*b.uy-deckOffset(b,u)};
}
export function bridgePoint(b,u,v=0){const offset=v+deckOffset(b,u);return {x:b.x+u*b.ux-offset*b.uy,y:b.y+u*b.uy+offset*b.ux};}
export const bridgeDeckHeight=(b,u)=>b.peak*smooth(clamp(1-Math.abs(u)/b.halfLength));
export function bridgeHeight(c,x,y){
 let h=0;
 for(const b of bridgeLayout(c)){
  if(Math.abs(x-b.x)>b.halfLength+75||Math.abs(y-b.y)>b.halfLength+75)continue;
  const {u,v}=bridgeCoordinates(b,x,y);
  if(Math.abs(v)<=b.halfDeck)h=Math.max(h,bridgeDeckHeight(b,u));
 }return h;
}
// Find the foreground sheet along the camera ray, then check its exact
// warped deck footprint. Terrain does not move on disk or in physics.
export function unprojectBridgeSurface(c,flat){
 let front=null,frontZ=-Infinity;
 for(const b of bridgeLayout(c)){
  if(Math.abs(flat.x-b.x)>b.halfLength+140||Math.abs(flat.y-b.y)>b.halfLength+140)continue;
  const {u}=bridgeCoordinates(b,flat.x,flat.y),du=Math.SQRT2*(b.ux+b.uy);
  let lo=0,hi=b.peak+(c.id==='desert'?90:0);
  if(Math.abs(du)>.00001){
   const a=(-b.halfLength-u)/du,z=(b.halfLength-u)/du;
   lo=Math.max(lo,Math.min(a,z));hi=Math.min(hi,Math.max(a,z));
  }else if(Math.abs(u)>b.halfLength)continue;
  if(lo>hi)continue;
  const at=z=>({x:flat.x+Math.SQRT2*z,y:flat.y+Math.SQRT2*z});
  const f=z=>{const p=at(z);return z-bridgeDeckHeight(b,u+du*z)-terrainSurfaceHeight(c,p.x,p.y);};
  if(f(lo)>.00001||f(hi)<-.00001)continue;
  for(let i=0;i<24;i++){const m=(lo+hi)/2;if(f(m)>=0)hi=m;else lo=m;}
  const z=(lo+hi)/2,pt=at(z),q=bridgeCoordinates(b,pt.x,pt.y);
  if(z>frontZ&&Math.abs(q.v)<=b.halfDeck+.0001){frontZ=z;front=pt;}
 }return front;
}
// A walkable foot fits between the rails even with the collision radius.
export function inBridgePassage(c,x,y,radius){
 return bridgeLayout(c).some(b=>{
  if(Math.abs(x-b.x)>b.halfLength+75||Math.abs(y-b.y)>b.halfLength+75)return false;
  const {u,v}=bridgeCoordinates(b,x,y);
  return Math.abs(u)<=b.halfLength+.00001&&Math.abs(v)+radius<=b.halfDeck+.00001;
 });
}
// The forest access trail to camp 064 follows this bank rather than
// crossing the river. Give it a dry shoulder without moving the trail.
const forestShoreBend=(c,y)=>c.id==='forest'&&c.wideRiverRevision===1?smooth(clamp((320-Math.abs(y-6410))/210)):0;
// The northern camp 072 spur turns along the east shore rather than crossing.
const northShoreBend=(c,y)=>c.id==='north'&&c.wideRiverRevision===1?smooth(clamp((161-Math.abs(y-8077))/108)):0;
export const channelX=(c,y)=>oasisBridge(c)?DESERT.x+14*Math.sin((y-DESERT.y)/100):riverX(c,y)-15*forestShoreBend(c,y)-29*northShoreBend(c,y);
const riverProfiles={
 forest:{reach:610,bend:213,phase:.35},
 north:{reach:820,bend:278,phase:2.1},
 ancient:{reach:740,bend:251,phase:4.2}
};
export function channelHalfWidth(c,y){
 if(c.dungeon||c.arena)return 0;
 const base=c.river?.halfWidth??24;
 if(oasisBridge(c))return 3*base*smooth(clamp((378-Math.abs(y-DESERT.y))/190));
 if(c.river===false)return 0;
 const {reach,bend,phase}=riverProfiles[c.id]??riverProfiles.forest;
 // Broad pools and smaller variations are anchored in world coordinates;
 // they stay continuous across streamed chunks and outside crossing areas.
 const variation=.49*Math.sin(y/reach+phase)+.21*Math.sin(y/bend+phase*1.7);
 const distance=bridgeLayout(c).reduce((d,b)=>Math.min(d,Math.abs(y-b.y)),Infinity);
 // Historical position generation must keep its original collision policy.
 if(c.wideRiverRevision!==1)return base*(3-2*smooth(clamp((distance-147)/177)));
 // Preserve the approved bridge entrances and deck span; blend naturally
 // into the same wider profile between bridges and along remote banks.
 return base*(3+variation*smooth(clamp((distance-147)/228)))-8*forestShoreBend(c,y);
}
export function channelOutline(c,start=0,end=c.height,step=40,minHalf=0){
 if(c.dungeon||c.arena)return [];
 const oasis=oasisBridge(c);
 if(c.river===false&&!oasis)return [];
 if(oasis){start=Math.max(start,oasis.y-378);end=Math.min(end,oasis.y+378);}
 if(start>=end)return [];
 const bank=side=>{const points=[];for(let y=start;;y=Math.min(y+step,end)){const w=channelHalfWidth(c,y);points.push({x:channelX(c,y)+side*(w>0?Math.max(w,minHalf):0),y});if(y===end)break;}return points;};
 return [...bank(-1),...bank(1).reverse()];
}
const themes={
 forest:{bank:0x6c8460,edge:0x286763,mid:0x235b62,deep:0x22535f,stone:[0x59645b,0x3c4740,0x808979],boards:[0xb97f42,0xad713a,0xbf894a],rim:0x6d4326},
 north:{bank:0xd9eced,edge:0x70adb7,mid:0x418799,deep:0x346d89,stone:[0xaebfc6,0x627586,0xeff4f4],boards:[0xa47f65,0x92725e,0xb38b6d],rim:0x65594f},
 ancient:{bank:0x777e58,edge:0x587f66,mid:0x396866,deep:0x345766,stone:[0x7d8170,0x484f48,0xb8bba2],boards:[0x99977d,0x8e8d75,0xada88a],rim:0x646859},
 desert:{bank:0xceae70,edge:0x56b6a4,mid:0x2d9a95,deep:0x287a83,stone:[0xb79665,0x8c6b48,0xe2c697],boards:[0xd0a76b,0xba935f,0xe0b57a],rim:0x9c663e}
};

export function paintRegionalWater(g,c,chunk){
 const theme=themes[c.id]; if(!theme||c.arena||c.dungeon)return;
 const oasis=oasisBridge(c),from=Math.max(chunk.y-16,oasis?Math.floor((oasis.y-378)/8)*8:-Infinity),to=Math.min(chunk.y+chunk.height+16,oasis?Math.ceil((oasis.y+378)/8)*8:Infinity);
 const center=channelX(c,(from+to)/2);
 if(from>=to||center<chunk.x-165||center>chunk.x+chunk.width+165||c.river===false&&!oasis)return;
 // Continuous world-coordinate bands: neighbouring chunks share every seam.
 const strip=(left,right,color,alpha=1)=>{
  const points=[];for(let y=from;y<=to;y+=8)points.push({x:left(y)-chunk.x,y:y-chunk.y});
  for(let y=to;y>=from;y-=8)points.push({x:right(y)-chunk.x,y:y-chunk.y});
  g.fillStyle(color,alpha).fillPoints(points,true);
 };
 const half=y=>channelHalfWidth(c,y);
 const bank=(ratio,y)=>channelX(c,y)+ratio*half(y);
 const xLocal=(x,y)=>({x:x-chunk.x,y:y-chunk.y});
 const noise=(i,j=0)=>{const n=Math.sin(i*12.9898+j*27.173)*43758.5453;return n-Math.floor(n);};
 const wave=(ratio,y,phase)=>bank(ratio+Math.sin(y*.049+phase)*.046+Math.sin(y*.017+phase*2)*.034,y);
 const line=(points,w,color,alpha)=>g.lineStyle(w,color,alpha).strokePoints(points,false);
 // The highlighted shallows fade into deep water in many fine translucent
 // steps. The darker near bank suggests reflected trees and tall terrain.
 strip(y=>bank(-1.18,y),y=>bank(1.18,y),theme.bank,.24);
 strip(y=>bank(-1.075,y),y=>bank(1.075,y),theme.bank,.49);
 strip(y=>bank(-1,y),y=>bank(1,y),theme.edge);
 for(let i=0;i<8;i++){
  const h=i/8,left=-.965+h*.074*8,right=.973-h*.075*8;
  strip(y=>wave(left,y,.5+i*.15),y=>wave(right,y,1.2+i*.13),i<3?theme.mid:theme.deep,.26+i*.022);
 }
 strip(y=>wave(-.90,y,9),y=>wave(-.67,y,10),theme.deep,.36);
 strip(y=>wave(.76,y,8),y=>wave(.94,y,6),theme.edge,.36);
 const reflection=c.id==='north'?0xb8deea:c.id==='desert'?0xc2eac8:c.id==='ancient'?0xb7ccb0:0xaed8c2;
 strip(y=>wave(.09,y,12),y=>wave(.42,y,14),reflection,.09);
 strip(y=>wave(.18,y,13),y=>wave(.34,y,15),reflection,.055);
 const sweep=(y,r,len,k,n=5)=>Array.from({length:n},(_,j)=>{
  const t=j/(n-1),yy=y+t*len,offset=Math.sin(t*Math.PI)*k+((t-.5)*k*.8);
  return xLocal(bank(Math.max(-.99,Math.min(.99,r+offset)),yy),yy);
 });
 // Distinct layered paint glints: broken S-curves, dark creases and small
 // soft wash ellipses, generated from globally anchored world rows.
 for(let i=Math.floor((from-42)/7);i<=Math.ceil((to+42)/7);i++){
  const y=i*7+(noise(i,5)-.5)*5,w=half(y);
  if(w<6)continue;
  const r=noise(i,1)*1.78-.89,len=10+noise(i,3)*27,k=(noise(i,6)-.5)*.8;
  const tint=c.id==='north'?0xb3dfeb:c.id==='desert'?0xc1f0ce:0xaedcbd;
  const wash=xLocal(bank(r,y),y);
  g.fillStyle(i%2?theme.edge:theme.deep,.15).fillEllipse(wash.x,wash.y,Math.min(w*.37,5+noise(i,9)*18),len*.54);
  // Tapered bands read as a soft image in the surface. Dark reflectance
  // follows the wet bank; thin discontinuities catch only the high points.
  if(i%3===0){
   const side=i%2?-1:1,yy=y+3,r0=side*(.66+noise(i,3)*.255),span=side*(.065+noise(i,5)*.24);
   const upper=[xLocal(bank(r0,yy-3),yy-3),xLocal(bank(r0+span,yy-1),yy-1),xLocal(bank(r0+span*.85,yy+11),yy+11),xLocal(bank(r0,yy+7),yy+7)];
   g.fillStyle(side>0?tint:theme.deep,.08+noise(i,1)*.16).fillPoints(upper,true);
  }
  line(sweep(y,r,len,k),1.6,i%3===0?theme.deep:theme.edge,.35);
  line(sweep(y+3,r+.035,len*.86,k*.93),.8,tint,.13+noise(i,8)*.21);
  if(i%4===0)line(sweep(y+5,r+.054,len*.38,k*.8),.9,0xe3f4db,.24);
  if(i%3===0){
   const side=i%6===0?-1:1,t0=noise(i,13);
   line(sweep(y,side*.943,len*.50,-side*.061),.85,tint,.19+t0*.31);
   if(t0>.62)line(sweep(y+9,side*.914,5+t0*9,-side*.065),.65,0xeafae9,.42);
  }

 }
 // Small partially submerged stones, shore sparkle, and broken foam curls
 // around stones/abutments. They are decorative and never become obstacles.
 const stones=[];
 for(let i=Math.floor((from-25)/74);i<=Math.ceil((to+25)/74);i++){
  const y=i*74+noise(i,2)*30,side=noise(i,4)<.5?-1:1;
  if(half(y)>12)stones.push({x:bank(side*(.7+noise(i,4)*.26),y),y,size:5+noise(i,7)*8});
 }
 for(const b of bridgeLayout(c))if(Math.abs(b.y-(from+to)/2)<(to-from)/2+115){
  for(const s of [-1,1])for(const side of [-1,1]){
   const y=b.y+s*(42+(side+1)*7);stones.push({x:bank(side*.88,y),y,size:9+(side+1)});
  }
 }
 for(const {x,y,size:r} of stones){
  if(half(y)<8)continue;
  const p=(a,b)=>xLocal(x+a*r,y+b*r),top=[p(-1,.11),p(-.52,-.72),p(.21,-.85),p(.82,-.4),p(1,.32),p(.24,.56),p(-.53,.61)];
  g.fillStyle(theme.deep,.8).fillEllipse(x-chunk.x+2,y-chunk.y+2,r*2.7,r*2.1);
  line([p(-1.27,.05),p(-1.23,.54),p(-.74,.94),p(-.05,1.08),p(.57,.98),p(1.25,1.25)],1.35,0xc0ebe1,.74);
  g.fillStyle(theme.stone[1]).fillPoints(top,true);
  g.fillStyle(theme.stone[0]).fillPoints([top[0],top[1],top[2],top[3],p(.08,.03),p(-.44,.2)],true);
  line([p(-.69,-.48),p(-.43,-.65),p(.16,-.76)],1.2,theme.stone[2],.73);
  line([p(.65,.82),p(1.12,.73),p(1.31,.45),p(1.25,.17)],1,0xe5f9e3,.61);
  line([p(-.82,1.35),p(-.41,1.44),p(.18,1.37),p(.58,1.57)],.83,0xc2ece4,.56);
 }

 return true;
}
