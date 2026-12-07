import test from 'node:test';
import assert from 'node:assert/strict';
import {VIPER_KEEP,VIPER_MODES,viperRunsLeft,viperLoot} from '../js/dungeons/viperKeep.js';
import {canEnterDungeon,createDungeonContent,dungeonContentForHero,dungeonExitPortalState,enterDungeon,leaveDungeon,recordDungeonBossKill,DUNGEONS} from '../js/dungeons/dungeonSystem.js';
import {recordDungeonMinionKill} from '../js/dungeons/dungeonSession.js';
import {createCharacter} from '../js/characters/Character.js';
import {worldWalkable} from '../js/world/chunkGeometry.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {monsterArt} from '../js/assets/monsterArt.js';
import {monsterKind} from '../js/monsters/monsters.js';
import {dungeonInteriorStyle} from '../js/world/render/DungeonInteriorArt.js';
const at=Date.parse('2026-12-07T22:59:49Z'),midnight=Date.parse('2026-12-07T23:00:00Z'),id=VIPER_KEEP.id;
const fresh=(level=56)=>createCharacter({level,region:'forest',x:VIPER_KEEP.returnLocation.x,y:VIPER_KEEP.returnLocation.y});
test('Velaron portal; level gates and Madrid midnight shared by every colour',()=>{
 const low=fresh(34);assert.equal(canEnterDungeon(low,id,'easy',at).requiredLevel,35);
 const h=fresh(35);assert.equal(enterDungeon(h,id,'medium',at).requiredLevel,45);
 assert.equal(enterDungeon(h,id,'hard',at).requiredLevel,55);
 assert.equal(viperRunsLeft(h,at),3);
 h.x-=350;assert.equal(enterDungeon(h,id,'easy',at).reason,'distance');h.x=VIPER_KEEP.returnLocation.x;
 for(const [i,mode] of Object.keys(VIPER_MODES).entries()){
  h.level=56;const result=enterDungeon(h,id,mode,at+i);assert.ok(result.ok);Object.assign(h,result.destination);
  assert.equal(enterDungeon(h,id,mode,at+i).reason,'inside');
  Object.assign(h,leaveDungeon(h).destination);
  assert.equal(viperRunsLeft(h,at+i),2-i);
 }
 assert.equal(enterDungeon(h,id,'easy',at+4).reason,'daily');
 assert.equal(viperRunsLeft(createCharacter(JSON.parse(JSON.stringify(h))),at+4),0);
 assert.equal(viperRunsLeft(h,midnight),3);
 assert.ok(enterDungeon(h,id,'hard',midnight).ok);
 assert.equal(viperRunsLeft(h,at),2,'moving the clock backwards does not grant another set');
});
test('each color has a continuous, distinct route from the door to a different colored serpent',()=>{
 const h=fresh(),forest=getRegionContent('forest');
 assert.deepEqual([VIPER_KEEP.x,VIPER_KEEP.y],[8163,12539]);
 assert.ok(worldWalkable(forest,h.x,h.y,25));assert.ok(worldWalkable(forest,VIPER_KEEP.x,VIPER_KEEP.y,12));
 assert.equal(canEnterDungeon({...h,x:7982,y:12803},id,'easy',at).reason,'distance');
 const routes=[];
 for(const [mode,config] of Object.entries(VIPER_MODES)){
  const c=createDungeonContent(id,mode);
  assert.equal(c.camps.length,9);assert.equal(c.camps.flatMap(x=>x.spawns).length,45);
  assert.equal(c.bosses.length,1);const [boss]=c.bosses,k=monsterKind(boss);
  assert.equal(boss.type,'desertSnake');assert.equal(k.level,config.level);assert.equal(k.hp,Math.round(config.bossHp*.65));assert.equal(k.bodyTint,config.tint);assert.equal(monsterArt(boss.type,k,boss).key,'task10-boss-desert-mini-7');
  for(const enemy of [boss,...c.camps.flatMap(c=>c.spawns)]){
   const before=monsterKind({...enemy,dungeonId:'balance-reference'}),after=monsterKind(enemy);
   assert.equal(after.hp,Math.round(before.hp*.65));assert.equal(after.attack,Math.round(before.attack*.65));
   assert.equal(after.defense,before.defense);assert.equal(after.xp,before.xp);assert.equal(after.gold,before.gold);
  }
  assert.equal(dungeonInteriorStyle(c).id,'viper-'+config.names.en.toLowerCase());
  for(const {points:[a,b]} of c.roads)for(let j=0;j<=32;j++)assert.ok(worldWalkable(c,a.x+(b.x-a.x)*j/32,a.y+(b.y-a.y)*j/32,12));
  for(const p of [c.entry,boss,...c.camps.flatMap(c=>c.spawns)])assert.ok(worldWalkable(c,p.x,p.y,12));
  routes.push(JSON.stringify(c.roads.map(r=>r.points)));
 }
 assert.equal(new Set(routes).size,3);
 assert.equal(DUNGEONS.length,17);
});
test('reload keeps the same run and each paid run starts fresh; boss XP and exit are granted once',()=>{
 const h=fresh(55),first=enterDungeon(h,id,'hard',at);
 Object.assign(h,first.destination);
 const mob=first.content.camps[0].spawns[0],boss=first.content.bosses[0];
 recordDungeonMinionKill(h,first.content,mob.id,at+1);
 const restored=createCharacter(JSON.parse(JSON.stringify(h))),content=dungeonContentForHero(restored);
 assert.equal(content.id,first.content.id);
 assert.equal(viperRunsLeft(restored,at+2),2);
 assert.ok(restored.dungeonSession.killedMinions.includes(mob.id));
 assert.equal(dungeonExitPortalState(restored,content),null);
 const result=recordDungeonBossKill(restored,id,'hard',boss.id,at+2);
 assert.ok(result.rewarded&&result.xpAwarded>0);
 assert.ok(dungeonExitPortalState(restored,content));
 assert.equal(recordDungeonBossKill(restored,id,'hard',boss.id,at+2).reason,'duplicate');
 Object.assign(restored,leaveDungeon(restored).destination);
 const second=enterDungeon(restored,id,'hard',at+3);assert.ok(second.ok);
 assert.deepEqual(restored.dungeonSession.killedMinions,[]);
 assert.notEqual(restored.dungeonSession.visitId,h.dungeonSession.visitId);
});
test('loot ×3 preserves gear as separate physical pieces and multiplies stackable quantities',()=>{
 const gear={id:'rustySword',rarity:'epic',quantity:1},stack={id:'wolfFang',rarity:'common',quantity:2};
 const drops=viperLoot([gear,stack],true);
 assert.equal(drops.filter(x=>x.id===gear.id&&x.quantity===1).length,3);
 assert.equal(drops.find(x=>x.id===stack.id).quantity,6);
 assert.equal(drops.filter(x=>x.id.endsWith('RefinementScroll')&&x.quantity===3).length,2);
});
