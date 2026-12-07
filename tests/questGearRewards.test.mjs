import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter} from '../js/characters/Character.js';
import {addItem,equipItem,itemDefinition} from '../js/equipment/items.js';
import {inventoryCapacity} from '../js/equipment/bagExpansion.js';
import {QUEST_GEAR_MILESTONES} from '../js/quests/questGearRewards.js';
import {QUESTS,acceptQuest,claimQuest,questDefinition,questGearReward,questProgress,questTurnInNpcId,recordEvent} from '../js/quests/quests.js';
const classes=['warrior','archer','assassin','paladin','mage','cannoneer'];
const milestones={forest:[25,22,21],north:[38,38,37],ancient:[42,42,42],desert:[56,56,56]};

function complete(q,hero){
 hero.quests=Object.fromEntries((q.requires||[]).map(id=>[id,{state:'claimed',progress:99}]));
 assert.equal(acceptQuest(hero,q.id,q.npcId),true,q.id);
 if(q.itemId)assert.equal(addItem(hero,{id:q.itemId,rarity:'common',quantity:q.quantity||q.required||1}),true,q.id);
 if(q.type!=='collect')for(let i=0;i<(q.required||1);i++){
  const type=q.type==='deliver'?'talk':q.type;
  assert.equal(recordEvent(hero,type,{region:q.region,id:q.target,npcId:q.target,type:q.target,campId:q.targetCampId,speciesId:q.targetSpeciesId}),true,q.id);
 }
 assert.equal(questProgress(hero,q.id).state,'completed',q.id);
}

test('all four regional milestones award a wearable weapon and four separate armor pieces to every class; shield is paladin-only',()=>{
 for(const {region,level,quests} of QUEST_GEAR_MILESTONES){
  const [cap,weapon,armor]=milestones[region];assert.equal(level,cap);
  assert.equal(new Set(Object.values(quests)).size,6);
  for(const [id,slot] of Object.entries(quests)){
   const q=questDefinition(id);
   assert.ok(q&&!q.daily&&!q.repeat,q?.id??id);assert.equal(q.region,region);
   assert.ok(q.level<=level,q.id);assert.ok(!q.reward,q.id);
   for(const classId of classes){
    const hero=createCharacter({classId,level:q.level,region,inventory:[],quests:{}});
    const reward=questGearReward(hero,q);
    if(slot==='shield'&&classId!=='paladin'){assert.equal(reward,null);continue;}
    const def=itemDefinition(reward);
    assert.equal(def.slot,slot);assert.equal(def.level,slot==='weapon'?weapon:armor);
    if(def.allowedClasses)assert.ok(def.allowedClasses.includes(classId));
    assert.deepEqual(reward,{id:reward.id,quantity:1,rarity:slot==='weapon'?'uncommon':'common'});
    const gold=hero.gold;
    complete(q,hero);
    assert.equal(claimQuest(hero,q.id,questTurnInNpcId(q)).ok,true,q.id);
    assert.equal(hero.gold-gold,q.gold||0);
    const index=hero.inventory.findIndex(i=>i.id===reward.id);
    assert.ok(index>=0,q.id);
    assert.equal(hero.inventory[index].rarity,reward.rarity);
    assert.equal(claimQuest(hero,q.id,questTurnInNpcId(q)).ok,false);
    hero.level=cap;assert.deepEqual(equipItem(hero,index),{ok:true,slot});
   }
  }
 }
});

test('full bag leaves quest and rewards untouched; freeing a slot permits exactly one award',()=>{
 const q=questDefinition('forest_contract_7'),hero=createCharacter({classId:'archer',level:22,region:'forest',inventory:[],quests:{}});
 complete(q,hero);
 const reward=questGearReward(hero,q);
 hero.inventory=Array.from({length:inventoryCapacity(hero)},()=>({id:'rustySword',rarity:'common',quantity:1}));
 const before=JSON.stringify(hero);
 assert.deepEqual(claimQuest(hero,q.id,questTurnInNpcId(q)),{ok:false,reason:'full'});
 assert.equal(JSON.stringify(hero),before);
 hero.inventory.pop();
 assert.equal(claimQuest(hero,q.id,questTurnInNpcId(q)).ok,true);
 assert.equal(hero.inventory.filter(i=>i.id===reward.id).length,1);
});

test('repeatables, daily quests, and old claimed records never pay new gear',()=>{
 const hero=createCharacter({classId:'paladin',level:56,quests:{forest_contract_7:{state:'claimed',progress:99}}});
 for(const q of QUESTS.filter(q=>q.daily||q.repeat))assert.equal(questGearReward(hero,q),null);
 assert.equal(claimQuest(hero,'forest_contract_7').ok,false);
});
