import test from 'node:test';
import assert from 'node:assert/strict';
import {CAPITAL_LOCATIONS} from '../js/world/capitalLocations.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {worldWalkable} from '../js/world/chunkGeometry.js';
import {MonsterStream} from '../js/monsters/MonsterStream.js';
import {movementProfile} from '../js/monsters/movementProfiles.js';
import {monsterKind} from '../js/monsters/monsters.js';
import {QUESTS} from '../js/quests/quests.js';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
for(const [region,capital] of Object.entries(CAPITAL_LOCATIONS))test(region+': all outdoor packs are 15, with rising levels and safe home positions',()=>{
 const content=getRegionContent(region),center=capital.center;
 const stream=new MonsterStream(content,center,()=>({}),()=>{});
 const sourceIds=new Set(content.camps.map(c=>c.id)),byCamp=new Map();
 assert.equal(sourceIds.size,content.camps.length);
 assert.deepEqual(new Set(content.camps.map(c=>c.siteId||c.id)),sourceIds,'exact permutation, no lost or duplicate slot');
 const mobs=stream.descriptors.filter(m=>!m.bossType);
 assert.equal(new Set(mobs.map(m=>m.id)).size,mobs.length);
 for(const m of mobs){const pack=byCamp.get(m.campId)||[];pack.push(m);byCamp.set(m.campId,pack);}
 let previous=0;
 for(const c of [...content.camps].sort((a,b)=>dist(a,center)-dist(b,center))){
  assert.ok(c.level>=previous,'higher levels must not sit closer to capital: '+c.id);previous=c.level;
  const pack=byCamp.get(c.id);assert.equal(pack.length,15,c.id);
  assert.equal(pack.filter(m=>m.outdoorReinforcement).length,4,c.id);
  const r=movementProfile(monsterKind(pack[0])).collisionRadius;
  for(const [i,m] of pack.entries()){
   assert.equal(m.level,c.level);assert.equal(m.type,c.type);assert.equal(m.speciesId,c.speciesId);
   assert.ok(worldWalkable(content,m.x,m.y,r),m.id);
   assert.ok(pack.slice(0,i).every(other=>dist(other,m)>=2*r+4),m.id+' overlaps another spawn');
   assert.ok(content.towns.every(t=>dist(t,m)>(t.safeRadius||0)+r),m.id+' is in a settlement');
  }
 }
 for(const q of QUESTS.filter(q=>q.region===region&&q.targetCampId&&q.location)){
  const c=content.camps.find(c=>c.id===q.targetCampId);
  assert.ok(c,q.id+' lost its target');assert.equal(q.target,c.type,q.id);
  assert.deepEqual([q.location.x,q.location.y],[c.x,c.y],q.id+' points to an old camp');
 }
});
