import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter} from '../js/characters/Character.js';
import {itemDefinition,equipItem} from '../js/equipment/items.js';
import {assignDungeonLootClasses} from '../js/monsters/loot.js';
import {finalizeEncounterLoot,rollEncounterLoot} from '../js/monsters/encounterLoot.js';
import {MonsterSystem} from '../js/monsters/MonsterSystem.js';
import {createCatacombContent} from '../js/dungeons/catacombData.js';
import {createGalaSanctum} from '../js/dungeons/galaSanctum.js';
import {createViperKeep} from '../js/dungeons/viperKeep.js';
import {createDungeonContent} from '../js/dungeons/dungeonSystem.js';
import {generateArenaContent} from '../js/world/arena.js';
import {createGroundDrops,pickupGroundDrop} from '../js/loot/groundLoot.js';
import {Save} from '../js/systems/save.js';
import {consumableEventRoll} from '../js/loot/groundConsumables.js';

const classes=['warrior','archer','mage','paladin','assassin','cannoneer'];
const hero={classId:'archer',level:56};
const monster={key:'dungeon:boss'};
const at=1700000000000;
const weapon={id:'weapon_archer_11',rarity:'legendary',quantity:1,affix:'critical20'};
const pick=(outcome,other)=> (_key,_at,salt)=>salt.endsWith(':type')?outcome:other;
const classOf=item=>itemDefinition(item).allowedClasses[0];

test('60% own class or 40% one of five other classes without changing item level, rarity or affix',()=>{
 assert.deepEqual(assignDungeonLootClasses([weapon],hero,monster,at,pick(.599999,0)),[weapon]);
 for(const classId of classes){
  const character={classId};
  assert.equal(classOf(assignDungeonLootClasses([weapon],character,monster,at,pick(0,0))[0]),classId);
  const seen=new Set();
  for(let i=0;i<5;i++){
   const [drop]=assignDungeonLootClasses([weapon],character,monster,at,pick(.6,(i+.01)/5));
   assert.notEqual(classOf(drop),classId);
   assert.deepEqual([itemDefinition(drop).slot,itemDefinition(drop).level,drop.rarity,drop.quantity,drop.affix],['weapon',56,'legendary',1,'critical20']);
   seen.add(classOf(drop));
  }
  assert.deepEqual([...seen].sort(),classes.filter(id=>id!==classId).sort());
 }
 const counts=Object.fromEntries(classes.map(c=>[c,0]));
 for(let i=0;i<10000;i++){const [drop]=assignDungeonLootClasses([weapon],hero,monster,at+i);counts[classOf(drop)]++;}
 assert.ok(Math.abs(counts.archer/10000-.60)<.022);
 for(const id of classes.filter(id=>id!=='archer'))assert.ok(Math.abs(counts[id]/10000-.08)<.013);
});

test('outdoor scope is untouched; actual dungeon types enable assignment and armor is assigned while special or class-only loot stays identical',()=>{
 const drops=[weapon,{id:'shield_11',rarity:'legendary',quantity:1,affix:'critical20'},{id:'chest_11',rarity:'epic',quantity:1},{id:'galaJewelry_54_ring_draining',rarity:'epic',quantity:1},{id:'galaKeyPart40',rarity:'common',quantity:2}];
 for(const content of [undefined,{id:'forest'},{id:'desert',dungeon:false}]){
  assert.equal(finalizeEncounterLoot(hero,content,monster,at,drops,()=>assert.fail('outdoor RNG call')),drops);
 }
 const contentTypes=[createDungeonContent('dungeon1','easy'),createDungeonContent('dungeon14','easy'),createCatacombContent('catacomb-troy',1),createViperKeep('easy'),createGalaSanctum('hard'),generateArenaContent(hero)];
 for(const content of contentTypes){
  assert.equal(content.dungeon,true);
  const result=finalizeEncounterLoot(hero,content,monster,at,drops,pick(.6,0));
  assert.equal(classOf(result[0]),'warrior');
  assert.equal(classOf(result[2]),'warrior');
  assert.deepEqual([result[1],...result.slice(3)],[drops[1],...drops.slice(3)]);
 }
 assert.deepEqual(finalizeEncounterLoot({classId:'paladin'},contentTypes[0],monster,at,[drops[1],...drops.slice(3)],()=>assert.fail('fixed loot RNG call')),[drops[1],...drops.slice(3)]);
 assert.equal(rollEncounterLoot(hero,{boss:true,bossType:'arena',loot:'other',level:56},()=>.99).filter(i=>itemDefinition(i)?.slot==='weapon').every(i=>classOf(i)==='archer'),true,'public source roller is unchanged without live dungeon finalization');
});

