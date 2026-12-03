// Offline authoring of lightweight paths; never run an A* for the full world
// while entering a region. The resulting coordinates are ordinary world roads.
import {writeFileSync,mkdirSync} from 'node:fs';
import {getRegionContent} from '../js/world/regionContent.js';
import {MONSTER_TYPES} from '../js/monsters/monsters.js';
import {movementProfile} from '../js/monsters/movementProfiles.js';
import {DUNGEONS} from '../js/dungeons/dungeonData.js';
import {describeChunk,regionRoads,riverBlocked,riverX} from '../js/world/chunkGeometry.js';
import {blocksPoint} from '../js/combat/geometry.js';
import {BUILDING_CHUNK_REACH} from '../js/world/buildingFootprints.js';
import {channelX,channelHalfWidth} from '../js/world/regionalBridges.js';
import {projectOnSegment,roadComponents,segmentPointDistance} from '../js/world/roadTopology.js';
// Polygon foundations leave narrower passages than their old circular proxies.
// Resolve them offline at half the former grid spacing; body clearance stays23.
const GRID=14,RADIUS=23,round=p=>({x:Math.round(p.x*100)/100,y:Math.round(p.y*100)/100}),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
class Heap{constructor(){this.a=[];}push(n){const a=this.a;let i=a.length;a.push(n);while(i){const p=(i-1)>>1;if(a[p].f<=n.f)break;a[i]=a[p];i=p;}a[i]=n;}pop(){const a=this.a,n=a[0],last=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let child=i*2+1;if(child+1<a.length&&a[child+1].f<a[child].f)child++;if(a[child].f>=last.f)break;a[i]=a[child];i=child;}a[i]=last;}return n;}}
const all={},audit={};
for(const id of ['forest','north','ancient','desert']){
 const c={...getRegionContent(id),accessPaths:[],aur205Revision:0,dungeons:DUNGEONS.filter(d=>d.region===id)},base=regionRoads(c),components=roadComponents(base),mainComponent=components.find(g=>g.some(r=>!r.secondary));
 if(!mainComponent||base.filter(r=>!r.secondary).some(r=>!mainComponent.includes(r)))throw Error(id+' main roads disconnected');
 const REACH=c.id==='forest'?BUILDING_CHUNK_REACH:120;
 const network=mainComponent.filter(r=>!r.id.includes('-extension-lane-')),descriptors=new Map();
 const obstacles=(x,y,r=RADIUS)=>{const result=[];for(let cy=Math.max(0,Math.floor((y-r-REACH)/512));cy<=Math.min(Math.ceil(c.height/512)-1,Math.floor((y+r+REACH)/512));cy++)for(let cx=Math.max(0,Math.floor((x-r-REACH)/512));cx<=Math.min(Math.ceil(c.width/512)-1,Math.floor((x+r+REACH)/512));cx++){const key=cx+','+cy;if(!descriptors.has(key))descriptors.set(key,describeChunk(c,cx,cy));result.push(...descriptors.get(key).obstacles);}return result;};
 const walk=(p,r=RADIUS)=>p.x>r+5&&p.y>r+5&&p.x<c.width-r-5&&p.y<c.height-r-5&&!riverBlocked(c,p.x,p.y,r)&&!obstacles(p.x,p.y,r).some(o=>blocksPoint(o,p.x,p.y,r)||['cliff','ice'].includes(o.kind)&&dist(p,o)<60);
 const nearest=(p)=>network.map(s=>({point:projectOnSegment(p,s.from,s.to),segment:s})).map(o=>({...o,distance:dist(p,o.point)})).sort((a,b)=>a.distance-b.distance);
 const spawnCells=new Map();for(const spawn of [...c.camps.flatMap(p=>p.spawns),...c.bosses]){const k=Math.floor(spawn.x/256)+','+Math.floor(spawn.y/256);if(!spawnCells.has(k))spawnCells.set(k,[]);spawnCells.get(k).push({...spawn,clearance:18+movementProfile(MONSTER_TYPES[spawn.type]).collisionRadius+14});}
 const spawnClear=p=>{for(let y=Math.floor((p.y-110)/256);y<=Math.floor((p.y+110)/256);y++)for(let x=Math.floor((p.x-110)/256);x<=Math.floor((p.x+110)/256);x++)if((spawnCells.get(x+','+y)||[]).some(s=>dist(p,s)<s.clearance))return false;return true;};
 const staticClear=(a,b)=>{const n=Math.max(1,Math.ceil(dist(a,b)/8));for(let i=0;i<=n;i++)if(!walk({x:a.x+(b.x-a.x)*i/n,y:a.y+(b.y-a.y)*i/n}))return false;return true;};
 const paths=[],approaches=[],goals=[...c.camps.map(p=>({...p,goalKind:'camp'})),...c.dungeons.map(p=>({...p,goalKind:'dungeon'}))];
 const initialDistance=p=>nearest(p)[0].distance;goals.sort((a,b)=>initialDistance(a)-initialDistance(b)||a.id.localeCompare(b.id));
 for(const goal of goals){
  const near=nearest(goal),camp=goal.goalKind==='camp',endRadius=camp?Math.max(180,(goal.radius||210)+45):0;
  // Desert arenas retain the historical road-half-width +320px guard.
  // 340px includes the18px trail half-width plus rounding/sample margin.
  const exclusions=[...c.camps.filter(p=>p.id!==goal.id).map(p=>({...p,avoid:(p.radius||210)+40})),...c.bosses.map(p=>({...p,avoid:id==='desert'?340:210})),...c.dungeons.filter(p=>p.id!==goal.id).map(p=>({...p,avoid:120})),...c.npcs.map(p=>({...p,avoid:45}))];
  const allowed=p=>walk(p)&&spawnClear(p)&&!exclusions.some(o=>dist(p,o)<o.avoid);
  const sampleCache=new Map(),sample=p=>{const key=p.x+','+p.y;if(!sampleCache.has(key))sampleCache.set(key,allowed(p));return sampleCache.get(key);};
  const clear=(a,b)=>{const n=Math.max(1,Math.ceil(dist(a,b)/8));for(let i=0;i<=n;i++)if(!sample({x:a.x+(b.x-a.x)*i/n,y:a.y+(b.y-a.y)*i/n}))return false;return true;};
  // A camp already beside the connected route needs no decorative extra road.
  if(camp&&near[0].distance<=endRadius&&walk(near[0].point)&&staticClear(near[0].point,{x:goal.x,y:goal.y})){
   approaches.push({goalId:goal.id,kind:'camp',existing:true,point:round(near[0].point),center:{x:goal.x,y:goal.y},distance:Math.round(near[0].distance),onward:[round(near[0].point),{x:goal.x,y:goal.y}]});continue;
  }
  let route=null,selected=null;
  const candidateGoals=near.filter(o=>allowed(o.point)&&(!channelHalfWidth(c,goal.y)||(goal.x-channelX(c,goal.y))*(o.point.x-channelX(c,o.point.y))>=0)).slice(0,12);
  for(const target of candidateGoals.length?candidateGoals:near.filter(o=>allowed(o.point)).slice(0,12)){
   const angle=Math.atan2(target.point.y-goal.y,target.point.x-goal.x);
   // Retain preferred entries first, then inspect the full camp perimeter.
   const entries=camp?[0,.5,-.5,1.2,-1.2,...Array.from({length:24},(_,i)=>(i+1)*Math.PI/12)].map(offset=>({x:goal.x+Math.cos(angle+offset)*endRadius,y:goal.y+Math.sin(angle+offset)*endRadius})).filter(p=>allowed(p)&&staticClear(p,{x:goal.x,y:goal.y})):[{x:goal.x,y:goal.y}].filter(allowed);
   for(const start of entries){
    if(clear(start,target.point)){route=[start,target.point];selected=target;break;}
    const origin={x:Math.round(start.x/GRID)*GRID,y:Math.round(start.y/GRID)*GRID};if(!clear(start,origin))continue;
    const minX=Math.max(GRID,Math.floor((Math.min(start.x,target.point.x)-1200)/GRID)*GRID),maxX=Math.min(c.width-GRID,Math.ceil((Math.max(start.x,target.point.x)+1200)/GRID)*GRID),minY=Math.max(GRID,Math.floor((Math.min(start.y,target.point.y)-1200)/GRID)*GRID),maxY=Math.min(c.height-GRID,Math.ceil((Math.max(start.y,target.point.y)+1200)/GRID)*GRID);
    const queue=new Heap(),nodes=new Map(),key=p=>Math.round(p.x/GRID)+','+Math.round(p.y/GRID),first={...origin,g:0,parent:null};first.f=dist(first,target.point);nodes.set(key(first),first);queue.push(first);let last=null,iterations=0;
    while(queue.a.length&&iterations++<300000){const n=queue.pop();if(n.closed)continue;n.closed=true;if(dist(n,target.point)<GRID*2.2&&clear(n,target.point)){last=n;break;}
     for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){const p={x:n.x+dx*GRID,y:n.y+dy*GRID};if(p.x<minX||p.x>maxX||p.y<minY||p.y>maxY||!clear(n,p))continue;const k=key(p),g=n.g+GRID*Math.hypot(dx,dy),old=nodes.get(k);if(old&&old.g<=g)continue;const next={...p,g,f:g+dist(p,target.point)*1.06,parent:n};nodes.set(k,next);queue.push(next);}
    }
    if(last){const result=[target.point];for(let at=last;at;at=at.parent)result.push({x:at.x,y:at.y});result.push(start);route=result.reverse();selected=target;break;}
   }
   if(route)break;
  }
  if(!route)throw Error('No clear trail '+id+'/'+goal.id);
  // Visibility-string pulling plus collision-checked rounded corners removes
  // grid zigzags without moving trees or drawing through the player's wall.
  const simple=[route[0]];for(let i=0;i<route.length-1;){let next=route.length-1;while(next>i+1&&!clear(route[i],route[next]))next--;simple.push(route[next]);i=next;}
  const smooth=[simple[0]];for(let i=1;i<simple.length-1;i++){const a=simple[i-1],b=simple[i],d=simple[i+1];let curve=null;for(const size of[50,25,12]){const cut=Math.min(size,dist(a,b)*.28,dist(b,d)*.28),p={x:b.x+(a.x-b.x)*cut/dist(a,b),y:b.y+(a.y-b.y)*cut/dist(a,b)},q={x:b.x+(d.x-b.x)*cut/dist(b,d),y:b.y+(d.y-b.y)*cut/dist(b,d)},points=Array.from({length:7},(_,j)=>{const t=j/6;return{x:(1-t)**2*p.x+2*(1-t)*t*b.x+t*t*q.x,y:(1-t)**2*p.y+2*(1-t)*t*b.y+t*t*q.y};});if(clear(smooth.at(-1),points[0])&&points.slice(1).every((p,j)=>clear(points[j],p))){curve=points;break;}}smooth.push(...(curve||[b]));}smooth.push(simple.at(-1));
  let points=smooth.slice().reverse().map(round);if(points.slice(1).some((p,i)=>!clear(points[i],p)))points=simple.slice().reverse().map(round);for(let i=1;i<points.length;i++)if(!clear(points[i-1],points[i]))throw Error('Rounded trail collision '+goal.id);
  const path={id:'aur205-'+goal.id,width:36,secondary:true,accessTrail:true,goalId:goal.id,goalKind:goal.goalKind,points};paths.push(path);for(let i=1;i<points.length;i++)network.push({id:path.id,from:points[i-1],to:points[i],width:36,secondary:true,accessTrail:true});
  approaches.push({goalId:goal.id,kind:goal.goalKind,pathId:path.id,point:points.at(-1),center:{x:goal.x,y:goal.y},distance:Math.round(dist(points.at(-1),goal)),onward:camp?[points.at(-1),{x:goal.x,y:goal.y}]:undefined});
 }
 all[id]={paths,approaches};audit[id]={oldMainComponents:1,oldAllComponents:components.length,unjoinedIntentionalSideComponents:components.filter(g=>g!==mainComponent).map(g=>[...new Set(g.map(r=>r.id))]),camps:c.camps.length,dungeons:c.dungeons.length,trails:paths.length,points:paths.reduce((n,p)=>n+p.points.length,0),length:Math.round(paths.reduce((n,p)=>n+p.points.slice(1).reduce((sum,b,i)=>sum+dist(p.points[i],b),0),0)),treeRemovals:0,walkingRadius:RADIUS,authoringGrid:GRID,searchMargin:1200,cliffIceCenterlineClearance:60,bossArenaCenterlineClearance:id==='desert'?340:210,visibleSpawnClearance:'18px trail half-width + monster body radius + 14px',onwardProof:'8px samples at radius23 from the visible trail endpoint to the camp center',intentionalDeadEnds:components.filter(g=>g!==mainComponent).map(g=>({roads:[...new Set(g.map(r=>r.id))],reason:'Existing local city avenue is retained as authored; the camp and dungeon approach network joins the main connected roads.'}))};console.log(id,audit[id]);
}
mkdirSync('work/aur205',{recursive:true});writeFileSync('js/world/aur205TrailData.js','// Generated by scripts/author-access-trails.mjs from immutable world coordinates.\nexport const AUR205_TRAILS='+JSON.stringify(all)+';\n');writeFileSync('work/aur205/trail-authoring-audit.json',JSON.stringify(audit,null,2)+'\n');
