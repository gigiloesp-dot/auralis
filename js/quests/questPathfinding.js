import {BUILDING_CHUNK_REACH} from '../world/buildingFootprints.js';
import {blocksPoint} from '../combat/geometry.js';
import {CHUNK_SIZE,describeChunk,distanceToSegment,dungeonFloorContains,regionRoads,riverBlocked} from '../world/chunkGeometry.js';
import {bridgeLayout,bridgePoint,channelX} from '../world/regionalBridges.js';

// Navigation reads the same deterministic footprint geometry as ChunkWorld,
// including offscreen chunks. Never ask the streamed renderer to load a map.
const RADIUS=12,GRID=28,JOIN=62,ROAD_COST=.54,MAX_SEARCH=26000;
const OFFSETS=[[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[-1,-1],[1,-1]];
const point=(x,y)=>({x,y});
const between=(a,b,t)=>point(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const bucket=(x,y,size)=>Math.floor(x/size)+':'+Math.floor(y/size);
const clock=()=>globalThis.performance?.now()??Date.now();
function cacheSet(map,key,value,size){if(map.size>=size)map.delete(map.keys().next().value);map.set(key,value);return value;}

export function questCollisionProbe(content){
 const chunks=new Map(), samples=new Map(),reach=content.dungeon?60:content.id==='forest'&&content.climateRevision?BUILDING_CHUNK_REACH:120;
 const obstacles=(cx,cy)=>{const key=cx+':'+cy;return chunks.get(key)??cacheSet(chunks,key,describeChunk(content,cx,cy).obstacles,96);};
 const exact=({x,y})=>{
  if(x<RADIUS||y<RADIUS||x>content.width-RADIUS||y>content.height-RADIUS||!Number.isFinite(x)||!Number.isFinite(y))return false;
  if(content.dungeon&&!dungeonFloorContains(content,x,y,RADIUS+1)||riverBlocked(content,x,y,RADIUS+1))return false;
  const span=reach+RADIUS,lastX=Math.ceil(content.width/CHUNK_SIZE)-1,lastY=Math.ceil(content.height/CHUNK_SIZE)-1;
  for(let cy=Math.max(0,Math.floor((y-span)/CHUNK_SIZE));cy<=Math.min(lastY,Math.floor((y+span)/CHUNK_SIZE));cy++)for(let cx=Math.max(0,Math.floor((x-span)/CHUNK_SIZE));cx<=Math.min(lastX,Math.floor((x+span)/CHUNK_SIZE));cx++)if(obstacles(cx,cy).some(o=>blocksPoint(o,x,y,RADIUS+1)))return false;
  return true;
 };
 const clearPoint=p=>{
  // Do not quantize an answer across either side of a collision boundary.
  const key=p.x+':'+p.y;return samples.get(key)??cacheSet(samples,key,exact(p),18000);
 };
 const clear=(a,b)=>{
  const length=distance(a,b),steps=Math.max(1,Math.ceil(length/6));
  for(let i=1;i<=steps;i++)if(!clearPoint(i===steps?b:between(a,b,i/steps)))return false;
  return true;
 };
 return {clear,clearPoint};
}

class MinQueue{
 constructor(){this.items=[];}
 get size(){return this.items.length;}
 push(value){const a=this.items;let i=a.length;a.push(value);while(i){const parent=(i-1)>>1;if(a[parent].f<=value.f)break;a[i]=a[parent];i=parent;}a[i]=value;}
 pop(){const a=this.items,first=a[0],last=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let j=i*2+1;if(j+1<a.length&&a[j+1].f<a[j].f)j++;if(a[j].f>=last.f)break;a[i]=a[j];i=j;}a[i]=last;}return first;}
}
function put(map,key,item){const list=map.get(key);if(list)list.push(item);else map.set(key,[item]);}
function nearby(map,p,size,r){
 const list=[];
 for(let iy=Math.floor((p.y-r)/size);iy<=Math.floor((p.y+r)/size);iy++)for(let ix=Math.floor((p.x-r)/size);ix<=Math.floor((p.x+r)/size);ix++)for(const item of map.get(ix+':'+iy)||[])list.push(item);
 return list;
}
class RoadIndex{
 constructor(content){this.content=content;this.sampleBins=new Map();this.laneBins=new Map();this.vertices=new Map();this.ready=false;}
 *build(){
  if(this.ready)return;
  // Include all actual authored surfaces; linear samples also connect at
  // true crossings and nearby walkable road junctions, not over the river.
  const r=[...regionRoads(this.content)];
  for(const bridge of bridgeLayout(this.content)){
   const points=Array.from({length:7},(_,i)=>bridgePoint(bridge,(i/3-1)*bridge.halfLength));
   for(let i=1;i<points.length;i++)r.push({from:points[i-1],to:points[i],width:2*bridge.halfDeck});
  }
  for(const {from,to,width} of r){
   const pad=width/2;
   // Long diagonals should occupy local buckets only, not their full box.
   const count=Math.max(1,Math.ceil(distance(from,to)/45));
   let prev=null;
   for(let i=0;i<=count;i++){
    const p=between(from,to,i/count),key=Math.round(p.x*100)+':'+Math.round(p.y*100);
    let node=this.vertices.get(key);
    if(!node){node={...p,key:'r'+key,road:true,links:new Set()};this.vertices.set(key,node);put(this.sampleBins,bucket(p.x,p.y,JOIN),node);}
    if(prev&&prev!==node){
     prev.links.add(node);node.links.add(prev);const lane={from:prev,to:node,pad};
     for(let iy=Math.floor((Math.min(prev.y,node.y)-pad)/JOIN);iy<=Math.floor((Math.max(prev.y,node.y)+pad)/JOIN);iy++)for(let ix=Math.floor((Math.min(prev.x,node.x)-pad)/JOIN);ix<=Math.floor((Math.max(prev.x,node.x)+pad)/JOIN);ix++)put(this.laneBins,ix+':'+iy,lane);
    }
    prev=node;
   }
   yield;
  }
  this.ready=true;
 }
 nodesNear(p,r=JOIN,n=8){
  return nearby(this.sampleBins,p,JOIN,r).filter(q=>q!==p&&distance(p,q)<r).sort((a,b)=>distance(a,p)-distance(b,p)).slice(0,n);
 }
 onRoad(p){return (this.laneBins.get(bucket(p.x,p.y,JOIN))||[]).some(l=>distanceToSegment(p,l.from,l.to)<=l.pad);}
}

