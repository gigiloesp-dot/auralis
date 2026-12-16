import test from 'node:test';
import assert from 'node:assert/strict';
import {QUESTS,LEGACY_RUNTIME_QUESTS,REPEAT_QUESTS,questDefinition,claimQuest} from '../js/quests/quests.js';
import {TASK10_QUESTS,TASK10_DAILY_QUESTS} from '../js/quests/task10QuestData.js';
import {VIPER_BOUNTIES} from '../js/quests/viperBounties.js';
import {GATHERING_QUESTS} from '../js/quests/gatheringQuestData.js';
import {makeRepeatQuests} from '../js/quests/repeatQuestData.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {createCharacter} from '../js/characters/Character.js';
import {commitQuestChange} from '../js/ui/NpcPanel.js';

test('multiply authored gold by 100 for all quest families without increasing XP, items or zero payouts',()=>{
 const base=[...LEGACY_RUNTIME_QUESTS,...TASK10_QUESTS,...TASK10_DAILY_QUESTS,...GATHERING_QUESTS];
 const regions=Object.fromEntries(['forest','north','ancient','desert'].map(r=>[r,getRegionContent(r)]));
 const original=[...base,...makeRepeatQuests(regions,base)];
 assert.equal(original.length+VIPER_BOUNTIES.length,QUESTS.length);
 for(const q of VIPER_BOUNTIES)assert.equal(questDefinition(q.id).gold,q.gold,q.id);assert.equal(REPEAT_QUESTS.length,29);
 for(const q of original){
  const live=questDefinition(q.id);
  assert.equal(live.gold,q.gold>0?q.gold*100:q.gold,q.id);
  for(const key of ['xp','required','reward','potionRewards','level','maxLevel','requires'])assert.deepEqual(live[key],q[key],q.id+' '+key);
 }
});

test('older accepted repeat pays the new amount once; reject and keep old balance if saving fails',()=>{
 const q=REPEAT_QUESTS.find(a=>a.maxLevel===56),turnIn=q.turnInNpcId||q.npcId;
 const hero=createCharacter({level:56,region:q.region,gold:200,quests:{[q.id]:{state:'completed',progress:30}}});
 assert.equal(commitQuestChange(hero,()=>claimQuest(hero,q.id,turnIn),()=>false).ok,false);
 assert.equal(hero.gold,200);
 assert.equal(commitQuestChange(hero,()=>claimQuest(hero,q.id,turnIn),()=>true).ok,true);
 assert.equal(hero.gold,200+q.gold);
 assert.equal(claimQuest(hero,q.id,turnIn).ok,false);
 assert.equal(hero.gold,200+q.gold);
});
