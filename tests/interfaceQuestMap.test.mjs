import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter} from '../js/characters/Character.js';
import {QUESTS,questProgress,questsForNpc,acceptQuest,claimQuest,recordKill} from '../js/quests/quests.js';
import {activeJournalEntries} from '../js/quests/journal.js';
import {QuestTracker} from '../js/ui/QuestTracker.js';
import {mapLegendEntries,mapLegendText} from '../js/ui/mapLegend.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {DUNGEONS,createDungeonContent} from '../js/dungeons/dungeonData.js';
import {mapPlaces} from '../js/world/mapPresentation.js';

test('NPC offers hide every locked and claimed one-time contract while retaining accepted turn-ins and claimed prerequisite records',()=>{
 for(const quest of QUESTS.filter(q=>!q.daily)){
  const h=createCharacter({level:Math.max(1,quest.level||1),region:quest.region||'forest'});
  for(const prerequisite of quest.requires||[])h.quests[prerequisite]={state:'claimed',progress:99};
  assert.equal(questProgress(h,quest.id).state,'available',quest.id);
  assert.ok(questsForNpc(h,quest.npcId).some(q=>q.id===quest.id),quest.id+' available');
  h.quests[quest.id]={state:'active',progress:0};
  assert.ok(questsForNpc(h,quest.npcId).some(q=>q.id===quest.id),quest.id+' accepted');
  h.quests[quest.id]={state:'claimed',progress:quest.required||1};
  const before=JSON.stringify(h);
  assert.ok(!questsForNpc(h,quest.npcId).some(q=>q.id===quest.id),quest.id+' claimed hidden');
  assert.ok(!activeJournalEntries(h).some(x=>x.quest.id===quest.id));
  assert.equal(JSON.stringify(h),before,'view cannot erase completion');
 }
 const beginner=createCharacter();
 for(const q of QUESTS.filter(q=>questProgress(beginner,q.id).state==='locked'))assert.ok(!questsForNpc(beginner,q.npcId).some(x=>x.id===q.id),q.id+' gated');
});

test('completed unpaid quest remains selectable and visible until an actual successful claim, including reload-shaped records',()=>{
 const h=createCharacter();assert.equal(acceptQuest(h),true);
 for(let i=0;i<5;i++)recordKill(h,'forestWolf');
 assert.equal(activeJournalEntries(h).find(x=>x.quest.id==='forestWolves').progress.state,'completed');
 const pending=JSON.parse(JSON.stringify(h));
 assert.ok(questsForNpc(pending,'mira').some(q=>q.id==='forestWolves'));
 assert.equal(claimQuest(pending).ok,true);
 const saved=JSON.parse(JSON.stringify(pending)),before=JSON.stringify(saved);
 assert.ok(!questsForNpc(saved,'mira').some(q=>q.id==='forestWolves'));
 assert.equal(saved.quests.forestWolves.state,'claimed');
 assert.equal(questProgress(saved,'forestFangs').state,'available');
 assert.equal(claimQuest(saved).ok,false);assert.equal(acceptQuest(saved),false);
 assert.equal(JSON.stringify(saved),before);
});

test('journal selector is an accessible radio with one selected quest and never exposes unaccepted or claimed entries',()=>{
 const old=globalThis.document;
 globalThis.document={createElement:()=>({attributes:{},dataset:{},setAttribute(k,v){this.attributes[k]=v;}})};
 try{
  const hero=createCharacter();hero.quests={forestWolves:{state:'active',progress:0},forest_message:{state:'active',progress:0}};
  let saved=0,changed=0;const tracker=Object.create(QuestTracker.prototype);
  tracker.scene={hero,language:'en',save:()=>{saved++;return true;}};tracker.update=()=>{};
  assert.equal(tracker.createButton('forestFangs'),null);
  let first=tracker.createButton('forestWolves',()=>changed++),second=tracker.createButton('forest_message',()=>changed++);
  assert.equal(first.attributes.role,'radio');assert.equal(first.attributes['aria-checked'],'true');
  assert.equal(second.attributes['aria-checked'],'false');assert.equal(first.textContent,undefined,'no oversized text action');
  first.onclick();assert.equal(hero.quests.__trackingV1.id,'forestWolves','tapping the implicit initial selection creates explicit durable metadata');assert.equal(saved,1);
  second.onclick();assert.equal(hero.quests.__trackingV1.id,'forest_message');assert.equal(changed,2);
  first=tracker.createButton('forestWolves');second=tracker.createButton('forest_message');
  assert.equal(first.attributes['aria-checked'],'false');assert.equal(second.attributes['aria-checked'],'true');
  second.onclick();assert.equal(hero.quests.__trackingV1.id,'forest_message');assert.equal(hero.quests.__trackingV1.disabled,false);
  assert.equal(saved,3);hero.quests.forest_message.state='claimed';assert.equal(tracker.createButton('forest_message'),null);
 }finally{globalThis.document=old;}
});

test('collapsible region legend describes actual map markers in RU EN ES without any quests,camps or monsters',()=>{
 for(const language of ['ru','en','es'])for(const region of ['forest','north','ancient','desert']){
  const content={...getRegionContent(region),dungeons:DUNGEONS.filter(d=>d.region===region)},entries=mapLegendEntries(content,language),kinds=new Set(entries.map(x=>x.kind));
  assert.ok(mapLegendText(language).legend);assert.ok(kinds.has('player'));assert.ok(kinds.has('road'));assert.ok(kinds.has('town'));assert.ok(kinds.has('dungeon'));
  for(const place of mapPlaces(content))assert.ok(kinds.has(place.mapKind),place.mapKind);
  for(const entry of entries){assert.ok(entry.icon&&entry.label);assert.ok(!['objective','quest','camp','monster','boss'].includes(entry.kind));if(language!=='ru')assert.doesNotMatch(entry.label,/[А-Яа-яЁё]/);}
 }
 const c=createDungeonContent('dungeon1','easy'),kinds=mapLegendEntries(c).map(x=>x.kind);
 assert.ok(kinds.includes('floor'));assert.ok(kinds.includes('exit'));assert.ok(!kinds.includes('town'));
});
