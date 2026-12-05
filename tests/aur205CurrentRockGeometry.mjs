// AUR205 static descriptors stay exact. Release50 additionally derives optional
// atlas-contact polygons and draw depth from those anchors and the live lanes.
import assert from 'node:assert/strict';
import {rockObstacle,rockDrawDepth} from '../js/world/rockFootprints.js';
import {regionRoads} from '../js/world/chunkGeometry.js';
import {blocksPoint,lineClear} from '../js/combat/geometry.js';
import {reportedSnowRockClearances,reportedSnowRockObstacle} from '../js/world/snowRockFootprints.js';
const rocks=new Set(['rock','lavaRock','snowRock','cliff','ice']);
const legacyRock=(d,o)=>{const {polygons,minX,minY,maxX,maxY,contactTrimmed,...staticFields}=o;return {...staticFields,r:d.r};};
export const staticDecorations=decorations=>decorations.map(d=>{if(!rocks.has(d.kind))return d;const {rockContactDepth,...staticFields}=d;return staticFields;});
export function staticObstacles(chunk){return chunk.obstacles.map(o=>{
 const d=chunk.decorations.find(d=>d.x===o.x&&d.y===o.y&&d.kind===o.kind);
 return !rocks.has(d?.kind)||d.rockContactDepth===undefined?o:legacyRock(d,o);
});}
const contexts=new WeakMap();
export function assertCurrentRockGeometry(content,chunk){
 let context=contexts.get(content);
 if(!context){
 const roads=regionRoads(content),onward=(content.accessApproaches||[]).flatMap(a=>(a.onward||[]).slice(1).map((to,i)=>({from:a.onward[i],to,width:36})));
 // The two protected clearing approaches are live placement lanes as well.
 const approaches=content.id==='forest'?(content.camps||[]).filter(c=>['forest-spot-040','forest-spot-063'].includes(c.id)).map(camp=>{
  let nearest=null,distance=Infinity;for(const road of roads){const dx=road.to.x-road.from.x,dy=road.to.y-road.from.y,len=dx*dx+dy*dy,t=len?Math.max(0,Math.min(1,((camp.x-road.from.x)*dx+(camp.y-road.from.y)*dy)/len)):0,p={x:road.from.x+t*dx,y:road.from.y+t*dy},at=Math.hypot(p.x-camp.x,p.y-camp.y);if(at<distance){nearest=p;distance=at;}}
  return {from:nearest,to:camp,width:68};
 }):[];
 const lanes=[...roads,...onward,...approaches],points=[...(content.camps||[]),content.spawn,...(content.towns||[]).map(t=>t.spawn||t),...(content.npcs||[]),...(content.dungeons||[]),...(content.portals||[]),...(content.receivers||[]),...(content.bosses||[]),...(content.camps||[]).flatMap(c=>c.spawns||[])].filter(Boolean);
 context={lanes,points};contexts.set(content,context);
 }
 const minX=(chunk.cx-1)*512,minY=(chunk.cy-1)*512,maxX=(chunk.cx+2)*512,maxY=(chunk.cy+2)*512;
 const lanes=context.lanes.filter(r=>Math.max(r.from.x,r.to.x)+r.width>=minX&&Math.min(r.from.x,r.to.x)-r.width<=maxX&&Math.max(r.from.y,r.to.y)+r.width>=minY&&Math.min(r.from.y,r.to.y)-r.width<=maxY),points=context.points.filter(p=>p.x>=minX&&p.x<=maxX&&p.y>=minY&&p.y<=maxY);
 for(const d of chunk.decorations){
  if(!rocks.has(d.kind)){assert.equal(d.rockContactDepth,undefined,'rock-only derived field');continue;}
  const o=chunk.obstacles.find(o=>o.x===d.x&&o.y===d.y&&o.kind===d.kind);assert.ok(o,'rock retains its obstacle');
  // Four explicitly repaired snow rocks already had pinned contact polygons.
  if(d.rockContactDepth===undefined&&o.polygons){assert.deepEqual(o,reportedSnowRockObstacle(content,d,legacyRock(d,o)),'exact four pinned snow-rock contacts');continue;}
  const legacy=legacyRock(d,o),footprint=rockObstacle(content,d,legacy);
  const safe=(content.id!=='north'||!reportedSnowRockClearances.some(p=>blocksPoint(footprint,p.x,p.y,12)))&&
   !points.some(p=>blocksPoint(footprint,p.x,p.y,25)&&!blocksPoint(legacy,p.x,p.y,25))&&
   !lanes.some(r=>(!lineClear(r.from,r.to,[footprint],Math.max(18,r.width/2))&&lineClear(r.from,r.to,[legacy],Math.max(18,r.width/2)))||(!lineClear(r.from,r.to,[footprint],18)&&lineClear(r.from,r.to,[legacy],18)));
  if(o.contactTrimmed){
   assert.equal(content.aur205Revision,1);assert.equal(safe,false);
   for(const p of o.polygons.flat())assert.ok(blocksPoint(footprint,p.x,p.y,1e-4),'only original traced contact survives');
   for(const p of points)if(!blocksPoint(legacy,p.x,p.y,25))assert.ok(!blocksPoint(o,p.x,p.y,25),'old safe anchor stays safe');
   if(content.id==='north')for(const p of reportedSnowRockClearances)assert.ok(!blocksPoint(o,p.x,p.y,12),'reported rock approach stays open');
   for(const r of lanes)for(const radius of [18,Math.max(18,r.width/2)])if(lineClear(r.from,r.to,[legacy],radius))assert.ok(lineClear(r.from,r.to,[o],radius),'old safe lane stays open');
   assert.equal(d.rockContactDepth,rockDrawDepth(content,footprint));
   continue;
  }
  assert.equal(d.rockContactDepth!==undefined,safe,`${content.id} rock contact promotion follows actual roads/arrivals ${d.x},${d.y}`);
  assert.deepEqual(o,safe?footprint:legacy,'exact current rock contact geometry or exact original circle');
  if(safe)assert.equal(d.rockContactDepth,rockDrawDepth(content,footprint),'draw depth follows exact current contact polygon');
 }
}
