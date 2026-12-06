import test from 'node:test';
import assert from 'node:assert/strict';
import {TOWNS} from '../js/world/towns.js';
import {CAPITAL_LOCATIONS} from '../js/world/capitalLocations.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {TASK10_LAYOUT} from '../js/world/task10Layout.js';
import {mapPlaces,mapName} from '../js/world/mapPresentation.js';
import {regionTravelReceivers} from '../js/world/npcTravelData.js';
import {dungeonDefinition,dungeonName} from '../js/dungeons/dungeonData.js';
import {questDefinition,questTitle,questDescription,QUESTS} from '../js/quests/quests.js';
const locales=['ru','en','es'];
test('all eight settlements have approved names, map labels and unchanged routes/IDs',()=>{
 const approved={
  forestVillage:['Ривенор','Rivenor'],riverhaven:['Веларон','Velaron'],oakwatch:['Тальмерон','Talmeron'],
  frostford:['Брасток','Brastok'],highpass:['Норвас','Norvas'],
  dawncamp:['Эльдорас','Eldoras'],elderSanctum:['Астелор','Astelor'],caravanOasis:['Сарвель','Sarvel']
 };
 assert.deepEqual(Object.keys(TOWNS),Object.keys(approved));
 for(const [region,c] of Object.entries(TASK10_LAYOUT)){
  const current=getRegionContent(region),capital=CAPITAL_LOCATIONS[region],markers=mapPlaces(current).filter(p=>p.mapKind==='town');
  assert.deepEqual(current.towns.map(t=>t.id),c.towns.map(t=>t.id));
  for(const old of c.towns){
   const marker=markers.find(m=>m.id===old.id);
   assert.ok(marker,old.id);
   assert.deepEqual([marker.x,marker.y],old.id===capital.townId?[capital.center.x,capital.center.y]:[old.spawn.x,old.spawn.y]);
   for(const [i,lang] of locales.entries())assert.equal(mapName(marker,lang),approved[old.id][Math.min(1,i)]);
  }
  const home=regionTravelReceivers(region).find(r=>r.home);
  assert.deepEqual(home.names,TOWNS[capital.townId].names);
  assert.deepEqual([home.x,home.y],[capital.center.x,capital.center.y]);
 }
});
test('quest journal, NPC dialogues and associated dungeon use the same names in three languages',()=>{
 for(const lang of locales){
  assert.ok(questDescription(questDefinition('task10-pelt-delivery'),lang).includes(lang==='ru'?'Велароне':'Velaron'));
  assert.ok(questDescription(questDefinition('task10-star-bloom-supplies'),lang).includes(lang==='ru'?'Эльдорасе':'Eldoras'));
  const north=dungeonName(dungeonDefinition('dungeon4'),lang);
  const quest=questDefinition('dungeon4_clearance');
  assert.ok(questTitle(quest,lang).includes(north));
  assert.ok(questDescription(quest,lang).includes(north));
  const historical=/(Речн(?:ая|ой|ую) гаван|Лагер(?:ь|е|я) рассвета|Морозного брода|Riverhaven|Dawn Camp|Frostford tunnels|Puerto del río|Campamento del alba)/i;
  for(const q of QUESTS)assert.doesNotMatch(questTitle(q,lang)+' '+questDescription(q,lang),historical,q.id);
  for(const [region,id,town] of [['forest','forest-teleporter','riverhaven'],['ancient','ancient-teleporter','dawncamp'],['desert','desert-guide','caravanOasis']]){
   const npc=getRegionContent(region).npcs.find(n=>n.id===id);
   if(lang!=='ru'||town!=='dawncamp')assert.ok(npc.dialogue[lang].includes(TOWNS[town].names[lang]));
   assert.doesNotMatch(npc.dialogue[lang],historical);
  }
 }
});
