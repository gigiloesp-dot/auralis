import test from 'node:test';
import assert from 'node:assert/strict';
import {REPEAT_QUESTS,QUESTS,questProgress,questsForNpc,acceptQuest,claimQuest,recordKill} from '../js/quests/quests.js';
import {npcQuestIndicator} from '../js/quests/npcQuestIndicator.js';
import {resolveQuestObjective} from '../js/quests/questNavigation.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {monsterKind} from '../js/monsters/monsters.js';
import {createCharacter} from '../js/characters/Character.js';
import {Save} from '../js/systems/save.js';

const kill=(hero,q,overrides)=>recordKill(hero,q.target,{campId:q.targetCampId,region:q.region,...overrides});
test('29 stable repeat hunts cover all eight settlements and regional level bands with real groups and lower rewards',()=>{
 assert.equal(REPEAT_QUESTS.length,29);
 assert.equal(new Set(REPEAT_QUESTS.map(q=>q.targetCampId)).size,29);
 const allowed={forest:[1,25],north:[22,38],ancient:[35,42],desert:[42,56]};
 for(const [region,[min,max]] of Object.entries(allowed)){
  const content=getRegionContent(region),local=REPEAT_QUESTS.filter(q=>q.region===region);
  assert.deepEqual(new Set(local.map(q=>content.npcs.find(n=>n.id===q.npcId)?.townId)),new Set(content.towns.map(t=>t.id)));
  for(const town of content.towns)for(let level=min;level<=max;level++){
   const choices=local.filter(q=>q.level<=level&&q.maxLevel>=level&&content.npcs.find(n=>n.id===q.npcId)?.townId===town.id);
   assert.equal(choices.length,1,`${town.id} at ${level}`);
  }
 }
 for(const q of REPEAT_QUESTS){
  const camp=getRegionContent(q.region).camps.find(c=>c.id===q.targetCampId);
  assert.equal(q.required,30);assert.ok(camp.spawns.length>=4);
  assert.ok(camp.spawns.every(s=>!monsterKind(s).boss&&s.type===q.target));
  assert.deepEqual(q.targetNames,monsterKind(camp.spawns[0]).names);
  const local=QUESTS.filter(other=>other.region===q.region&&other.type==='kill'&&!other.daily&&!other.repeat);
  const distance=other=>Math.max(0,q.level-other.level,other.level-q.maxLevel);
  const nearest=Math.min(...local.map(distance));
  for(const other of local.filter(x=>distance(x)===nearest)){
   assert.ok(Number.isInteger(q.xp)&&q.xp<other.xp,q.id);
   if(other.gold)assert.ok(Number.isInteger(q.gold)&&q.gold<other.gold,q.id);
  }
  for(const lang of ['ru','en','es'])assert.ok(q.title[lang]&&q.description[lang].includes('30'));
 }
});
test('two full cycles pay once per 30 outdoor target kills; partial progress survives normal save reload',()=>{
 const old=globalThis.localStorage,values=new Map();globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 try{
  const q=REPEAT_QUESTS[0];let hero=createCharacter({level:6,region:q.region});
  const gold=hero.gold;
  for(let run=0;run<2;run++){
   assert.ok(questsForNpc(hero,q.npcId).some(x=>x.id===q.id));
   assert.equal(acceptQuest(hero,q.id,'wrong'),false);
   assert.equal(acceptQuest(hero,q.id,q.npcId),true);assert.equal(acceptQuest(hero,q.id,q.npcId),false);
   assert.equal(kill(hero,q,{campId:'wrong'}),false);assert.equal(kill(hero,q,{region:'north'}),false);assert.equal(kill(hero,q,{boss:true}),false);
   for(let i=0;i<13;i++)assert.equal(kill(hero,q),true);
   assert.equal(Save.write(hero,1),true);hero=createCharacter(Save.load(1));
   assert.equal(questProgress(hero,q.id).progress,13);
   assert.equal(claimQuest(hero,q.id,q.npcId).ok,false);
   for(let i=13;i<30;i++)assert.equal(kill(hero,q),true);
   assert.equal(claimQuest(hero,q.id,'wrong').ok,false);
   assert.deepEqual(claimQuest(hero,q.id,q.npcId),{ok:true,xpAwarded:q.xp});
   assert.equal(claimQuest(hero,q.id,q.npcId).ok,false);
   assert.equal(questProgress(hero,q.id).state,'available');
   assert.equal(questProgress(hero,q.id).progress,0);
   assert.equal(hero.gold,gold+(run+1)*q.gold);
  }
 }finally{globalThis.localStorage=old;}
});
test('new tiers replace old offers without blocking hand-ins, and repeat NPC signs are blue at each stage',()=>{
 const [first,second]=REPEAT_QUESTS,hero=createCharacter({level:10,region:first.region});
 const marker=()=>npcQuestIndicator(hero,first.npcId,{quests:[first,second]});
 assert.equal(questProgress(hero,first.id).state,'available');assert.equal(questProgress(hero,second.id).state,'locked');
 assert.deepEqual([marker().symbol,marker().color],['!','#63b9ff']);
 acceptQuest(hero,first.id,first.npcId);
 assert.deepEqual([marker().symbol,marker().color],['?','#63b9ff']);
 hero.level=11;
 assert.equal(questProgress(hero,first.id).state,'active');assert.equal(questProgress(hero,second.id).state,'available');
 for(let i=0;i<30;i++)kill(hero,first);
 assert.deepEqual([marker().symbol,marker().color],['?','#63b9ff']);
 assert.equal(resolveQuestObjective(hero,first).id,first.npcId);
 assert.ok(claimQuest(hero,first.id,first.npcId).ok);
 assert.equal(questProgress(hero,first.id).state,'locked');
 assert.equal(acceptQuest(hero,first.id,first.npcId),false);
 assert.deepEqual([marker().symbol,marker().color],['!','#63b9ff']);
});
test('navigation and kills use the exact outdoor camp, not the closest matching species',()=>{
 const q=REPEAT_QUESTS[0],hero=createCharacter({region:q.region,level:6});
 assert.ok(acceptQuest(hero,q.id,q.npcId));
 const camp=getRegionContent(q.region).camps.find(c=>c.id===q.targetCampId);
 const common={alive:true,hp:3,kind:{speciesId:camp.speciesId}};
 const wrong={...common,id:'wrong',campId:'wrong',x:hero.x,y:hero.y};
 assert.equal(resolveQuestObjective(hero,q,{liveMonsters:[wrong]}).id,camp.id);
 const right={...common,id:'right',campId:camp.id,x:camp.x,y:camp.y};
 const target=resolveQuestObjective(hero,q,{liveMonsters:[wrong,right]});
 assert.equal(target.id,'right');assert.deepEqual(target.names,q.targetNames);
});
test('a concurrent yellow story marker does not hide a blue repeat offer or turn-in',async()=>{
 const {NpcQuestIndicator}=await import('../js/characters/NpcQuestIndicator.js');
 const quest=REPEAT_QUESTS[0],story=QUESTS.find(q=>q.id==='forestWolves'),hero=createCharacter({level:6,region:quest.region});
 const nodes=[];
 function make(x,y){return {x,y,setOrigin(){return this;},setVisible(v){this.visible=v;return this;},setText(v){this.text=v;return this;},setColor(v){this.color=v;return this;},setAlpha(v){this.alpha=v;return this;},destroy(){this.destroyed=true;}};}
 const indicator=new NpcQuestIndicator({hero,add:{text:make}},{add:n=>nodes.push(n)},{id:quest.npcId},{quests:[quest,story]});
 assert.deepEqual(nodes.map(n=>[n.text,n.color]),[['!','#ffd34f'],['!','#63b9ff']]);
 assert.equal(acceptQuest(hero,quest.id,quest.npcId),true);
 for(let i=0;i<30;i++)kill(hero,quest);
 indicator.update(hero);
 assert.deepEqual(nodes.map(n=>[n.text,n.color]),[['?','#63b9ff'],['!','#ffd34f']]);
 hero.level=11;claimQuest(hero,quest.id,quest.npcId);
 indicator.update(hero);
 assert.equal(nodes[0].visible,true);assert.equal(nodes[0].x,0);
 assert.equal(nodes[1].visible,false);
 indicator.destroy();assert.ok(nodes.every(n=>n.destroyed));
});
