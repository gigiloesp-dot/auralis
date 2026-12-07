import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter} from '../js/characters/Character.js';
import {GALA_SANCTUM,GALA_MODES,galaKeyCount,tripleGalaLoot} from '../js/dungeons/galaSanctum.js';
import {canEnterDungeon,enterDungeon,leaveDungeon,dungeonContentForHero,dungeonExitPortalState,recordDungeonBossKill,createDungeonContent} from '../js/dungeons/dungeonSystem.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {worldWalkable} from '../js/world/chunkGeometry.js';
import {monsterKind} from '../js/monsters/monsters.js';
import {monsterArt} from '../js/assets/monsterArt.js';
import {Save} from '../js/systems/save.js';
const at=1700000000000,id=GALA_SANCTUM.id;
const fresh=(inventory=[])=>createCharacter({name:'SanctumQA',level:1,...GALA_SANCTUM.returnLocation,inventory});
test('the Eldoras door requires only its matching key, consumes 1, and rolls back a failed save',()=>{
 const h=fresh([{id:'galaKey40',quantity:2},{id:'galaKey54',quantity:1}]);
 assert.equal(canEnterDungeon(h,id,'medium').reason,'key');
 const previous=JSON.stringify(h);
 assert.equal(enterDungeon(h,id,'easy',at,()=>false).reason,'storage');assert.equal(JSON.stringify(h),previous);
 assert.equal(enterDungeon(h,id,'easy',at,()=>{throw Error('offline');}).reason,'storage');assert.equal(JSON.stringify(h),previous);
 const entered=enterDungeon(h,id,'easy',at,()=>{assert.match(h.region,/gala-sanctum:easy$/);return true;});
 assert.ok(entered.ok);assert.equal(galaKeyCount(h,'galaKey40'),1);assert.equal(galaKeyCount(h,'galaKey54'),1);
 assert.equal(canEnterDungeon(h,id,'hard',at).reason,'inside');
 assert.equal(dungeonContentForHero(Save.normalize(h)).galaTier,40);
 Object.assign(h,leaveDungeon(h).destination);
 assert.deepEqual({x:h.x,y:h.y,region:h.region},GALA_SANCTUM.returnLocation);
 assert.ok(enterDungeon(h,id,'hard',at,()=>true).ok);
 assert.equal(galaKeyCount(h,'galaKey54'),0);
 assert.equal(galaKeyCount(h,'galaKey40'),1);
});
test('three traversable routes reach a single painted dragon and return to the pictured castle',()=>{
 const c=getRegionContent('ancient');
 assert.ok(worldWalkable(c,GALA_SANCTUM.x,GALA_SANCTUM.y,12));
 assert.ok(worldWalkable(c,GALA_SANCTUM.returnLocation.x,GALA_SANCTUM.returnLocation.y,12));
 const routes=[];
 for(const [difficulty,mode] of Object.entries(GALA_MODES)){
  const area=createDungeonContent(id,difficulty),b=area.bosses[0],k=monsterKind(b);
  assert.equal(area.galaTier,mode.level);assert.equal(k.hp,mode.bossHp);
  assert.equal(area.bosses.length,1);assert.equal(monsterArt(b.type,k,b).key,'aur203-monster-cinder-frill-wyrmling');
  for(const {points:[a,b]} of area.roads)for(let i=0;i<=30;i++)assert.ok(worldWalkable(area,a.x+(b.x-a.x)*i/30,a.y+(b.y-a.y)*i/30,12));
  for(const p of [area.entry,b,...area.camps.flatMap(c=>c.spawns)])assert.ok(worldWalkable(area,p.x,p.y,12));
  routes.push(JSON.stringify(area.roads));
 }
 assert.equal(new Set(routes).size,3);
});
test('boss completion records once, exposes the exit and grants triple configured completion XP',()=>{
 const h=fresh([{id:'galaKey40',quantity:1}]);h.level=40;
 const run=enterDungeon(h,id,'easy',at,()=>true),c=run.content;
 const result=recordDungeonBossKill(h,id,'easy',c.bosses[0].id,at+1);
 assert.ok(result.completed);assert.ok(result.xpAwarded>0);
 assert.ok(dungeonExitPortalState(h,c));
 assert.equal(recordDungeonBossKill(h,id,'easy',c.bosses[0].id,at+2).reason,'duplicate');
 assert.deepEqual(tripleGalaLoot([{id:'galaKeyPart40',quantity:2},{id:'copperRing',quantity:1}]).map(i=>i.quantity),[6,1,1,1]);
});
