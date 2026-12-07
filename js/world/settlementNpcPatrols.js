import {isVipMerchant} from '../npc/settlementVipMerchants.js';
import {CHUNK_SIZE,cityGeometryReach,describeChunk,riverBlocked} from './chunkGeometry.js';
import {blocksPoint} from '../combat/geometry.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const screenGap=(a,b)=>Math.hypot((a.x-b.x-a.y+b.y)*Math.SQRT1_2,(a.x-b.x+a.y-b.y)*Math.SQRT1_2*.5);
const hash=id=>{let v=2166136261;for(const c of id)v=Math.imul(v^c.charCodeAt(0),16777619);return v>>>0;};
const xyp=(p,angle,dist)=>({x:p.x+Math.cos(angle)*dist,y:p.y+Math.sin(angle)*dist});
const directions=(n,seed)=>Array.from({length:n},(_,i)=>(i+seed)*Math.PI*2/n);
const fixedIds=new Set(['mira','aldric','forest-daily','north-daily','ancient-daily','desert-daily','desert-guide','torvin','orion']);
const circuits=new Set(['elia','bram','ysra','nyx']);
export const npcPatrolLocked=npc=>npc.fixedSettlementShop===true||fixedIds.has(npc.id)||(npc.roles||[npc.role]).some(r=>r==='teleporter'||r==='storage');
function inside(town,p,margin=4){return distance(town.spawn||town,p)<town.safeRadius-margin;}
const cache=new WeakMap(),layoutCache=new WeakMap();
export function settlementNpcLayoutContent(content){
 if(!content.npcLayoutAnchors)return content;
 if(!layoutCache.has(content))layoutCache.set(content,{...content,npcs:content.npcLayoutAnchors,npcLayoutAnchors:undefined});
 return layoutCache.get(content);
}

