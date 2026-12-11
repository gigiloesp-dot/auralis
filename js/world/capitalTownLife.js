import {ELDORAS_AMBIENT,eldorasPoint} from './eldorasTown.js';
import {SARVEL_LOCALS,sarvelPoint} from './sarvelTown.js';
import {brastokPoint} from './brastokTown.js';
import {isVipMerchant} from '../npc/settlementVipMerchants.js';
import {CAPITAL_LOCATIONS} from './capitalLocations.js';
import {npcWalkableChecker,npcLineClear,settlementNpcPatrols,settlementNpcLayoutContent} from './settlementNpcPatrols.js';
import {CHUNK_SIZE} from './chunkGeometry.js';

// Ambient actors are presentation-only. They never reserve map geometry,
// intercept talk, appear in save data, or become quest targets.
const appearances={
 forest:['elia','bram','sella','ronan','tera'],
 north:['ysra','gunnar','torvin','nyx','elia'],
 ancient:['aster','nyx','bram','tera','ronan'],
 desert:['sella','torvin','tera','nyx','aster']
};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const screenGap=(a,b)=>Math.hypot((a.x-b.x-a.y+b.y)*Math.SQRT1_2,(a.x-b.x+a.y-b.y)*Math.SQRT1_2*.5);
const polar=(p,angle,r)=>({x:p.x+Math.cos(angle)*r,y:p.y+Math.sin(angle)*r});
const directions=n=>Array.from({length:n},(_,i)=>i*Math.PI*2/n);
const cache=new WeakMap();
const empty={residents:[],routes:new Map(),chunks:new Map(),moving:0,total:0};
const phases={forest:.2,north:.6,ancient:1.04,desert:1.61};

