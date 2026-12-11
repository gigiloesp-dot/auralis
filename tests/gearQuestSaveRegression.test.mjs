import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter} from '../js/characters/Character.js';
import {EQUIPMENT_SLOTS} from '../js/equipment/armor.js';
import {equipItem} from '../js/equipment/items.js';
import {testGearOptions,testGearPatch} from '../js/systems/testGear.js';
import {Save} from '../js/systems/save.js';
import {questProgress} from '../js/quests/quests.js';
const store=new Map();
globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};

test('every selectable gear and rarity reloads on all classes without disturbing another slot or a pending quest',t=>{
 const untouched={x:300,y:400,level:7,gold:40,name:'Other'};
 assert.ok(Save.write(untouched,2));
 const savedOther=store.get(Save.key(2));
 let combinations=0;
 for(const classId of ['archer','assassin','cannoneer','mage','paladin','warrior']){
  const hero=createCharacter({name:'Regression '+classId,classId,level:56,x:1000,y:1100,
   quests:{forestWolves:{state:'completed',progress:5}}});
  assert.equal(questProgress(hero,'forestWolves').state,'completed');
  for(const slot of EQUIPMENT_SLOTS)for(const {id,rarities} of testGearOptions(hero,slot))for(const rarity of rarities){
   const {patch}=testGearPatch(hero,id,rarity);
   assert.ok(patch,classId+'/'+id+'/'+rarity);
   const itemHero={...hero,...patch,equipment:{...hero.equipment}};
   assert.deepEqual(equipItem(itemHero,itemHero.inventory.length-1),{ok:true,slot});
   assert.ok(Save.write(itemHero,1));
   const restored=createCharacter(Save.load(1));
   assert.equal(restored.classId,classId);
   assert.equal(restored.level,56);
   assert.equal(questProgress(restored,'forestWolves').state,'completed');
   assert.equal(restored.equipment[slot].id,itemHero.equipment[slot].id);
   assert.equal(restored.equipment[slot].rarity,rarity);
   assert.deepEqual(restored.equipment[slot].affix,itemHero.equipment[slot].affix);
   assert.equal(store.get(Save.key(2)),savedOther);
   combinations++;
  }
 }
 assert.ok(combinations>900);
 t.diagnostic(combinations+' gear/class/rarity combinations');
});

test('all classes can save, reload, finish and leave all 51 dungeon variants',async t=>{
 const {DUNGEONS,DIFFICULTIES,enterDungeon,leaveDungeon,recordDungeonBossKill,dungeonExitPortalState}
   =await import('../js/dungeons/dungeonSystem.js');
 const classes=['archer','assassin','cannoneer','mage','paladin','warrior'];
 let visits=0;
 for(const classId of classes)for(const d of DUNGEONS)for(const mode of Object.keys(DIFFICULTIES)){
  const hero=createCharacter({name:'Dungeon '+classId,classId,level:56,x:d.x,y:d.y,region:d.region});
  const entry=enterDungeon(hero,d.id,mode);
  const scope=classId+'/'+d.id+'/'+mode;
  assert.ok(entry.ok,scope);
  Object.assign(hero,entry.destination);
  assert.ok(Save.write(hero,3),scope);
  const resumed=createCharacter(Save.load(3));
  assert.equal(resumed.classId,classId,scope);
  assert.equal(resumed.dungeonSession.difficulty,mode,scope);
  assert.equal(dungeonExitPortalState(resumed,entry.content),null,scope);
  const now=Date.now();
  for(const boss of entry.content.bosses)assert.ok(recordDungeonBossKill(resumed,d.id,mode,boss.id,now).ok,scope);
  assert.ok(dungeonExitPortalState(resumed,entry.content),scope);
  const gold=resumed.gold;
  assert.ok(Save.write(resumed,3),scope);
  const completed=createCharacter(Save.load(3));
  assert.equal(completed.gold,gold,scope);
  assert.ok(dungeonExitPortalState(completed,entry.content),scope);
  const [first]=entry.content.bosses;
  assert.equal(recordDungeonBossKill(completed,d.id,mode,first.id,now+1).ok,false,scope);
  assert.equal(completed.gold,gold,scope);
  assert.deepEqual(leaveDungeon(completed).destination,{region:d.region,x:d.x,y:d.y+80},scope);
  visits++;
 }
 assert.equal(visits,306);
 t.diagnostic(visits+' class/dungeon/difficulty save and return combinations');
});