// Absolute positions remain presentation-only: collision and quest/save
// generation continue to use original authored NPC anchors.
export function npcWalkableChecker(c,radius=9){
 const chunks=new Map(),sample=(cx,cy)=>{const k=cx+','+cy;if(!chunks.has(k))chunks.set(k,describeChunk(c,cx,cy).obstacles);return chunks.get(k);};
 return p=>{
  const reach=c.id==='forest'?400:cityGeometryReach(c,p.x,p.y)||130;
  if(p.x<radius||p.y<radius||p.x>c.width-radius||p.y>c.height-radius||riverBlocked(c,p.x,p.y,radius))return false;
  for(let cy=Math.max(0,Math.floor((p.y-reach)/CHUNK_SIZE));cy<=Math.min(Math.floor((c.height-1)/CHUNK_SIZE),Math.floor((p.y+reach)/CHUNK_SIZE));cy++)
   for(let cx=Math.max(0,Math.floor((p.x-reach)/CHUNK_SIZE));cx<=Math.min(Math.floor((c.width-1)/CHUNK_SIZE),Math.floor((p.x+reach)/CHUNK_SIZE));cx++)
    if(sample(cx,cy).some(o=>blocksPoint(o,p.x,p.y,radius)))return false;
  return true;
 };
}
export function npcLineClear(from,to,clear){
 const count=Math.max(1,Math.ceil(distance(from,to)/5));
 for(let i=0;i<=count;i++){const f=i/count;if(!clear({x:from.x+(to.x-from.x)*f,y:from.y+(to.y-from.y)*f}))return false;}
 return true;
}
function settlementCircuit(area,post,clear){
 const start=Math.atan2(post.y-area.y,post.x-area.x);
 const circles=Array.from({length:8},(_,i)=>[122,137,107,152,92,167,182,197,77].map(r=>xyp(area,start+i*Math.PI/4,r)).filter(clear));
 const joining=(a,b)=>{
  if(npcLineClear(a,b,clear))return [a,b];
  const d=distance(a,b);if(d>165||d<1)return null;
  for(const off of [16,-16,28,-28,42,-42]){
   const p={x:(a.x+b.x)*.5+(a.y-b.y)*off/d,y:(a.y+b.y)*.5+(b.x-a.x)*off/d};
   if(npcLineClear(a,p,clear)&&npcLineClear(p,b,clear))return [a,p,b];
  }
  return null;
 };
 for(const startPoint of circles[0]){
  const lead=joining(post,startPoint);if(!lead)continue;
  let visits=new Map([[startPoint,[startPoint]]]);
  for(const row of circles.slice(1)){
   const next=new Map();
   for(const at of row)for(const [prior,steps] of visits){
    const link=joining(prior,at);if(link){next.set(at,[...steps,...link.slice(1)]);break;}
   }
   visits=next;if(!visits.size)break;
  }
  for(const [prior,steps] of visits){
   const closed=joining(prior,startPoint);if(closed)return [...lead,...steps.slice(1),...closed.slice(1),...lead.slice(0,-1).reverse()];
  }
 }
 return null;
}
function buildPlan(c){
 const result=new Map(),npcs=(c.npcs||[]).filter(npc=>!isVipMerchant(npc)),towns=c.towns||[];
 for(const npc of c.npcs||[])if(isVipMerchant(npc))result.set(npc.id,{kind:'stand',points:[npc],phase:0,speed:0});
 if(c.dungeon||c.arena||!npcs.length||!towns.length)return result;
 const walkable=npcWalkableChecker(c);
 for(const town of towns){
  const area=town.spawn||town;
  const residents=npcs.filter(n=>n.townId===town.id).slice().sort((a,b)=>Number(npcPatrolLocked(b))-Number(npcPatrolLocked(a))||a.id.localeCompare(b.id));
  if((c.riverhavenCitadel||c.brastok||c.eldoras||c.sarvel)&&town.id===c.capital?.townId){
   for(const n of residents)result.set(n.id,{kind:'stand',points:[n],phase:0,speed:0});
   continue;
  }
  const posts=new Map();
  for(const n of residents){
   if(npcPatrolLocked(n)){posts.set(n.id,n);continue;}
   const near=residents.filter(p=>p.id!==n.id).map(p=>posts.get(p.id)||p);
   const roll=hash(n.id),gap=p=>Math.min(98,...near.map(q=>screenGap(p,q)));
   const isCapital=town.id===c.capital?.townId,reach=isCapital?[20,40,65,90,120]:[10,20,30,40];
   const dirs=directions(12,roll%12),candidates=[n,...reach.flatMap(d=>dirs.map(a=>xyp(n,a,d)))];
   let best=n,bestScore=-Infinity;
   for(const p of candidates){
    if(!inside(town,p)||!walkable(p))continue;
    const score=gap(p)-distance(n,p)*(isCapital?.26:.39);
    if(score>bestScore){bestScore=score;best=p;}
   }
   posts.set(n.id,best);
  }
  for(const n of residents){
   const post=posts.get(n.id)||n,roll=hash(n.id),near=[...posts].filter(([id])=>id!==n.id).map(([,p])=>p);
   if(npcPatrolLocked(n)||roll%5===0&&!circuits.has(n.id)){result.set(n.id,{kind:'stand',points:[post],phase:0,speed:0});continue;}
   const clear=p=>inside(town,p)&&walkable(p)&&near.every(q=>screenGap(p,q)>=16);
   let points=null,kind='stand';
   if(circuits.has(n.id)&&clear(post)){
    points=settlementCircuit(area,post,clear);if(points)kind='town-loop';
    // A compact circuit by this resident's own plot is the fallback where
    // settlement buildings interrupt a larger lap around the roads.
    if(!points)for(const radius of [55,47,38,30]){
     for(const a of directions(8,roll%8)){
      const center=xyp(post,a,radius),ring=[post,...directions(8,0).slice(1).map(d=>xyp(center,a+Math.PI+d,radius)),post];
      if(ring.slice(1).every((p,i)=>npcLineClear(ring[i],p,clear))){points=ring;kind='loop';break;}
     }
     if(points)break;
    }
   }
   if(!points&&clear(post)){
    // Prefer a noticeably longer walk where the street permits it, but never
    // force it through another resident, a wall or out of the protected area.
    pacing:for(const reach of [48+roll%9,44,37,29,24])for(const a of directions(16,roll%16)){
     const end=xyp(post,a,reach);
     if(npcLineClear(post,end,clear)){points=[post,end,post];kind='pace';break pacing;}
    }
   }
   result.set(n.id,{kind,points:points||[post],phase:(roll%7000)*.001,speed:kind==='loop'||kind==='town-loop'?22:13});
  }
 }
 return result;
}
export function settlementNpcPatrols(content){
 if(!cache.has(content)){
  const plan=buildPlan(content),layout=settlementNpcLayoutContent(content);
  if(layout!==content){
   const original=settlementNpcPatrols(layout);
   for(const n of content.npcs)if(n.roles?.length===1&&n.roles[0]==='resident'&&original.has(n.id))plan.set(n.id,original.get(n.id));
  }
  cache.set(content,plan);
 }
 return cache.get(content);
}
export function npcPatrolPose(npc,plan,now){
 if(!plan||plan.kind==='stand'||!plan.speed){const p=plan?.points[0]||npc;return {x:p.x,y:p.y,vx:0,vy:0};}
 const points=plan.points,stop=plan.kind==='pace'?1.1:0;
 const times=plan.times??=(points.slice(1).map((b,i)=>distance(points[i],b)/plan.speed+stop));
 const period=plan.period??=times.reduce((a,b)=>a+b,0);
 let time=((Math.max(0,now)/1000+plan.phase)%period+period)%period;
 for(let i=0;i<times.length;i++){
  if(time>times[i]){time-=times[i];continue;}
  const a=points[i],b=points[i+1],travel=times[i]-stop,t=Math.min(1,time/Math.max(.001,travel));
  return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,vx:t<1?b.x-a.x:0,vy:t<1?b.y-a.y:0};
 }
 return {x:points[0].x,y:points[0].y,vx:0,vy:0};
}
