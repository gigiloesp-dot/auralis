import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NPCS} from '../js/npc/npcData.js';
import {npcDisplayName} from '../js/npc/npcNames.js';
import {questDefinition,questTitle,questDescription,questTurnInNpcId} from '../js/quests/quests.js';

const cases=[
 ['forestWolves','mira','Мире',false],
 ['forest_contract_1','mira','Мира',false],
 ['north_contract_1','freya','Фрейя',false],
 ['north_contract_2','freya','Фрейя',false],
 ['north_dispatch_2','torvin','Торвин',true],
 ['ancient_contract_1','aster','Астер',false],
 ['ancient_contract_2','aster','Астер',false],
 ['ancient_contract_3','aster','Астер',false],
 ['ancient_dispatch_2','aster','Астер',true],
 ['ancient_dispatch_3','aster','Астер',true],
 ['task10-marsh-armor','aster','Астеру',false],
 ['task10-elder-observatory','aster','Астеру',false],
 ['task10-pelt-delivery','forest-weaponsmith','Дарану',false],
 ['task10-moonflower-supplies','mira','Мире',false],
 ['task10-frost-herb-supplies','freya','Фрее',false],
 ['task10-star-bloom-supplies','aster','Астер',false]
];
for(const language of ['ru','en','es'])test('quest copy and NPC service names match in '+language,()=>{
 for(const [id,npcId,ruOld,titled] of cases){
  const q=questDefinition(id),npc=NPCS.find(n=>n.id===npcId),visible=npcDisplayName(npc,language);
  const old=language==='ru'?ruOld:npc.names[language];
  assert.equal(questTurnInNpcId(q),npcId,id);
  const description=questDescription(q,language);
  assert.ok(description.includes(visible),id+': '+description);
  assert.ok(!description.includes(old),id+': '+description);
  if(titled){
   assert.equal(q.target,npcId,id);
   assert.ok(questTitle(q,language).includes(visible),id);
   assert.ok(!questTitle(q,language).includes(old),id);
  }
 }
 const resident=questDefinition('forest_dispatch_1');
 assert.equal(questTitle(resident,language),resident.title[language]);
 const teleport=questDefinition('task10-waystone-introduction');
 assert.equal(teleport.target,'desert-teleporter');
 assert.equal(questTurnInNpcId(teleport),'desert-guide');
 for(const id of [teleport.target,questTurnInNpcId(teleport)])
  assert.ok(questDescription(teleport,language).includes(npcDisplayName(NPCS.find(n=>n.id===id),language)));
});