test('live Gala boss kill assigns each tripled weapon independently but never triples Gala jewelry',()=>{
 const realNow=Date.now,realRandom=Math.random;
 const content=createGalaSanctum('hard'),boss=content.bosses[0];
 const character=createCharacter({name:'LootQA',classId:'archer',level:56,region:content.id,x:boss.x,y:boss.y});
 const node=()=>{const o={visible:true,x:0,y:0};for(const k of ['setDepth','setOrigin','setScale','add','destroy','setRotation'])o[k]=()=>o;o.setVisible=v=>{o.visible=v;return o;};o.setPosition=(x,y)=>{o.x=x;o.y=y;return o;};return o;};
 let drops;const scene={axis:{x:0,y:0},obstacles:[],groundLoot:{dropMonster:(_m,items)=>{drops=items;}},add:Object.fromEntries(['ellipse','container','triangle','circle','rectangle','text'].map(k=>[k,node])),tweens:{add(){}}};
 const system=new MonsterSystem(scene,character,()=>{},content),target=system.monsters.find(m=>m.id===boss.id);
 try{
  let now=at;
  const types=()=>Array.from({length:3},(_,i)=>consumableEventRoll(target.key,now,'dungeon-class-v1:'+i+':type')<.6);
  while(new Set(types()).size!==2||consumableEventRoll(target.key,now,'gala-jewelry-v1-count')>=.25)now++;
  const rolls=[.99,.99,0,0];Date.now=()=>now;Math.random=()=>rolls.shift()??.99;
  assert.equal(system.hit(target,1e9,100),true);
  const weapons=drops.filter(i=>itemDefinition(i)?.slot==='weapon'),jewelry=drops.filter(i=>i.id.startsWith('galaJewelry_'));
  assert.equal(weapons.length,3);
  assert.deepEqual(weapons.map(i=>classOf(i)==='archer'),types());
  assert.equal(jewelry.length,consumableEventRoll(target.key,now,'gala-jewelry-v1-count')<.05?2:1);
 }finally{system.destroy();Date.now=realNow;Math.random=realRandom;}
});

test('new dungeon armor keeps its real class restriction through ground pickup, while old armor stays universal',()=>{
 const archer=createCharacter({name:'LootQA',classId:'archer',level:56,x:1000,y:1000});
 const [foreign]=assignDungeonLootClasses([{id:'chest_11',rarity:'epic',quantity:1}],archer,monster,at,pick(.61,0));
 assert.equal(classOf(foreign),'warrior');
 assert.equal(itemDefinition({id:foreign.id}).allowedClasses,undefined);
 const now=Date.now(),id=createGroundDrops(archer,{id:'drop-source',x:1000,y:1000},[foreign],now,{now}).ids[0];
 const restored=createCharacter(Save.normalize(archer));
 assert.ok(pickupGroundDrop(restored,id,{now,save:()=>true}).ok);
 assert.equal(restored.inventory[0].dungeonClass,'warrior');
 assert.equal(equipItem(restored,0).reason,'class');
 const owner=createCharacter({...restored,classId:'warrior'});
 assert.equal(equipItem(owner,0).ok,true);
});
