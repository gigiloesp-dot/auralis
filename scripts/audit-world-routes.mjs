import {getRegionContent} from '../js/world/regionContent.js';
import {DUNGEONS} from '../js/dungeons/dungeonSystem.js';
import {CHUNK_SIZE,describeChunk,regionRoads,riverBlocked,distanceToSegment,bridgeDescriptors} from '../js/world/chunkGeometry.js';
import {blocksPoint} from '../js/combat/geometry.js';
const rock=new Set(['rock','lavaRock','snowRock','cliff','ice']);
const building=new Set(['house','wall','tower','ruin','ruin1','ruin2','ruinHouse','ivyWall','ruinTower','capitalCastle','capitalHouse','capitalWall']);
const regions=['forest','north','ancient','desert'];
const key=(x,y)=>x+','+y;
const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const exportResults={};
for(const id of regions) {
 const world={...getRegionContent(id),dungeons:DUNGEONS.filter(d=>d.region===id)};
 const cols=Math.ceil(world.width/CHUNK_SIZE),rows=Math.ceil(world.height/CHUNK_SIZE),cache=new Map();
 for(let cy=0;cy<rows;cy++)for(let cx=0;cx<cols;cx++)cache.set(key(cx,cy),describeChunk(world,cx,cy));
 const colliders=[...cache.values()].flatMap(c=>c.obstacles);
 const stones=colliders.filter(o=>rock.has(o.kind)),fallback=stones.filter(o=>!o.polygons?.length);
 const buildings=colliders.filter(o=>building.has(o.kind));
 const base=regionRoads(world),paths=world.accessPaths.filter(p=>p.goalKind==='camp'),approaches=world.accessApproaches;
 const blockers=(p,r=12)=>{
  if(p.x<r||p.y<r||p.x>world.width-r||p.y>world.height-r)return ['edge'];
  if(riverBlocked(world,p.x,p.y,r))return ['water'];
  const blockers=[];
  for(let cy=Math.floor((p.y-r-400)/CHUNK_SIZE);cy<=Math.floor((p.y+r+400)/CHUNK_SIZE);cy++)for(let cx=Math.floor((p.x-r-400)/CHUNK_SIZE);cx<=Math.floor((p.x+r+400)/CHUNK_SIZE);cx++)for(const o of cache.get(key(cx,cy))?.obstacles||[])if(blocksPoint(o,p.x,p.y,r))blockers.push({kind:o.kind,x:o.x,y:o.y,circle:!o.polygons?.length});
  return blockers;
 };
 const report={region:id,chunks:cache.size,stoneColliders:stones.length,circularRocks:fallback.map(o=>({kind:o.kind,x:o.x,y:o.y,r:o.r})),buildingColliders:buildings.length,circularBuildings:buildings.filter(o=>!o.polygons?.length).map(o=>({kind:o.kind,x:o.x,y:o.y})),camps:world.camps.length,approaches:approaches.length,paths:paths.length,bridges:bridgeDescriptors(world).length,pointsTested:0,defects:{}};
 function sample(a,b,group,id,r=12){const n=Math.max(1,Math.ceil(Math.hypot(a.x-b.x,a.y-b.y)/8));for(let i=0;i<=n;i++){const p=lerp(a,b,i/n),blocked=blockers(p,r);report.pointsTested++;if(blocked.length){const rows=report.defects[group]??={};const row=rows[id]??={count:0,samples:[]};row.count++;if(row.samples.length<4)row.samples.push({p,blocked});}}}
 for(const path of paths)for(let i=1;i<path.points.length;i++)sample(path.points[i-1],path.points[i],'access',path.id,18);
 for(const a of approaches){const target=world.camps.find(c=>c.id===a.goalId);if(!target)continue;
  const ps=a.onward||[a.point,target];for(let i=1;i<ps.length;i++)sample(ps[i-1],ps[i],'approach',a.goalId,18);
  if(!base.some(r=>distanceToSegment(ps[0],r.from,r.to)<=r.width*.5+1)) (report.detached??=[]).push(a.goalId);
 }
 for(const r of base.filter(r=>!r.accessTrail))sample(r.from,r.to,'road',r.id,12);
 for(const [name,arr] of Object.entries({bridges:bridgeDescriptors(world),dungeons:world.dungeons,spawns:world.camps}))for(const p of arr)sample(p,p,name,p.id||key(p.x,p.y),12);
 report.noApproach=world.camps.filter(c=>!approaches.find(a=>a.goalId===c.id)).map(c=>c.id);
 exportResults[id]=report;
 console.log(JSON.stringify({...report,circularRocks:report.circularRocks.length,circularBuildings:report.circularBuildings.length,defects:Object.fromEntries(Object.entries(report.defects).map(([k,v])=>[k,Object.keys(v).length]))}));
}
import fs from 'node:fs';fs.writeFileSync(process.argv[2]||'/tmp/auralis-route-audit.json',JSON.stringify(exportResults,null,2));
