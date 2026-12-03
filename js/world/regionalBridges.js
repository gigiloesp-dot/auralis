import {project} from './projection.js';
import {bridgeDescriptors,riverX,regionRoads} from './chunkGeometry.js';
import {terrainSurfaceHeight} from './surface.js';

const DESERT=Object.freeze({x:12140,y:7600+440*2450/2600,angle:Math.atan2(2450,2600),width:86,kind:'bridge'});
export const oasisBridge=content=>content.id==='desert'&&!content.dungeon&&!content.arena?DESERT:null;
const layouts=new WeakMap();
const smooth=t=>t*t*(3-2*t);
const clamp=t=>Math.max(0,Math.min(1,t));
export function bridgeLayout(c){
 if(layouts.has(c))return layouts.get(c);
 const all=(c.arena?[]:bridgeDescriptors(c)).map((d,i)=>{
  const ux=Math.cos(d.angle),uy=Math.sin(d.angle),sign=ux<0?-1:1;
  const halfLength=Math.ceil((3*(c.river?.halfWidth??24)+25)/Math.max(.5,Math.abs(ux)))+19;
  let halfDeck=Math.max(27,d.width/2-2);
  // Nearby parallel roads can share a deduplicated crossing. Cover both
  // original lanes with one visible deck; a rail must not cut the other road.
  if(c.river!==false)for(const road of regionRoads(c)){
   if(Math.min(road.from.y,road.to.y)>d.y+150||Math.max(road.from.y,road.to.y)<d.y-150)continue;
   const a=road.from.x-riverX(c,road.from.y),b=road.to.x-riverX(c,road.to.y);
   if(a*b>0)continue;const angle=Math.atan2(road.to.y-road.from.y,road.to.x-road.from.x),drift=Math.abs(Math.sin(angle-d.angle));if(drift>.2)continue;
   const t=Math.abs(a)/(Math.abs(a)+Math.abs(b)||1),x=road.from.x+(road.to.x-road.from.x)*t,y=road.from.y+(road.to.y-road.from.y)*t;
   if(Math.hypot(x-d.x,y-d.y)>=100)continue;
   const lateral=Math.abs((y-d.y)*ux-(x-d.x)*uy);
   if(lateral<1)continue; // The descriptor's own road keeps its approved deck width.
   halfDeck=Math.max(halfDeck,lateral+road.width/2+drift*halfLength+3);
  }
  return {...d,id:`${c.id}-bridge-${i}`,ux:ux*sign,uy:uy*sign,halfLength,halfDeck,peak:c.id==='ancient'?43:c.id==='north'?32:38};
 });layouts.set(c,all);return all;
}
export function bridgeCoordinates(b,x,y){
 const dx=x-b.x,dy=y-b.y;return {u:dx*b.ux+dy*b.uy,v:dy*b.ux-dx*b.uy};
}
export function bridgePoint(b,u,v=0){return {x:b.x+u*b.ux-v*b.uy,y:b.y+u*b.uy+v*b.ux};}
const heightAt=(b,u)=>b.peak*smooth(clamp(1-Math.abs(u)/b.halfLength));
export function bridgeHeight(c,x,y){
 for(const b of bridgeLayout(c)){
  if(Math.abs(x-b.x)>b.halfLength+50||Math.abs(y-b.y)>b.halfLength+50)continue;
  const {u,v}=bridgeCoordinates(b,x,y);
  if(Math.abs(v)<=b.halfDeck+1e-7)return heightAt(b,u);
 }return 0;
}
// Undo the isometric elevation along the screen ray only where it intersects
// a deck. Starting the ordinary fixed-point iteration on flat ground can miss
// a raised deck whose projection extends beyond its XY footprint.
export function unprojectBridgeSurface(c,flat){
 let front=null,frontZ=-Infinity;
 for(const b of bridgeLayout(c)){
  if(Math.abs(flat.x-b.x)>b.halfLength+115||Math.abs(flat.y-b.y)>b.halfLength+115)continue;
  const {u,v}=bridgeCoordinates(b,flat.x,flat.y),du=Math.SQRT2*(b.ux+b.uy),dv=Math.SQRT2*(b.ux-b.uy);
  let lo=0,hi=b.peak+(c.id==='desert'?90:0);
  for(const [at,slope,extent] of [[u,du,b.halfLength],[v,dv,b.halfDeck]]){
   if(Math.abs(slope)<.00001){if(Math.abs(at)>extent)hi=-1;continue;}
   const a=(-extent-at)/slope,e=(extent-at)/slope;lo=Math.max(lo,Math.min(a,e));hi=Math.min(hi,Math.max(a,e));
  }
  if(lo>hi)continue;
  const at=z=>({x:flat.x+Math.SQRT2*z,y:flat.y+Math.SQRT2*z});
  const f=z=>{const p=at(z);return z-heightAt(b,u+du*z)-terrainSurfaceHeight(c,p.x,p.y);};
  if(f(lo)>.00001||f(hi)<-.00001)continue;
  for(let i=0;i<24;i++){const m=(lo+hi)/2;if(f(m)>=0)hi=m;else lo=m;}
  const z=(lo+hi)/2;if(z>frontZ){frontZ=z;front=at(z);}
 }return front;
}
export function inBridgePassage(c,x,y,radius){
 return bridgeLayout(c).some(b=>{
  if(Math.abs(x-b.x)>b.halfLength+50||Math.abs(y-b.y)>b.halfLength+50)return false;
  const {u,v}=bridgeCoordinates(b,x,y);
  return Math.abs(u)<=b.halfLength+1e-7&&Math.abs(v)+radius<=b.halfDeck+1e-7;
 });
}
export function bridgeRailBlocked(c,x,y,radius){
 return !inBridgePassage(c,x,y,radius)&&bridgeLayout(c).some(b=>{
  if(Math.abs(x-b.x)>b.halfLength+50||Math.abs(y-b.y)>b.halfLength+50)return false;
  const {u,v}=bridgeCoordinates(b,x,y);
  return Math.abs(u)<b.halfLength-12&&Math.abs(Math.abs(v)-b.halfDeck)<radius+2;
 });
}
export const channelX=(c,y)=>oasisBridge(c)?DESERT.x+14*Math.sin((y-DESERT.y)/100):riverX(c,y);
export function channelHalfWidth(c,y){
 if(c.dungeon||c.arena)return 0;
 const base=c.river?.halfWidth??24;
 if(oasisBridge(c))return 3*base*smooth(clamp((378-Math.abs(y-DESERT.y))/190));
 if(c.river===false)return 0;
 const distance=bridgeLayout(c).reduce((d,b)=>Math.min(d,Math.abs(y-b.y)),Infinity);
 return base*(3-2*smooth(clamp((distance-147)/177)));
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
 // Two transparent shore washes soften the wet rim; subordinate translucent
 // ribbons meander across the channel bottom rather than reading as stripes.
 strip(y=>bank(-1.22,y),y=>bank(1.22,y),theme.bank,.24);
 strip(y=>bank(-1.11,y),y=>bank(1.11,y),theme.bank,.57);
 strip(y=>bank(-1,y),y=>bank(1,y),theme.edge);
 strip(y=>wave(-.90,y,1),y=>wave(.91,y,3),theme.mid,.9);
 strip(y=>wave(-.57,y,3),y=>wave(.68,y,4),theme.deep,.65);
 strip(y=>wave(-.42,y,5),y=>wave(.39,y,6),theme.deep,.63);
 strip(y=>wave(-.32,y,2),y=>wave(-.18,y,3),theme.edge,.15);
 strip(y=>wave(.43,y,7),y=>wave(.54,y,4),theme.edge,.23);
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
  g.fillStyle(i%2?theme.edge:theme.deep,.19).fillEllipse(wash.x,wash.y,Math.min(w*.37,5+noise(i,9)*18),len*.54);
  line(sweep(y,r,len,k),2.3,i%3===0?theme.deep:theme.edge,.51);
  line(sweep(y+3,r+.035,len*.86,k*.93),.9,tint,.19+noise(i,8)*.26);
  if(i%3===0)line(sweep(y+5,r+.054,len*.38,k*.8),.9,0xe3f4db,.38);
  if(i%4===0){
   const side=i%8===0?-1:1;
   line(sweep(y,side*.94,len*.72,-side*.1),1.2,tint,.38);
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

export function paintRegionalBridge(scene,content,bridge){
 const theme=themes[content.id];
 const ground=scene.add.graphics().setName(bridge.id+'-deck').setDepth(-98900),objects=[ground];
 // This animated glint has one graphics/tween budget per loaded bridge.
 // Static ripples and foam are baked to the ground texture; unloading the
 // bridge also terminates its tween.
 if(scene.tweens){
  const water=scene.add.graphics().setName(bridge.id+'-current').setDepth(-99400);
  for(let i=0;i<20;i++){
   const sign=i%2?1:-1,y=bridge.y+sign*(67+Math.floor(i/2)*14),half=channelHalfWidth(content,y);
   if(half<10)continue;
   const x=channelX(content,y)+Math.sin(i*17)*half*.72,r=project(x,y,content.height);
   r.y-=terrainSurfaceHeight(content,x,y);
   water.lineStyle(i%3===0?1.5:1,i%3===0?0xcbece0:0xa2c9c4,.48)
    .beginPath().moveTo(r.x,r.y).lineTo(r.x-5,r.y+2).lineTo(r.x-9,r.y+3).strokePath();
  }
  const tween=scene.tweens.add({targets:water,x:-5,y:2,alpha:.45,duration:1900,yoyo:true,repeat:-1,ease:'Sine.easeInOut'});
  water.once('destroy',()=>tween.stop());objects.push(water);
 }
 const yLift=u=>heightAt(bridge,u),length=bridge.halfLength;
 const flat=(u,v,z=0)=>{const p=bridgePoint(bridge,u,v),r=project(p.x,p.y,content.height);return {x:r.x,y:r.y-z-terrainSurfaceHeight(content,p.x,p.y)};};
 const p=(u,v,offset=0)=>flat(u,v,yLift(u)+offset);
 const fill=(g,points,color,alpha=1)=>g.fillStyle(color,alpha).fillPoints(points,true);
 const path=(g,points,width,color,alpha=1)=>g.lineStyle(width,color,alpha).strokePoints(points,false);
 for(const u of [-length*.68,length*.68]){
  // Four silhouette layers make the abutments read as rounded stacked stone.
  fill(ground,[flat(u-17,-49),flat(u+17,-49),flat(u+20,50),flat(u-20,50)],0x233d30,.42);
  fill(ground,[flat(u-13,-47,9),flat(u+16,-47,9),flat(u+18,47,9),flat(u-16,47,9)],theme.stone[0]);
  fill(ground,[flat(u-16,47,9),flat(u+18,47,9),flat(u+20,50),flat(u-20,50)],theme.stone[1]);
  for(let v=-42;v<46;v+=11){
   const q=flat(u+4,v,9);ground.fillStyle(v%3?theme.stone[2]:theme.stone[1]).fillEllipse(q.x,q.y,11,4);
   const accent=content.id==='forest'||content.id==='ancient'?0x758a45:content.id==='north'?0xf0fbfa:0xd9b478;
   const o=flat(u+9,v+2,10);ground.fillStyle(accent,.82).fillEllipse(o.x,o.y,8,2.6);
  }
 }
 const timber=content.id==='forest',snow=content.id==='north',ancient=content.id==='ancient',span=timber||content.id==='desert'?1:snow?2:3;
 // Multiple stone arches for the older crossings, oversized sandstone
 // voussoirs in the desert, and a single exposed oak bow in the forest.
 const archFloor=u=>{
  const n=clamp((u+length)/(length*2)),within=(n*span)%1;
  return Math.max(0,Math.sin(within*Math.PI))**.61*(timber?29:snow?19:ancient?23:33);
 };
 const d=bridge.halfDeck;
 for(let u=-length,i=0;u<length;u+=6,i++){
  const e=Math.min(u+6,length);
  for(const v of [-d,d]){
   const f=t=>flat(t,v,Math.min(yLift(t)-4,archFloor(t)));
   fill(ground,[p(u,v),p(e,v),f(e),f(u)],timber?0x805231:theme.stone[1]);
   if(i%2===0)path(ground,[p(u,v,-3),f(u)],1,theme.stone[2],.54);
   path(ground,[f(u),f(e)],1.8,timber?0xc39561:theme.stone[0],.92);
  }
  fill(ground,[p(u,-d),p(e,-d),p(e,d),p(u,d)],theme.boards[i%3]);
  path(ground,[p(u,-d),p(u,d)],1.2,timber?0x57351f:theme.stone[1],.72);
  for(const v of [-29,7,30])if(Math.abs(v)<d){
   const grain=timber?Math.sin(i*8)*3:i%2?3:-4,a=p(u+.9,v+grain),b=p(e-.5,v+grain);
   path(ground,[a,b],timber?.8:1,timber?0xf4c877:theme.stone[2],.48);
  }
  if(snow&&i%3!==1)for(const v of [-d+3,d-3])path(ground,[p(u+.2,v),p(e,v)],2.3,0xe1f6fc,.73);
  if(ancient&&i%7===1)for(const v of [-d+4,d-4]){const a=p(u+.4,v),b=p(e,v+Math.sin(i)*4);path(ground,[a,b],2.7,0x82934d,.75);}
 }
 // Near/far rail is physically consistent with the world depth key per bay.
 const near=bridge.ux-bridge.uy>=0?1:-1;
 for(let u=14-length,i=0;u<length-14;u+=13,i++){
  const end=Math.min(u+13,length-14),mid=(u+end)/2;
  for(const side of [-near,near]){
   const v=side*bridge.halfDeck,t=bridgePoint(bridge,mid,v),depth=t.x+t.y+(yLift(mid)+terrainSurfaceHeight(content,t.x,t.y))*Math.SQRT1_2;
   const g=scene.add.graphics().setName(bridge.id+(side===near?'-near-':'-far-')+i).setDepth(depth);objects.push(g);
   if(timber||snow){
    for(const z of [8,17]){
     path(g,[p(u,v,z),p(end,v,z)],4,0x5a371e);
     path(g,[p(u,v,z+1),p(end,v,z+1)],2,side===near?0xd4a164:0xaa7646);
    }
    if(snow)path(g,[p(u,v,8),p(end,v,17)],2.7,0x91694c);
    if(i%2===0||end===length-14){for(const x of i%2===0?[u]:[end]){
     path(g,[p(x,v),p(x,v,21)],5,0x714626);path(g,[p(x,v,2),p(x,v,21)],2,0xc99558);
     if(snow&&i%6===0){const lamp=p(x,v,24);g.fillStyle(0xffc15d,.25).fillEllipse(lamp.x,lamp.y,17,15);g.fillStyle(0xffcb71,1).fillEllipse(lamp.x,lamp.y,5,7);}
    }}
   }else{
    fill(g,[p(u,v),p(end,v),p(end,v,11),p(u,v,11)],theme.stone[1]);
    path(g,[p(u,v,11),p(end,v,11)],4,theme.stone[0]);
    path(g,[p(u,v,13),p(end,v,13)],1.4,theme.stone[2],.7);
    if(i%2===0){path(g,[p(u,v),p(u,v,16)],7,theme.stone[0]);path(g,[p(u,v,16),p(u+.5,v,16)],5,theme.stone[2]);}
   }
  }
 }
 return objects;
}
