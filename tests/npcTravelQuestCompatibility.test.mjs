import {relocatedCapitalResident} from '../js/world/capitalLocations.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter} from '../js/characters/Character.js';
import {NPCS,RELEASE29_NPCS} from '../js/npc/npcData.js';
import {QUESTS,questDefinition,questProgress,questDescription,questTurnInNpcId,questsForNpc,acceptQuest,recordEvent,claimQuest} from '../js/quests/quests.js';
import {questNavigation,setTrackedQuest} from '../js/quests/questNavigation.js';
import {npcQuestIndicator} from '../js/quests/npcQuestIndicator.js';
import {activeJournalEntries} from '../js/quests/journal.js';
import {Save} from '../js/systems/save.js';
const id='task10-waystone-introduction',q=questDefinition(id),giver=NPCS.find(n=>n.id==='desert-guide'),target=NPCS.find(n=>n.id==='desert-teleporter');
const hero=()=>createCharacter({level:56,region:'desert',x:giver.x,y:giver.y});

test('travel-only service reroutes exactly one legacy hand-in while preserving all authored contracts and objective IDs',()=>{
 assert.deepEqual(QUESTS.filter(q=>questTurnInNpcId(q)!==(q.turnInNpcId||q.npcId)).map(q=>q.id),[id]);
 assert.equal(q.npcId,giver.id);assert.equal(q.turnInNpcId,target.id);assert.equal(q.target,target.id);assert.equal(questTurnInNpcId(q),giver.id);
 assert.equal(QUESTS.filter(q=>q.repeat!=='unlimited').length,149);assert.equal(NPCS.length,55);assert.equal(RELEASE29_NPCS.length,40);assert.deepEqual(NPCS.slice(0,40),RELEASE29_NPCS.map(relocatedCapitalResident));
 for(const [language,rashid]of [['ru','Рашиду'],['en','Rashid'],['es','Rashid']]){assert.ok(questDescription(q,language).includes(target.names[language]));assert.ok(questDescription(q,language).includes(rashid));}
});
test('accepted introduction still requires the original Nima talk and directs only the completed return to Rashid',()=>{
 const h=hero(),catalog=structuredClone(q);assert.equal(acceptQuest(h,id,giver.id),true);assert.equal(setTrackedQuest(h,id).ok,true);
 assert.equal(questNavigation(h).waypoint.id,target.id);assert.equal(recordEvent(h,'talk',{npcId:giver.id,region:'desert'}),false);assert.equal(questProgress(h,id).state,'active');
 assert.equal(recordEvent(h,'talk',{npcId:target.id,region:'desert'}),true);assert.equal(questProgress(h,id).state,'completed');assert.equal(questNavigation(h).waypoint.id,giver.id);
 assert.equal(npcQuestIndicator(h,target.id),null);assert.equal(npcQuestIndicator(h,giver.id).state,'completed');
 assert.equal(questsForNpc(h,target.id).length,0);assert.ok(questsForNpc(h,giver.id).some(q=>q.id===id));assert.deepEqual(q,catalog);
});
test('existing completed record survives all three save slots and can be rewarded exactly once by its giver, never by the teleporter',()=>{
 const previous=globalThis.localStorage,values=new Map();globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 try{for(const slot of [1,2,3]){
  const h=hero();h.quests={[id]:{state:'completed',progress:1}};const record=structuredClone(h.quests[id]);assert.equal(Save.write(h,slot),true);
  const loaded=createCharacter(Save.load(slot));assert.deepEqual(loaded.quests[id],record);assert.equal(questProgress(loaded,id).state,'completed');const gold=loaded.gold;
  assert.equal(claimQuest(loaded,id,target.id).ok,false);assert.deepEqual(loaded.quests[id],record);assert.equal(loaded.gold,gold);
  assert.equal(claimQuest(loaded,id,giver.id).ok,true);assert.equal(loaded.gold,gold+q.gold);assert.equal(loaded.quests[id].state,'claimed');assert.ok(!activeJournalEntries(loaded).some(e=>e.quest.id===id));assert.ok(!questsForNpc(loaded,giver.id).some(q=>q.id===id));
  assert.equal(Save.write(loaded,slot),true);const again=createCharacter(Save.load(slot)),before=structuredClone(again);assert.equal(claimQuest(again,id,giver.id).ok,false);assert.deepEqual(again,before);assert.equal(again.quests[id].state,'claimed');
 }}finally{globalThis.localStorage=previous;}
});
