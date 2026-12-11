import test from 'node:test';
import assert from 'node:assert/strict';
import {VIPER_BOUNTIES} from '../js/quests/viperBounties.js';
import {questsForNpc,questProgress,acceptQuestResult,recordEvent,claimQuest} from '../js/quests/quests.js';
import {resolveQuestObjective} from '../js/quests/questNavigation.js';
import {VIPER_KEEP} from '../js/dungeons/viperKeep.js';
import {createDungeonContent,enterDungeon} from '../js/dungeons/dungeonSystem.js';
import {WARDEN_NPC_ID} from '../js/world/riverhavenCitadel.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {capitalTownLife} from '../js/world/capitalTownLife.js';
import {npcWalkableChecker,settlementNpcPatrols} from '../js/world/settlementNpcPatrols.js';
import {createCharacter} from '../js/characters/Character.js';
import {Save} from '../js/systems/save.js';
const fresh=level=>createCharacter({name:'VardenQA',level,region:'forest',x:VIPER_KEEP.x,y:VIPER_KEEP.y,potions:{hp:0,mp:0}});
test('Varden replaces the armored ambient resident in place and shows cumulative offers',()=>{
 const c=getRegionContent('forest'),npc=c.npcs.find(n=>n.id===WARDEN_NPC_ID);
 assert.deepEqual([npc.x,npc.y,npc.appearanceId,npc.names.ru],[8107,12468,'torvin','Варден']);
 assert.ok(npcWalkableChecker(c)(npc));assert.ok(!capitalTownLife(c).residents.some(n=>n.x===npc.x&&n.y===npc.y));
 assert.equal(settlementNpcPatrols(c).get(npc.id).kind,'stand');
 for(const [level,count] of [[34,0],[35,1],[44,1],[45,2],[54,2],[55,3],[56,3]]){
  assert.deepEqual(questsForNpc(fresh(level),WARDEN_NPC_ID).map(q=>q.id),VIPER_BOUNTIES.slice(0,count).map(q=>q.id));
 }
});
test('only the right snake completes each quest; independent rewards remain exact and never duplicate',()=>{
 let h=fresh(55);
 for(const q of VIPER_BOUNTIES)assert.ok(acceptQuestResult(h,q.id,WARDEN_NPC_ID).ok);
 assert.equal(recordEvent(h,'dungeon',{id:VIPER_KEEP.id,region:'forest'}),false);
 assert.equal(recordEvent(h,'dungeon',{id:'gala-sanctum',region:'ancient',difficulty:'hard'}),false);
 for(const [i,q] of [VIPER_BOUNTIES[1],VIPER_BOUNTIES[2],VIPER_BOUNTIES[0]].entries()){
  const xp=[50000,95000,25000][i],gold=[75000,110000,40000][i],potions=[15,20,10][i];
  const ready=VIPER_BOUNTIES.filter(o=>questProgress(h,o.id).state==='completed').length;
  assert.ok(recordEvent(h,'dungeon',{id:VIPER_KEEP.id,region:'forest',difficulty:q.targetDifficulty}));
  assert.equal(questProgress(h,q.id).state,'completed');
  assert.equal(VIPER_BOUNTIES.filter(o=>questProgress(h,o.id).state==='completed').length,ready+1);
  h=Save.normalize(h);
  const oldGold=h.gold,oldHp=h.potions.hp,oldMp=h.potions.mp;
  assert.equal(claimQuest(h,q.id,WARDEN_NPC_ID).xpAwarded,xp);
  assert.deepEqual([h.gold-oldGold,h.potions.hp-oldHp,h.potions.mp-oldMp],[gold,potions,potions]);
  assert.equal(claimQuest(h,q.id,WARDEN_NPC_ID).ok,false);
 }
});
test('tracking locates the castle and the selected snake, never another color',()=>{
 const h=fresh(55),q=VIPER_BOUNTIES[0];
 assert.ok(acceptQuestResult(h,q.id,WARDEN_NPC_ID).ok);
 assert.equal(resolveQuestObjective(h,q).id,VIPER_KEEP.id);
 let result=enterDungeon(h,VIPER_KEEP.id,'medium');Object.assign(h,result.destination);
 assert.equal(resolveQuestObjective(h,q,{content:result.content}).region,'forest');
 const same=createDungeonContent(VIPER_KEEP.id,'easy');
 h.dungeonSession.difficulty='easy';h.region=same.id;
 const target=resolveQuestObjective(h,q,{content:same});assert.equal(target.id,'viper-warden');assert.equal(target.names.ru,'Зелёный змей');
});

test('all three are independent dailies: same-day claims stay closed and next day offers reopen',()=>{
 const real=Date.now;let time=Date.parse('2026-12-07T18:00:00Z');Date.now=()=>time;
 try{
  let h=fresh(55);
  for(const q of VIPER_BOUNTIES)assert.ok(acceptQuestResult(h,q.id,WARDEN_NPC_ID).ok);
  for(const q of VIPER_BOUNTIES){
   assert.ok(recordEvent(h,'dungeon',{id:VIPER_KEEP.id,region:'forest',difficulty:q.targetDifficulty}));
   assert.ok(claimQuest(h,q.id,WARDEN_NPC_ID).ok);
   assert.equal(acceptQuestResult(h,q.id,WARDEN_NPC_ID).ok,false);
  }
  assert.equal(questProgress(h,'task10-daily-8').state,'available','warden does not lock the regular daily slot');
  assert.ok(acceptQuestResult(h,'task10-daily-8','desert-daily').ok);
  h=Save.normalize(h);
  time+=86400000;
  for(const q of VIPER_BOUNTIES){assert.equal(questProgress(h,q.id).state,'available');assert.ok(acceptQuestResult(h,q.id,WARDEN_NPC_ID).ok);}
  assert.deepEqual(questsForNpc(h,WARDEN_NPC_ID).map(q=>questProgress(h,q.id).state),['active','active','active']);
 }finally{Date.now=real;}
});
