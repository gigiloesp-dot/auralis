import test from 'node:test';
import assert from 'node:assert/strict';
import {capitalTownLife} from '../js/world/capitalTownLife.js';
import {CAPITAL_LOCATIONS} from '../js/world/capitalLocations.js';
import {npcWalkableChecker,npcLineClear,npcPatrolPose,settlementNpcPatrols} from '../js/world/settlementNpcPatrols.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {NPC_ART} from '../js/assets/npcArt.js';
import {npcWalkRig} from '../js/characters/npcGait.js';

const formerAmbient={forest:9,north:13,ancient:11,desert:13};
const namedCounts={forest:22,north:14,ancient:12,desert:8};
for(const [id,spec] of Object.entries(CAPITAL_LOCATIONS))test(id+' capital keeps one third of ambient residents with named posts preserved',()=>{
 const c=getRegionContent(id),before=structuredClone(c.npcs),old=c.npcs.filter(n=>n.townId===spec.townId);
 const namedRoutes=structuredClone(settlementNpcPatrols(c));
 const life=capitalTownLife(c),clear=npcWalkableChecker(c);
 assert.equal(life.residents.length,id==='forest'?4:Math.round(formerAmbient[id]/3));
 assert.deepEqual(c.npcs,before);
 assert.equal(c.npcs.length,namedCounts[id]);
 assert.deepEqual(settlementNpcPatrols(c),namedRoutes);
 assert.equal(life.walkers,life.residents.length-(id==='forest'?1:2));
 assert.equal(life.total,old.length+life.residents.length);
 assert.equal([...life.chunks.values()].flat().length,life.residents.length);
 for(const n of life.residents){
  const route=life.routes.get(n.id);
  assert.ok(n.ambient&&NPC_ART[n.appearanceId]&&(!route.speed||npcWalkRig(n.appearanceId)));
  assert.ok(clear(n)&&!c.npcs.some(q=>q.id===n.id));
  assert.ok(route.points.slice(1).every((p,i)=>npcLineClear(route.points[i],p,clear)));
  if(route.speed)assert.ok(Array.from({length:6},(_,i)=>npcPatrolPose(n,route,i*3000)).some(p=>Math.hypot(n.x-p.x,n.y-p.y)>20));
 }
 assert.ok(old.every(n=>namedRoutes.get(n.id).kind==='stand'));
 assert.equal(life.castleLoop,false,'no ambient lap around an off-city decorative castle');
});