// One safe lap actually encircles the occupied castle lot. Find a connected
// corridor around its footprint rather than sending anyone through the keep.
function castleLap(center,phase,clear){
 const layers=directions(14).map(angle=>[117,133,152,174,197,225,249,277].map(r=>polar(center,phase+angle,r)).filter(clear));
 for(const origin of layers[0]){
  let trails=new Map([[origin,[origin]]]);
  for(const layer of layers.slice(1)){
   const next=new Map();
   for(const p of layer){
    const from=[...trails.keys()].sort((a,b)=>distance(a,p)-distance(b,p)).find(a=>distance(a,p)<147&&npcLineClear(a,p,clear));
    if(from)next.set(p,[...trails.get(from),p]);
   }
   trails=next;if(!trails.size)break;
  }
  for(const [end,points] of trails)if(npcLineClear(end,origin,clear))return [...points,origin];
 }
 return null;
}
function buildCitadel(content){
 const north=!!content.brastok,city=content.brastok||content.eldoras||content.sarvel||content.riverhavenCitadel,walkable=npcWalkableChecker(content),local=([x,y])=>north?brastokPoint(city,x,y):content.eldoras?eldorasPoint(city,x,y):content.sarvel?sarvelPoint(city,x,y):{x:city.x+x,y:city.y+y};
 const residents=[],routes=new Map(),chunks=new Map();
 for(const [role,id,raw] of (content.eldoras?ELDORAS_AMBIENT:content.sarvel?SARVEL_LOCALS:north?[
  ['guard','torvin',[[-368,249]]],['guard','orion',[[-285,243]]],
  ['pace','sella',[[215,-328],[153,-336],[215,-328]]],
  ['pace','elia',[[215,71],[240,41],[215,71]]]
 ]:[
  // Put the guards in opposite quarters rather than lining both up
  // with the weapon shop when the plaza is seen from the bridge.
  // The upper armored resident now has a named quest post at the same spot.
  ['guard','orion',[[420,279]]],
  ['pace','tera',[[64,-104],[129,-94],[64,-104]]],
  ['pace','sella',[[92,203],[166,203],[92,203]]],
  ['pace','elia',[[-200,-65],[-215,-127],[-200,-65]]]
 ])){
  const points=raw.map(local);
  if(!points.every(walkable)||!points.slice(1).every((p,i)=>npcLineClear(points[i],p,walkable)))continue;
  const npc={...points[0],id:(north?'brastok':content.eldoras?'eldoras':content.sarvel?'sarvel':'riverhaven-citadel')+'-local-'+residents.length,appearanceId:id,region:content.id,townId:content.capital.townId,roles:['resident'],role:'resident',ambient:true,citadelResident:true};
  residents.push(npc);routes.set(npc.id,{kind:role==='pace'?'pace':'stand',points,phase:residents.length/3,speed:role==='pace'?17:0});
  const k=Math.floor(npc.x/CHUNK_SIZE)+','+Math.floor(npc.y/CHUNK_SIZE);
  if(!chunks.has(k))chunks.set(k,[]);chunks.get(k).push(npc);
 }
 const walkers=[...routes.values()].filter(r=>r.speed).length;
 return {residents,routes,chunks,walkers,moving:walkers,total:residents.length+(content.npcs||[]).filter(n=>n.townId===content.capital.townId).length,castleLoop:false};
}
function build(content){
 if(content.riverhavenCitadel||content.brastok||content.eldoras||content.sarvel)return buildCitadel(content);
 const city=content.capital,spec=CAPITAL_LOCATIONS[content.id],phase=phases[content.id];
 if(!city||!spec||content.dungeon||content.arena)return empty;
 const keep=content.capitalProps?.find(p=>p.decoration.id===city.townId+'-capital-castle')?.decoration;
 if(!keep)return empty;
 const originals=(content.npcs||[]).filter(n=>n.townId===city.townId),named=settlementNpcPatrols(content);
 const posts=originals.map(n=>named.get(n.id)?.points[0]||n);
 const walkable=npcWalkableChecker(content),bounds=p=>Math.max(Math.abs(p.x-city.x),Math.abs(p.y-city.y));
 const baseClear=p=>bounds(p)<470&&walkable(p)&&distance(p,city)>47;
 const residents=[],routes=new Map(),chunks=new Map();
 const movingNamed=originals.filter(n=>named.get(n.id)?.kind!=='stand'&&named.get(n.id)?.speed>0).length;
 // Keep a third of the previous ambient budget, including the two
 // conversation spots. Named residents and their routes are not part of it.
 const budgetNamed=originals.filter(n=>!isVipMerchant(n)).length;
 const previousWalkers=Math.max(3,Math.round((.6*(budgetNamed+2)-movingNamed)/.4));
 const residentLimit=Math.round((previousWalkers+2)/3);
 const add=(point,kind,points,speed,offset=0,facingAt)=>{
  const i=residents.length,appearanceId=appearances[content.id][i%appearances[content.id].length];
  const npc={id:city.townId+'-local-'+i,townId:city.townId,region:content.id,...point,ambient:true,appearanceId,...(facingAt?{facingAt}:{}),role:'resident',roles:['resident']};
  residents.push(npc);routes.set(npc.id,{kind,points,speed,phase:offset});
  const k=Math.floor(npc.x/CHUNK_SIZE)+','+Math.floor(npc.y/CHUNK_SIZE);
  if(!chunks.has(k))chunks.set(k,[]);chunks.get(k).push(npc);
 };
 const clear=p=>baseClear(p)&&posts.every(n=>screenGap(p,n)>19);
 // Quiet pair off the main approach, visible early but leaving the gate and
 // the road center clear. Sustained eye-lines distinguish a chat from two posts.
 const toward=spec.approach[0],entry=Math.atan2(toward.y-city.y,toward.x-city.x);
 let pair;
 chooseChat:for(const dist of [405,358,308,252,205])for(const side of [-1,1])for(const off of [73,98,126]){
  const mid=polar(polar(city,entry,dist),entry+side*Math.PI/2,off);
  for(const a of directions(8)){
   const a0=polar(mid,a,27),a1=polar(mid,a+Math.PI,27);
   if(clear(a0)&&clear(a1)&&screenGap(a0,a1)>29){pair=[a0,a1];break chooseChat;}
  }
 }
 if(pair&&residentLimit>=3){
  add(pair[0],'chat',[pair[0]],0,0,pair[1]);
  add(pair[1],'chat',[pair[1]],0,0,pair[0]);
 }
 const unobstructed=p=>clear(p)&&residents.filter(n=>n.facingAt).every(n=>screenGap(p,n)>23);
 let walkers=0;
 const lap=castleLap(keep,phase,unobstructed);
 if(lap){
  add(lap[0],'castle-loop',lap,22);walkers++;
 }
 // Spread passers-by through several rings of streets. Each path is
 // checked against scenery and existing posts, never against painted pixels.
 const sectors=directions(18),spread=sectors.map((_,i)=>sectors[(i*7)%sectors.length]);
 const seeds=[276,342,398,215,145].flatMap(r=>spread.map(a=>polar(city,a+phase,r)));
 for(const point of seeds){
  if(residents.length>=residentLimit)break;
  const diverse=p=>unobstructed(p)&&residents.every(n=>screenGap(p,n)>34);
  if(!diverse(point)||residents.some(n=>screenGap(point,n)<52))continue;
  const a=Math.atan2(point.y-city.y,point.x-city.x)+Math.PI/2;
  let end;
  outer:for(const reach of [88,75,63,52])for(const off of [0,.45,-.45,1.05,-1.05,Math.PI,2.1,-2.1]){
   const q=polar(point,a+off,reach);
   if(npcLineClear(point,q,diverse)){end=q;break outer;}
  }
  if(end){add(point,'pace',[point,end,point],15+walkers%4,walkers%5);walkers++;}
 }
 return {residents,routes,chunks,moving:movingNamed+walkers,total:originals.length+residents.length,walkers,castleLoop:!!lap};
}
export function capitalTownLife(content){
 const key=content.capitalProps;
 if(!key)return empty;
 if(!cache.has(key)){
  // Service relocation must not change the crowd budget or regenerate its routes.
  cache.set(key,build(settlementNpcLayoutContent(content)));
 }
 return cache.get(key);
}
