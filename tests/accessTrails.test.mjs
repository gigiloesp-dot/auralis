import {blocksPoint} from '../js/combat/geometry.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {getRegionContent} from '../js/world/regionContent.js';
import {DUNGEONS} from '../js/dungeons/dungeonData.js';
import {MONSTER_TYPES} from '../js/monsters/monsters.js';
import {movementProfile} from '../js/monsters/movementProfiles.js';
import {describeChunk,regionRoads,riverBlocked,bridgeDescriptors} from '../js/world/chunkGeometry.js';
import {segmentPointDistance} from '../js/world/roadTopology.js';
const structures=new Set(['house','wall','tower','ruin','ruin1','ruin2','ruinHouse','ivyWall','ruinTower']);
const ids=['forest','north','ancient','desert'],distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
for(const id of ids)test(`${id}: camp access preserves every decoration, joins the route network and clears the walking body`,()=>{
 const content={...getRegionContent(id),dungeons:DUNGEONS.filter(d=>d.region===id)},original={...content,accessPaths:[]},chunks=new Map();let samples=0;
 for(let cy=0;cy<Math.ceil(content.height/512);cy++)for(let cx=0;cx<Math.ceil(content.width/512);cx++){
  const now=describeChunk(content,cx,cy),before=describeChunk(original,cx,cy);chunks.set(cx+','+cy,now);
  assert.deepEqual(now.decorations.filter(d=>!structures.has(d.kind)),before.decorations.filter(d=>!structures.has(d.kind)),`decorations ${cx},${cy}`);
  assert.deepEqual(now.obstacles.filter(d=>!structures.has(d.kind)),before.obstacles.filter(d=>!structures.has(d.kind)),`obstacles ${cx},${cy}`);
  assert.deepEqual(now.decorations.filter(d=>d.id&&d.kind==='house'),before.decorations.filter(d=>d.id&&d.kind==='house'),`authored houses ${cx},${cy}`);
 }
 const walk=p=>{assert.equal(riverBlocked(content,p.x,p.y,18),false,`water ${JSON.stringify(p)}`);for(let y=Math.max(0,Math.floor((p.y-240)/512));y<=Math.floor((p.y+240)/512);y++)for(let x=Math.max(0,Math.floor((p.x-240)/512));x<=Math.floor((p.x+240)/512);x++)for(const o of chunks.get(x+','+y)?.obstacles||[])assert.ok(!blocksPoint(o,p.x,p.y,18)&&(!['cliff','ice'].includes(o.kind)||distance(p,o)>=58.1),`obstacle ${JSON.stringify({p,o})}`);samples++;};
 const sample=(a,b,visit)=>{const n=Math.max(1,Math.ceil(distance(a,b)/8));for(let i=0;i<=n;i++)visit({x:a.x+(b.x-a.x)*i/n,y:a.y+(b.y-a.y)*i/n});};
 const network=regionRoads(original),spawns=content.camps.flatMap(c=>c.spawns).concat(content.bosses||[]).map(s=>({...s,bodyRadius:movementProfile(MONSTER_TYPES[s.type]).collisionRadius}));
 for(const path of content.accessPaths){
  assert.ok(network.some(r=>segmentPointDistance(path.points[0],r.from,r.to)<.03),`disconnected ${path.id}`);
  for(let i=1;i<path.points.length;i++){sample(path.points[i-1],path.points[i],p=>{walk(p);for(const s of spawns){const r=s.bodyRadius;assert.ok(distance(p,s)>=18+r+9.9,`spawn clearance ${path.id}/${s.id}`);}});network.push({from:path.points[i-1],to:path.points[i]});}
 }
 const goals=[...content.camps,...content.dungeons];assert.equal(content.accessApproaches.length,goals.length);
 for(const goal of goals){const a=content.accessApproaches.find(a=>a.goalId===goal.id);assert.ok(a,goal.id);assert.ok(distance(a.point,goal)<=Math.max(180,(goal.radius||210)+45)+.03,goal.id);if(a.onward){assert.deepEqual(a.onward.at(-1),{x:goal.x,y:goal.y});for(let i=1;i<a.onward.length;i++)sample(a.onward[i-1],a.onward[i],walk);}}
 for(const road of regionRoads(original))sample(road.from,road.to,walk);
 for(const bridge of bridgeDescriptors(content))walk(bridge);
 assert.ok(samples>1000);
});
