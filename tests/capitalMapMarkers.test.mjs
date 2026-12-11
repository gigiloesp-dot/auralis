import test from 'node:test';
import assert from 'node:assert/strict';
import {getRegionContent} from '../js/world/regionContent.js';
import {getRegionTowns} from '../js/world/towns.js';
import {mapPlaces,mapName} from '../js/world/mapPresentation.js';
import {mapLegendEntries} from '../js/ui/mapLegend.js';
import {createDungeonContent} from '../js/dungeons/dungeonData.js';

const current=[['forest','riverhaven',8260,12800],['north','frostford',14580,17000],['ancient','dawncamp',7870,13300],['desert','caravanOasis',1780,9700]];
const languages={ru:'Главный город',en:'Main city',es:'Ciudad principal'};
for(const [id,town,x,y] of current)test(id+' world map distinguishes the real capital without altering travel',()=>{
 const c=getRegionContent(id),home=c.receivers.find(p=>p.home),places=mapPlaces(c),caps=places.filter(p=>p.capital);
 assert.equal(caps.length,1);
 assert.deepEqual([caps[0].id,caps[0].x,caps[0].y,caps[0].mapKind],[town,x,y,'town']);
 assert.deepEqual([home.x,home.y],Object.values(c.towns.find(t=>t.id===town).spawn));
 assert.ok(places.some(p=>p.id===home.id&&p.arrivalOnly));
 assert.equal(places.filter(p=>p.mapKind==='town').length,getRegionTowns(id).length);
 assert.equal(c.towns.some(p=>p.capital),false,'does not mutate region data');
 for(const [language,label] of Object.entries(languages)){
  assert.equal(mapName(caps[0],language),c.towns.find(t=>t.id===town).names[language]);
  assert.deepEqual(mapLegendEntries(c,language).find(p=>p.kind==='capital'),{kind:'capital',icon:'♜',label});
 }
});
test('dungeon maps do not get a capital marker or legend row',()=>{
 const dungeon=createDungeonContent('dungeon1');
 assert.equal(mapPlaces(dungeon).some(p=>p.capital),false);
 assert.equal(mapLegendEntries(dungeon).find(p=>p.kind==='capital'),undefined);
});
