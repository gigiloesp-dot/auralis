import test from 'node:test';
import assert from 'node:assert/strict';
import {QUESTS,questDefinition} from '../js/quests/quests.js';
import {getStoryQuestPages} from '../js/quests/storyQuestData.js';

test('authored campaign from Rivenor to Sarvel uses real quests and distinct localized pages',()=>{
 const beats=['forestWolves','forest_message','dungeon1_clearance','task10-city-outpost','north_message','task10-ashen-watch','task10-elder-observatory','dungeon11_clearance','task10-silent-tower','task10-giant-oath'];
 for(const lang of ['ru','en','es']){
  const pages=beats.map(id=>{
   const quest=questDefinition(id);
   assert.ok(quest,id);
   const p=getStoryQuestPages(quest,lang);
   assert.equal(p.length,2,id);
   assert.ok(p.every(text=>text.length>=50&&text.length<=330),p.toString());
   return p.join(' ');
  });
  assert.equal(new Set(pages).size,beats.length);
  assert.notDeepEqual(pages,beats.map(id=>getStoryQuestPages(questDefinition(id),lang==='ru'?'en':'ru').join(' ')));
 }
});
test('existing yellow jobs have context, green and blue jobs never show a story',()=>{
 for(const lang of ['ru','en','es']){
  for(const quest of QUESTS){
   const excluded=quest.daily||quest.repeatable||quest.repeat==='daily'||['repeatable','unlimited'].includes(quest.repeat)||['daily','repeat','repeatable'].includes(quest.category);
   const pages=getStoryQuestPages(quest,lang);
   if(excluded)assert.deepEqual(pages,[],quest.id);
   else assert.ok(pages.some(page=>page.trim().length>40),quest.id);
  }
  assert.deepEqual(getStoryQuestPages({id:'forestWolves',repeatable:true},lang),[]);
  assert.deepEqual(getStoryQuestPages({id:'forestWolves',category:'repeat'},lang),[]);
  assert.deepEqual(getStoryQuestPages({id:'forestWolves',repeat:'unlimited'},lang),[]);
 }
 assert.deepEqual(getStoryQuestPages(null),[]);
 assert.deepEqual(getStoryQuestPages(questDefinition('forestWolves'),'unsupported'),getStoryQuestPages(questDefinition('forestWolves'),'ru'));
});