function* search(probe,ways,from,target,{preferRoads=true,maxSearch=MAX_SEARCH,segmentLongRoutes=false,previewSteps=false}={}){
 const safeGoalRadius=Math.min(32,Math.max(3,(target.radius||32)-2));
 // A short, freely walkable connection is preferable to a meaningless
 // detour to the road and back (including inside dungeons).
 if(distance(from,target)<=170&&probe.clear(from,target))return [target];
 if(!ways.ready)yield* ways.build();
 const grid=new Map(),heap=new MinQueue(),records=new Map(),open=new Map();
 const hasRoads=preferRoads&&ways.vertices.size>0;
 const gx=p=>Math.round((p.x-from.x)/GRID),gy=p=>Math.round((p.y-from.y)/GRID);
 const node=(i,j)=>{const key=i+':'+j;if(!grid.has(key))grid.set(key,{...point(from.x+i*GRID,from.y+j*GRID),key,i,j});return grid.get(key);};
 const start=node(0,0);
 const c=ways.content,river=c.river!==false&&!c.dungeon&&!c.arena&&c.id!=='desert',crossings=river?bridgeLayout(c):[];
 const bank=q=>Math.sign(q.x-channelX(c,q.y)),targetBank=river?bank(target):0;
 const remaining=q=>{
  const direct=distance(q,target);
  if(!crossings.length||!targetBank||bank(q)===targetBank)return direct;
  return Math.min(...crossings.map(b=>distance(q,b)+distance(b,target)));
 };
 const priority=q=>Math.max(0,remaining(q)-safeGoalRadius)*(hasRoads?.78:1);
 const startingDistance=remaining(start);
 const connect=(record,q,cost)=>{
  const g=record.g+cost;
  if(g>=(records.get(q.key)?.g??Infinity)||!probe.clear(record.node,q))return;
  const next={node:q,g,f:g+priority(q),previous:record};
  records.set(q.key,next);open.set(q.key,next);heap.push(next);
 };
 const initial={node:start,g:0,f:priority(start),previous:null};records.set(start.key,initial);open.set(start.key,initial);heap.push(initial);
 const path=(p,tail)=>{const result=tail?[tail]:[];for(let r=p;r?.previous;r=r.previous)result.push(r.node);return result.reverse();};
 const roadEdge=(a,b)=>hasRoads&&ways.onRoad(a)&&ways.onRoad(b)&&ways.onRoad(between(a,b,.5));
 let visited=0,best=null;
 while(heap.size&&visited<maxSearch){
  const cur=heap.pop(),p=cur.node;if(open.get(p.key)!==cur)continue;
  open.delete(p.key);visited++;
  const rem=distance(p,target);
  if(rem<=94&&probe.clear(p,target))return path(cur,target);
  if(rem<=safeGoalRadius&&cur.previous)return path(cur);
  const score=remaining(p);
  if(!best||score<best.score)best={cur,score};
  if(segmentLongRoutes&&visited>=3800&&best?.cur.previous&&startingDistance-best.score>1250)return path(best.cur);
  if(p.road){
   const links=new Set([...p.links,...ways.nodesNear(p)]);
   for(const q of links)connect(cur,q,distance(p,q)*(roadEdge(p,q)?ROAD_COST:1));
   for(let j=gy(p)-1;j<=gy(p)+1;j++)for(let i=gx(p)-1;i<=gx(p)+1;i++){
    const q=node(i,j),d=distance(p,q);
    if(d>0.01&&d<=GRID*1.6)connect(cur,q,d*(roadEdge(p,q)?ROAD_COST:1));
   }
  }else{
   for(const [di,dj] of OFFSETS){const q=node(p.i+di,p.j+dj);connect(cur,q,distance(p,q)*(roadEdge(p,q)?ROAD_COST:1));}
   if(hasRoads)for(const q of ways.nodesNear(p,JOIN,6))connect(cur,q,distance(p,q)*(roadEdge(p,q)?ROAD_COST:1));
  }
  // A long search can safely show an explored route prefix before it reaches
  // a complete plan. This is a traversed chain, not a straight-line guess.
  if(previewSteps&&startingDistance>1700&&visited>=90&&visited%90===0&&best?.cur.previous&&startingDistance-best.score>125)yield {preview:path(best.cur)};
  else yield;
 }
 // A bounded pass can still supply an entirely tested prefix on long
 // journeys. Only use a substantial gain, never oscillate at a dead end.
 if(segmentLongRoutes&&heap.size&&best?.cur.previous&&startingDistance-best.score>350)return path(best.cur);
 return null;
}

