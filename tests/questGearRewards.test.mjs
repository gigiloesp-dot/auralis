import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter} from '../js/characters/Character.js';
import {addItem,equipItem,itemDefinition} from '../js/equipment/items.js';
import {inventoryCapacity} from '../js/equipment/bagExpansion.js';
import {QUEST_GEAR_MILESTONES} from '../js/quests/questGearRewards.js';
import {QUESTS,acceptQuest,claimQuest,questDefinition,questGearRewards,questProgress,questTurnInNpcId,recordEvent} from '../js/quests/quests.js';
const classes=['warrior','archer','assassin','paladin','mage','cannoneer'];
const milestones={forest:[25,22,21],north:[38,38,37],ancient:[42,42,42],desert:[56,56,56]};

function complete(q,hero){
 for(const id of q.requires||[])hero.quests[id]??={state:'claimed',progress:99};
 assert.equal(acceptQuest(hero,q.id,q.npcId),true,q.id);
 if(q.itemId)assert.equal(addItem(hero,{id:q.itemId,rarity:'common',quantity:q.quantity||q.required||1}),true,q.id);
 if(q.type!=='collect')for(let i=0;i<(q.required||1);i++){
  const type=q.type==='deliver'?'talk':q.type;
  assert.equal(recordEvent(hero,type,{region:q.region,id:q.target,npcId:q.target,type:q.target,campId:q.targetCampId,speciesId:q.targetSpeciesId}),true,q.id);
 }
 assert.equal(questProgress(hero,q.id).state,'completed',q.id);
}

test('all four maps give each class its four gray pieces and a green weapon over two quests',()=>{
 for(const {region,level,quests} of QUEST_GEAR_MILESTONES){
  const [cap,weapon,armor]=milestones[region];assert.equal(level,cap);
  const anchors=Object.entries(quests).filter(([,slot])=>['weapon','chest'].includes(slot));
  assert.equal(anchors.length,2);
  for(const [id,slot] of Object.entries(quests)){
   const q=questDefinition(id);
   assert.ok(q&&!q.daily&&!q.repeat,q?.id??id);assert.equal(q.region,region);
   assert.ok(q.level<=level,q.id);assert.ok(!q.reward,q.id);
   for(const classId of classes){
    const hero=createCharacter({classId,level:q.level,region,inventory:[],quests:{}});
    const rewards=questGearRewards(hero,q);
    const slots=slot==='chest'?['chest','pants','gloves','boots']:slot==='weapon'?
     (classId==='paladin'?['weapon','shield']:['weapon']):[];
    assert.deepEqual(rewards.map(r=>itemDefinition(r).slot),slots,q.id);
    for(const reward of rewards){
     const def=itemDefinition(reward);
     assert.equal(def.level,def.slot==='weapon'?weapon:armor);
     if(def.allowedClasses)assert.ok(def.allowedClasses.includes(classId));
     assert.deepEqual(reward,{id:reward.id,quantity:1,rarity:def.slot==='weapon'?'uncommon':'common'});
    }
    const gold=hero.gold;
    complete(q,hero);
    assert.equal(claimQuest(hero,q.id,questTurnInNpcId(q)).ok,true,q.id);
    assert.equal(hero.gold-gold,q.gold||0);
    assert.deepEqual(hero.inventory,rewards);
    assert.equal(claimQuest(hero,q.id,questTurnInNpcId(q)).ok,false);
    hero.level=cap;
    for(const reward of rewards){
     const index=hero.inventory.findIndex(i=>i.id===reward.id);
     assert.ok(index>=0,q.id);
     assert.deepEqual(equipItem(hero,index),{ok:true,slot:itemDefinition(reward).slot});
    }
   }
  }
 }
});

test('one slot short leaves the whole armor bundle, XP and gold unclaimed',()=>{
 const q=questDefinition('task10-city-outpost'),hero=createCharacter({classId:'archer',level:25,region:'forest',inventory:[],quests:{}});
 complete(q,hero);
 const rewards=questGearRewards(hero,q);
 hero.inventory=Array.from({length:inventoryCapacity(hero)-3},()=>({id:'rustySword',rarity:'common',quantity:1}));
 const before=JSON.stringify(hero);
 assert.deepEqual(claimQuest(hero,q.id,questTurnInNpcId(q)),{ok:false,reason:'full'});
 assert.equal(JSON.stringify(hero),before);
 hero.inventory.pop();
 assert.equal(claimQuest(hero,q.id,questTurnInNpcId(q)).ok,true);
 assert.deepEqual(hero.inventory.slice(-4),rewards);
 const restored=createCharacter(JSON.parse(JSON.stringify(hero)));
 assert.deepEqual(questGearRewards(restored,questDefinition('forest_contract_8')),[]);
});

test('pre-update claims keep earned pieces and can still complete the set without duplicates',()=>{
 const armor=questDefinition('task10-city-outpost'),pants=questDefinition('forest_contract_8');
 const hero=createCharacter({classId:'paladin',level:56,quests:{
  forest_contract_6:{state:'claimed',progress:99},forest_contract_7:{state:'claimed',progress:99}
 }});
 assert.deepEqual(questGearRewards(hero,armor).map(r=>itemDefinition(r).slot),['chest','pants','boots']);
 assert.deepEqual(questGearRewards(hero,pants),[]);
 hero.quests[armor.id]={state:'claimed',progress:99};
 assert.deepEqual(questGearRewards(hero,pants).map(r=>itemDefinition(r).slot),['pants']);
 assert.deepEqual(questGearRewards(hero,questDefinition('forest_delivery_1')).map(r=>itemDefinition(r).slot),['shield']);
 assert.equal(claimQuest(hero,'forest_contract_7').ok,false);
 for(const q of QUESTS.filter(q=>q.daily||q.repeat))assert.deepEqual(questGearRewards(hero,q),[]);
});

test('paladin can claim the sword and shield together but later cannot claim the shield twice',()=>{
 const hero=createCharacter({classId:'paladin',level:25,region:'forest',inventory:[],quests:{}});
 const q=questDefinition('forest_contract_7'),shieldQuest=questDefinition('forest_delivery_1');
 complete(q,hero);
 assert.equal(claimQuest(hero,q.id,questTurnInNpcId(q)).ok,true);
 assert.deepEqual(hero.inventory.map(r=>itemDefinition(r).slot),['weapon','shield']);
 assert.deepEqual(questGearRewards(createCharacter(JSON.parse(JSON.stringify(hero))),shieldQuest),[]);
});

test('quests finished under the new rules before the anchor do not reduce its bundle',()=>{
 const hero=createCharacter({classId:'paladin',level:25,region:'forest',inventory:[],quests:{}});
 for(const id of ['forest_contract_6','forest_delivery_1','forest_survey_5']){
  const q=questDefinition(id);
  complete(q,hero);
  assert.equal(claimQuest(hero,q.id,questTurnInNpcId(q)).ok,true,q.id);
  assert.deepEqual(hero.inventory,[],q.id);
 }
 for(const [id,count] of [['task10-city-outpost',4],['forest_contract_7',2]]){
  const q=questDefinition(id);
  complete(q,hero);
  assert.equal(questGearRewards(hero,q).length,count,q.id);
  assert.equal(claimQuest(hero,q.id,questTurnInNpcId(q)).ok,true,q.id);
 }
 assert.equal(hero.inventory.length,6);
});
