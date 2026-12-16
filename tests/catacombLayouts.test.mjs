import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
 CATACOMBS,CATACOMB_MINION_RESPAWN_MS,CATACOMB_BOSS_RESPAWN_MS,
 createCatacombContent,
} from '../js/dungeons/catacombData.js';
import {monsterKind,MONSTER_TYPES} from '../js/monsters/monsters.js';
import {movementProfile} from '../js/monsters/movementProfiles.js';
import {worldWalkable} from '../js/world/chunkGeometry.js';
import {monsterArt} from '../js/assets/monsterArt.js';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function walkableLeg(content,from,to,r=21){
 const samples=Math.ceil(dist(from,to)/22);
 for(let i=0;i<=samples;i++){
  const t=samples?i/samples:0;
  assert.ok(worldWalkable(content,from.x+(to.x-from.x)*t,from.y+(to.y-from.y)*t,r),content.id+' obstructed tunnel');
 }
}

test('three themed loops, five connected levels apiece and exactly 100 compact groups per themed catacomb',()=>{
 assert.deepEqual(CATACOMBS.map(d=>[d.region,d.level]),[['north',25],['ancient',37],['desert',41]]);
 assert.equal(new Set(CATACOMBS.map(d=>d.theme)).size,3);
 assert.throws(()=>createCatacombContent('catacomb-beast',0));
 assert.throws(()=>createCatacombContent('catacomb-beast',6));
 const paths=new Set(),ids=new Set();
 for(const definition of CATACOMBS){
  let camps=0,previous=0;
  for(let floor=1;floor<=5;floor++){
   const content=createCatacombContent(definition.id,floor);
   assert.equal(content,createCatacombContent(definition.id,floor));
   assert.ok(content.dungeon&&content.farmCatacomb&&content.level>previous);
   previous=content.level;
   assert.equal(content.camps.length,20);
   camps+=content.camps.length;
   assert.equal(content.bosses.length,floor===5?1:0);
   assert.equal(!!content.exit,floor===1);
   assert.equal(!!content.quickExit,floor===5);
   const path=content.loopWaypoints;
   assert.deepEqual(path[0],path[path.length-1]);
   paths.add(JSON.stringify(path));
   for(const road of content.roads)for(let i=1;i<road.points.length;i++)walkableLeg(content,road.points[i-1],road.points[i]);
   for(const [index,camp] of content.camps.entries()){
    assert.ok(camp.spawns.length===3||camp.spawns.length===4);
    assert.ok(camp.radius<=70);
    assert.ok(!ids.has(camp.id));ids.add(camp.id);
    assert.equal(camp.level,content.level);
    for(const neighbor of content.camps.slice(index+1))assert.ok(dist(camp,neighbor)>=300);
    for(const [i,m] of camp.spawns.entries()){
     assert.ok(Object.hasOwn(MONSTER_TYPES,m.type));
     assert.ok(!ids.has(m.id));ids.add(m.id);
     assert.equal(m.respawnMs,CATACOMB_MINION_RESPAWN_MS);
     assert.ok(m.farmCatacomb);
     assert.ok(dist(m,camp)<camp.radius);
     const r=movementProfile(monsterKind(m)).collisionRadius;
     assert.ok(worldWalkable(content,m.x,m.y,r));
     for(const other of camp.spawns.slice(i+1))assert.ok(dist(m,other)>r+movementProfile(monsterKind(other)).collisionRadius);
    }
   }
   for(const p of [content.entry,content.exit,content.quickExit,...content.floorLinks].filter(Boolean)){
    assert.ok(worldWalkable(content,p.x,p.y,24));
    assert.ok(content.camps.every(c=>dist(c,p)>c.radius+120));
   }
   for(const link of content.floorLinks){
    const dest=createCatacombContent(definition.id,link.toFloor);
    const reverse=dest.floorLinks.find(back=>back.toFloor===floor);
    assert.ok(reverse&&reverse.direction!==link.direction);
    assert.ok(worldWalkable(dest,reverse.landing.x,reverse.landing.y,24));
    assert.ok(dist(reverse,reverse.landing)>Math.max(95,reverse.radius));
   }
   for(const boss of content.bosses){
    assert.ok(Object.hasOwn(MONSTER_TYPES,boss.type));
    assert.ok(!ids.has(boss.id));ids.add(boss.id);
    assert.ok(boss.farmCatacomb&&boss.bossType==='dungeon');
    assert.equal(boss.respawnMs,CATACOMB_BOSS_RESPAWN_MS);
    assert.ok(monsterArt(boss.type,monsterKind(boss),{...boss,id:boss.artSourceId}),'reuses existing boss art');
    assert.ok(worldWalkable(content,boss.x,boss.y,44));
    assert.ok(content.camps.every(c=>dist(c,boss)>c.radius+boss.leashRadius));
   }
  }
  assert.equal(camps,100);
 }
 assert.equal(paths.size,15,'each floor has actual geometric differences');
});
