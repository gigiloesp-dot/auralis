import test from 'node:test';
import assert from 'node:assert/strict';
import {monsterKind} from '../js/monsters/monsters.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {DUNGEONS,createDungeonContent} from '../js/dungeons/dungeonData.js';
import {generateArenaContent} from '../js/world/arena.js';
import {restoredLivingHp} from '../js/monsters/health.js';

test('Forest solo bosses keep their established HP and use 40% attack at any level',()=>{
 const forest=getRegionContent('forest');
 let affected=0;
 for(const d of forest.bosses){
  // Non-forest host isolates the new level reduction without removing the
  // pre-existing overworld Forest reduction.
  const before=monsterKind(d,'north'),now=monsterKind(d);
  const target=d.level>=10&&d.level<=25;
  assert.deepEqual(now,{...before,hp:target?Math.round(before.hp*.40):before.hp,attack:before.attack/2.5},d.id);
  if(target)affected++;
 }
 assert.ok(affected>0);
 for(const child of DUNGEONS)for(const mode of ['easy','medium','hard']){
  const content=createDungeonContent(child.id,mode);
  for(const d of content.bosses){
   const before=monsterKind(d,'north'),actual=monsterKind(d,content.region);
   assert.deepEqual(actual,{...before,hp:content.region==='forest'&&d.level>=10&&d.level<=25?Math.round(before.hp*.40):before.hp,attack:content.region==='forest'?before.attack/2.5:before.attack},d.id+' '+mode);
  }
  for(const d of content.camps.flatMap(c=>c.spawns))assert.deepEqual(monsterKind(d,content.region),monsterKind(d,'north'),d.id);
 }
 for(const level of [9,10,20,25,26,56]){
  const content=generateArenaContent({level}),[boss]=content.bosses;
  const before=monsterKind(boss,'north');
  assert.deepEqual(monsterKind(boss,content.region),{...before,hp:level>=10&&level<=25?Math.round(before.hp*.40):before.hp,attack:before.attack/2.5});
 }
 for(const mode of ['easy','medium','hard']){
  const c=createDungeonContent('viper-keep',mode),[d]=c.bosses;
  const before=monsterKind(d,'north');
  assert.deepEqual(monsterKind(d,c.region),{...before,attack:before.attack/2.5});
 }
});

test('saved wounded early boss keeps the same health percentage and death state is not reset',()=>{
 const content=createDungeonContent('dungeon3','hard'),[d]=content.bosses;
 const before=monsterKind(d,'north'),after=monsterKind(d,content.region);
 assert.ok(after.hp<before.hp);
 assert.equal(restoredLivingHp({hp:before.hp/2,maxHp:before.hp,healthAt:1000,recoverAfter:6000},after.hp,6000),after.hp/2);
});
