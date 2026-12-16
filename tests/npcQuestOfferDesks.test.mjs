import test from 'node:test';
import assert from 'node:assert/strict';
import {QUESTS,LEGACY_QUESTS,LEGACY_RUNTIME_QUESTS,acceptQuest,claimQuest,questProgress,questsForNpc,questTurnInNpcId,recordEvent} from '../js/quests/quests.js';
import {NPCS} from '../js/npc/npcData.js';
import {createCharacter} from '../js/characters/Character.js';
const specs=[
 ['north_message','frostford-weaponsmith','freya','torvin'],
 ['north_dispatch_1','frostford-armorsmith','freya','gunnar'],
 ['ancient_message','dawncamp-weaponsmith','aster','orion'],
 ['ancient_dispatch_1','dawncamp-armorsmith','aster','sera']
];
for(const [id,desk,old,receiver]of specs)test(id+' moves only the offer, not an already accepted quest or its reward',()=>{
 const source=LEGACY_QUESTS.find(q=>q.id===id),q=QUESTS.find(q=>q.id===id),npc=NPCS.find(n=>n.id===desk);
 assert.equal(q.npcId,desk);assert.equal(source.npcId,old);assert.equal(LEGACY_RUNTIME_QUESTS.find(item=>item.id===id).npcId,old);assert.equal(questTurnInNpcId(q),receiver);
 assert.equal(npc.townId,NPCS.find(n=>n.id===old).townId);
 for(const key of ['level','region','target','required','xp','gold','turnInNpcId','reward','description','requires'])assert.deepEqual(q[key],source[key]);
 const h=createCharacter({level:q.level,region:q.region});
 assert.ok(!questsForNpc(h,old).some(item=>item.id===id));
 assert.equal(acceptQuest(h,id,old),false);
 assert.ok(questsForNpc(h,desk).some(item=>item.id===id));
 assert.equal(acceptQuest(h,id,desk),true);
 assert.equal(claimQuest(h,id,desk).ok,false);
 const previouslyAccepted=createCharacter({level:q.level,region:q.region,quests:{[id]:{state:'active',progress:0}}});
 assert.equal(questProgress(previouslyAccepted,id).state,'active');
 assert.equal(recordEvent(previouslyAccepted,'talk',{npcId:receiver,region:q.region}),true);
 assert.equal(questProgress(previouslyAccepted,id).state,'completed');
 assert.equal(claimQuest(previouslyAccepted,id,receiver).ok,true);
 assert.equal(questProgress(previouslyAccepted,id).state,'claimed');
 assert.equal(claimQuest(previouslyAccepted,id,receiver).ok,false);
 assert.ok(!questsForNpc(previouslyAccepted,desk).some(item=>item.id===id));
});