export function questRouteSearch(content,from,target,options={}){
 const roads=new RoadIndex(content),probe=options.probe||questCollisionProbe(content);
 return search(probe,roads,from,target,options);
}

// One per tracker. Planning work is sliced in postupdate; stage changes and
// location changes cancel obsolete searches without mutating character data.
export class QuestRouteGuide{
 constructor(){this.reset(null);}
 reset(content){
  this.content=content;this.probe=content?questCollisionProbe(content):null;this.roads=content?new RoadIndex(content):null;this.clear();
 }
 clear(){if(this.roads&&!this.roads.ready)this.roads=new RoadIndex(this.content);this.key=null;this.goal=null;this.start=null;this.job=null;this.route=null;this.preview=null;this.previewIndex=0;this.index=0;this.nextTry=0;this.sample=null;this.sampleAt=null;this.lastSafe=null;this.hasSteered=false;this.continuation=null;this.failed=false;}
 startSearch(hero,goal,key){
  // A replan within the same objective may keep a recently checked segment.
  // Never reuse an arrow from another stage, destination or map.
  if(this.key!==key||!this.goal||distance(this.goal,goal)>46){this.lastSafe=null;this.hasSteered=false;}
  this.key=key;this.start=point(hero.x,hero.y);this.goal={...goal};this.route=null;this.continuation=null;this.preview=null;this.previewIndex=0;this.index=0;this.sample=null;this.sampleAt=null;this.failed=false;
  // A quest switch can interrupt road indexing. Start as a clean rebuild
  // until the first index completes instead of appending duplicate entries.
  if(!this.roads.ready&&this.job)this.roads=new RoadIndex(this.content);
  this.job=search(this.probe,this.roads,this.start,this.goal,{segmentLongRoutes:true,previewSteps:true});this.nextTry=0;
 }
 nextClearStep(hero,route,from=0){
  // During a long search the player may already have followed its preview.
  // Rejoin a nearby, clear waypoint rather than insisting on the old start.
  for(let i=route.length-1;i>=from;i--){
   const node=route[i],span=distance(hero,node);
   if(span>=8&&span<=90&&this.probe.clear(hero,node))return {node,index:i};
  }
  return null;
 }
 remember(aim,now){this.hasSteered=true;this.lastSafe={aim,until:now+650};return aim;}
 pendingAim(hero,now){
  const prior=this.lastSafe;
  if(!prior||now>=prior.until)return null;
  const span=distance(hero,prior.aim);
  if(span<8||span>116||!this.probe.clear(hero,prior.aim)){this.lastSafe=null;return null;}
  return prior.aim;
 }
 // Compute the next road segment before the hero runs off the current one.
 // Do not discard the usable part of the path while the tail is calculated.
 extend(hero,goal){
  const tail=this.route.at(-1);
  if(distance(tail,goal)<Math.max(32,(goal.radius||32)-2)||distance(hero,tail)>850)return;
  if(!this.continuation)this.continuation=search(this.probe,this.roads,tail,goal,{segmentLongRoutes:true});
  if(this.continuation===true)return;
  const until=clock()+1.8;
  for(let i=0;i<100;i++){
   const step=this.continuation.next();
   if(step.done){
    if(step.value?.length)this.route.push(...step.value);
    this.continuation=step.value?.length?null:true;
    break;
   }
   if(clock()>=until)break;
  }
 }
 aim(content,hero,goal,key,now=clock()){
  if(content!==this.content)this.reset(content);
  if(!this.probe||!goal)return null;
  if(this.key!==key||!this.goal||distance(this.goal,goal)>46||this.failed&&now>=this.nextTry&&distance(this.start,hero)>24)this.startSearch(hero,goal,key);
  if(distance(hero,goal)<=170&&this.probe.clear(hero,goal))return this.remember(goal,now);
  if(this.job){
   const until=clock()+2.1;
   for(let i=0;i<120;i++){
    const step=this.job.next();
    if(step.done){
     this.job=null;this.route=step.value;this.failed=!this.route;this.nextTry=now+400;
     if(this.route?.length&&this.preview&&distance(hero,this.start)>60){
      const joined=this.nextClearStep(hero,this.route);
      if(joined)this.index=joined.index;
     }
     this.preview=null;break;
    }
    const candidate=step.value?.preview;
    // Once steering has been shown, do not flip between two competing
    // frontier branches. Accept updates only if they keep the used prefix.
    if(candidate&&(!this.preview||candidate.length>this.previewIndex&&this.preview.slice(0,this.previewIndex+1).every((node,i)=>node===candidate[i])))this.preview=candidate;
    if(clock()>=until)break;
   }
  }
  if(!this.route?.length){
   if(!this.preview)return this.pendingAim(hero,now);
   const current=this.preview[this.previewIndex];
   if(current&&distance(hero,current)<13){
    // Reaching the end of a provisional path is monotonic too. Otherwise
    // drifting away while the search catches up makes it point backwards to
    // that same, already-reached waypoint again.
    this.previewIndex++;
    if(this.lastSafe?.aim===current)this.lastSafe=null;
   }
   const next=this.nextClearStep(hero,this.preview,this.previewIndex);
   if(next){this.previewIndex=next.index;return this.remember(next.node,now);}
   return this.pendingAim(hero,now);
  }
  this.extend(hero,goal);
  if(this.sampleAt&&distance(hero,this.sampleAt)<9&&(!this.sample||distance(hero,this.sample)>=4&&this.probe.clear(hero,this.sample)))return this.sample?this.remember(this.sample,now):null;
  while(this.index<this.route.length-1&&distance(hero,this.route[this.index])<24)this.index++;
  let aim=null,which=this.index;
  for(let i=this.index;i<Math.min(this.route.length,this.index+5);i++){
   const candidate=this.route[i];if(distance(hero,candidate)>(i===this.index?116:90))break;
   if(distance(hero,candidate)>=4&&this.probe.clear(hero,candidate)){aim=candidate;which=i;}
  }
  if(aim){
   this.index=which;this.sampleAt=point(hero.x,hero.y);this.sample=aim;
   return this.remember(aim,now);
  }
  const last=this.route.at(-1);
  if(distance(hero,last)<20&&distance(hero,goal)<Math.min(32,(goal.radius||32)-2)){
   this.sampleAt=point(hero.x,hero.y);this.sample=null;return null;
  }
  // If a player cuts a corner, reconnect to the active route where there
  // is a checked local join before tearing down the entire long search.
  const joined=this.nextClearStep(hero,this.route,this.index);
  if(joined){
   this.index=joined.index;this.sampleAt=point(hero.x,hero.y);this.sample=joined.node;
   return this.remember(joined.node,now);
  }
  this.startSearch(hero,goal,key);return this.pendingAim(hero,now);
 }
}
