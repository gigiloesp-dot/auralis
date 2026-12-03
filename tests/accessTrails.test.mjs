// Historical acceptance stays pinned at28dc8028c10a326173b75198d4ffa1aa17d5ce66.
// These live checks additionally assert the approved release50 geometry/label deltas.
import {staticDecorations,staticObstacles,assertCurrentRockGeometry} from './aur205CurrentRockGeometry.mjs';
import {blocksPoint} from '../js/combat/geometry.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {getRegionContent} from '../js/world/regionContent.js';
import {DUNGEONS} from '../js/dungeons/dungeonData.js';
import {MONSTER_TYPES} from '../js/monsters/monsters.js';
import {movementProfile} from '../js/monsters/movementProfiles.js';
import {describeChunk,regionRoads,riverBlocked,bridgeDescriptors} from '../js/world/chunkGeometry.js';
import {segmentPointDistance} from '../js/world/roadTopology.js';
const crossingGeometry={forest:[['deck',92,[[6805,9736],[7029,9764]]],['west',42,[[6645,9790],[6725,9710],[6805,9736]]],['east',42,[[7029,9764],[7079,9674],[7329,9444],[7659,9104],[7839,9034],[7859,9004],[7889,8854],[7829,8790]]]],ancient:[['deck',92,[[8608,2300],[8832,2300]]],['west',42,[[7728,3060],[7688,2940],[7688,2850],[7738,2750],[7878,2630],[8208,2530],[8568,2370],[8608,2300]]],['east',42,[[8832,2300],[9032,2140],[9072,2140]]]]};
const structures=new Set(['house','wall','tower','ruin','ruin1','ruin2','ruinHouse','ivyWall','ruinTower']);
const ids=['forest','north','ancient','desert'],distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
for(const id of ids)test(`${id}: camp access preserves every decoration, joins the route network and clears the walking body`,()=>{
 const content={...getRegionContent(id),dungeons:DUNGEONS.filter(d=>d.region===id)},original={...content,accessPaths:[]},chunks=new Map();let samples=0;
 for(let cy=0;cy<Math.ceil(content.height/512);cy++)for(let cx=0;cx<Math.ceil(content.width/512);cx++){
  const now=describeChunk(content,cx,cy),before=describeChunk(original,cx,cy);chunks.set(cx+','+cy,now);
  assertCurrentRockGeometry(content,now);assertCurrentRockGeometry(original,before);
  assert.deepEqual(staticDecorations(now.decorations).filter(d=>!structures.has(d.kind)),staticDecorations(before.decorations).filter(d=>!structures.has(d.kind)),`decorations ${cx},${cy}`);
  assert.deepEqual(staticObstacles(now).filter(d=>!structures.has(d.kind)),staticObstacles(before).filter(d=>!structures.has(d.kind)),`obstacles ${cx},${cy}`);
  assert.deepEqual(now.decorations.filter(d=>d.id&&d.kind==='house'),before.decorations.filter(d=>d.id&&d.kind==='house'),`authored houses ${cx},${cy}`);
 }
 const walk=p=>{assert.equal(riverBlocked(content,p.x,p.y,18),false,`water ${JSON.stringify(p)}`);for(let y=Math.max(0,Math.floor((p.y-240)/512));y<=Math.floor((p.y+240)/512);y++)for(let x=Math.max(0,Math.floor((p.x-240)/512));x<=Math.floor((p.x+240)/512);x++)for(const o of chunks.get(x+','+y)?.obstacles||[])assert.ok(!blocksPoint(o,p.x,p.y,18)&&(!['cliff','ice'].includes(o.kind)||distance(p,o)>=58.1),`obstacle ${JSON.stringify({p,o})}`);samples++;};
 const sample=(a,b,visit)=>{const n=Math.max(1,Math.ceil(distance(a,b)/8));for(let i=0;i<=n;i++)visit({x:a.x+(b.x-a.x)*i/n,y:a.y+(b.y-a.y)*i/n});};
 const network=regionRoads(original),spawns=content.camps.flatMap(c=>c.spawns).concat(content.bosses||[]).map(s=>({...s,bodyRadius:movementProfile(MONSTER_TYPES[s.type]).collisionRadius}));
 // AUR218 appends complete crossings, with the deck listed before its banks.
 // Preserve every original AUR205 exact centerline join and check the six
 // later approved paths separately against their exact owner-approved layout.
 const crossings=content.accessPaths.filter(p=>p.id.startsWith('aur218-'));
 assert.deepEqual(crossings,(crossingGeometry[id]||[]).map(([part,width,coordinates])=>({id:`aur218-${id}-${part}`,width,secondary:true,accessTrail:true,points:coordinates.map(([x,y])=>({x,y}))})));
 for(const path of crossings)for(const spawn of spawns)for(let i=1;i<path.points.length;i++)assert.ok(segmentPointDistance(spawn,path.points[i-1],path.points[i])>path.width/2+spawn.bodyRadius+12,`full-width continuous AUR218 spawn clearance ${path.id}/${spawn.id}`);
 for(const path of content.accessPaths){
  if(!path.id.startsWith('aur218-'))assert.ok(network.some(r=>segmentPointDistance(path.points[0],r.from,r.to)<.03),`disconnected ${path.id}`);
  for(let i=1;i<path.points.length;i++){sample(path.points[i-1],path.points[i],p=>{walk(p);for(const s of spawns){const r=s.bodyRadius;assert.ok(distance(p,s)>=18+r+9.9,`spawn clearance ${path.id}/${s.id}`);}});network.push({id:path.id,width:path.width,from:path.points[i-1],to:path.points[i]});}
 }
 if(crossings.length){
  const [deck,west,east]=crossings;assert.deepEqual(west.points.at(-1),deck.points[0]);assert.deepEqual(east.points[0],deck.points.at(-1));
  for(const [path,end] of [[west,west.points[0]],[east,east.points.at(-1)]])assert.ok(network.filter(r=>!r.id?.startsWith('aur218-')).some(r=>segmentPointDistance(end,r.from,r.to)<r.width/2),`AUR218 bank endpoint inside original lane ${path.id}`);
 }
 const goals=[...content.camps,...content.dungeons];assert.equal(content.accessApproaches.length,goals.length);
 for(const goal of goals){const a=content.accessApproaches.find(a=>a.goalId===goal.id);assert.ok(a,goal.id);assert.ok(distance(a.point,goal)<=Math.max(180,(goal.radius||210)+45)+.03,goal.id);if(a.onward){assert.deepEqual(a.onward.at(-1),{x:goal.x,y:goal.y});for(let i=1;i<a.onward.length;i++)sample(a.onward[i-1],a.onward[i],walk);}}
 for(const road of regionRoads(original))sample(road.from,road.to,walk);
 for(const bridge of bridgeDescriptors(content))walk(bridge);
 assert.ok(samples>1000);
});
