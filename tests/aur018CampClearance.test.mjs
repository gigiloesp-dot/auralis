import {test} from 'node:test';
import assert from 'node:assert/strict';
import {getRegionContent} from '../js/world/regionContent.js';
import {distanceToSegment,regionRoads} from '../js/world/chunkGeometry.js';
import {monsterKind} from '../js/monsters/monsters.js';
import {movementProfile} from '../js/monsters/movementProfiles.js';

const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const expected={forest:97,north:94,ancient:62,desert:88};
for(const [id,count] of Object.entries(expected))test('AUR-018: '+id+' camp residents remain clear of routes, settlements and respawns',()=>{
 const c=getRegionContent(id);
 // Access trails intentionally terminate at their own camp; check the
 // surrounding road network here, not the last steps of those trails.
 const roads=regionRoads(c).filter(r=>!r.accessTrail);
 const respawns=[c.spawn,...c.towns.map(t=>t.spawn)].filter(Boolean);
 assert.ok(roads.length&&respawns.length&&c.towns.length);
 assert.equal(c.camps.length,count);
 for(const camp of c.camps){
  assert.equal(camp.spawns.length,11,camp.id);
  // The authored starter hunt deliberately sits near Forest Village.
  const starter=camp.id==='forest-starter-wolves';
  for(const spawn of camp.spawns){
   const radius=movementProfile(monsterKind(spawn)).collisionRadius;
   const distanceToRespawn=Math.min(...respawns.map(p=>dist(p,spawn)))-radius;
   const distanceToSettlement=Math.min(...c.towns.map(t=>dist(t,spawn)-(t.footprintRadius||235)))-radius;
   const distanceToRoad=Math.min(...roads.map(r=>distanceToSegment(spawn,r.from,r.to)-r.width/2))-radius;
   assert.ok(distanceToRespawn>320,spawn.id+' respawn clearance '+distanceToRespawn);
   assert.ok(distanceToSettlement>(starter?0:70),spawn.id+' settlement clearance '+distanceToSettlement);
   assert.ok(distanceToRoad>(starter?12:100),spawn.id+' road clearance '+distanceToRoad);
  }
 }
});
