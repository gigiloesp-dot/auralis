import test from 'node:test';
import assert from 'node:assert/strict';
import {npcQuestIndicator} from '../js/quests/npcQuestIndicator.js';
const quests=[{id:'daily',npcId:'giver',daily:true},{id:'normal',npcId:'giver'},{id:'delivery',npcId:'giver',turnInNpcId:'receiver'}];
function resolve(states,npc='giver'){
 const hero={quests:{saved:{state:'active'}},gold:17},before=structuredClone(hero);
 const result=npcQuestIndicator(hero,npc,{quests,progress:(_,id)=>({state:states[id]||'locked'})});
 assert.deepEqual(hero,before,'indicator must not mutate quest or reward state');return result;
}
test('quality32 real turn-ins beat offers and progress while preserving daily ties and every candidate',()=>{
 for(const daily of ['available','active','completed'])for(const normal of ['available','active','completed']){
  const result=resolve({daily,normal}),ordinaryWins=normal==='completed'&&daily!=='completed';
  assert.equal(result.daily,!ordinaryWins,JSON.stringify({daily,normal}));
  assert.equal(result.state,ordinaryWins?normal:daily);
  assert.deepEqual(new Set(result.questIds),new Set(['daily','normal']));
  assert.equal(result.symbol,result.state==='available'?'!':'?');
  assert.equal(result.color,ordinaryWins?'#ffd34f':daily==='completed'?'#a2ff70':'#65dc62');
  assert.equal(result.alpha,result.state==='active'?.45:1);
 }
});
test('quality32 delivery completion only advertises a reward at the true recipient',()=>{
 const giver=resolve({daily:'available',delivery:'completed'});
 assert.equal(giver.state,'available');assert.equal(giver.daily,true);assert.ok(giver.questIds.includes('delivery'));
 const recipient=resolve({daily:'available',delivery:'completed'},'receiver');
 assert.equal(recipient.state,'completed');assert.equal(recipient.daily,false);assert.deepEqual(recipient.questIds,['delivery']);
 for(const state of ['available','locked','claimed'])assert.equal(resolve({delivery:state},'receiver'),null);
 assert.equal(resolve({delivery:'completed'}).state,'active');
});
