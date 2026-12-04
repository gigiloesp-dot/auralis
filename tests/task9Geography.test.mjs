import {readBeforeRelease50,historicalRelease38Runtime} from './preservedRelease50Source.mjs';
import {withoutMonsterMaterialRegistration} from './preservedItemRegistry.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import {getRegionContent,getRelease21RegionContent as getCurrentRelease21RegionContent} from '../js/world/regionContent.js';import {REGIONS} from '../js/world/worldData.js';import {QUESTS,LEGACY_QUESTS} from '../js/quests/quests.js';import {describeChunk,riverX,visibleChunkCoordinates} from '../js/world/chunkGeometry.js';
const {getRelease21RegionContent}=await historicalRelease38Runtime();
const previous=JSON.parse(readFileSync('docs/qa/task9/release20-world.json'));
test('historical release38 replay of the release21 migration baseline: expanded boundaries preserve every existing camp, spawn, boss, road, portal and quest',()=>{
 for(const [id,size]of Object.entries({forest:18000,north:21000,ancient:15000})){
  const c=getRelease21RegionContent(id),old=previous.regions[id];assert.equal(REGIONS[id].width,size);assert.equal(c.width,size);assert.equal(c.height,size);
  assert.deepEqual(c.camps.filter(c=>!c.expansion),old.camps,id+'/legacy camps');assert.deepEqual(c.bosses,old.bosses);assert.deepEqual(c.portals.filter(p=>p.toRegion!=='desert'),old.portals);
  for(const road of old.roads)assert.deepEqual(c.roads.find(r=>r.id===road.id),road);
  for(const town of old.towns){const actual=c.towns.find(t=>t.id===town.id);for(const key of ['id','x','y','spawn','names'])assert.deepEqual(actual[key],town[key]);}
  assert.deepEqual(c.npcs,old.npcs.map(n=>n.id==='tera'?{...n,x:885,y:1220}:n),'only crowded Tera is moved');
  for(const y of [100,1000,5000,10000])assert.equal(riverX(c,y),old.width*.58+Math.sin(y/850)*48,'old river must not move');
 }
 assert.deepEqual(LEGACY_QUESTS,previous.quests,'existing quest targets, levels and rewards are stable');
});
test('current legacy reconstruction keeps all original encounter anchors while later rock footprints affect only generated reinforcements and two generated Dawn Camp lanes',()=>{
 const expectedHashes={forest:'9a87d72902df895d448106d64f095346bee3f9781150ac2d0885d3044034aa04',north:'212aec87e60e86dcc289470ff76a3ecf034f55902a7b6f5fb58f8d3aae3c8760',ancient:'b63fc6ae9f023e1503fb2fe77b866ad037bf6a11976e77cb28c2617fad037a90'};
 for(const id of ['forest','north','ancient']){
  const current=getCurrentRelease21RegionContent(id),historical=getRelease21RegionContent(id);
  assert.equal(createHash('sha256').update(JSON.stringify(current)).digest('hex'),expectedHashes[id],id+' exact release50 reconstruction');
  for(const key of ['bosses','towns','npcs','portals'])assert.deepEqual(current[key],historical[key],id+'/'+key+' unchanged');
  const originalCamp=c=>{const {radius,spawns,...fixed}=c;return {...fixed,spawns:spawns.filter(s=>!s.id.includes('-reinforcement-'))};};
  assert.deepEqual(current.camps.map(originalCamp),historical.camps.map(originalCamp),id+' every authored camp and resident retained');
  assert.deepEqual(current.camps.map(c=>c.spawns.map(s=>s.id)),historical.camps.map(c=>c.spawns.map(s=>s.id)),id+' reinforcement identities retained');
  const adjusted=id==='ancient'?new Set(['dawncamp-extension-lane-0','dawncamp-extension-lane-1']):new Set();
  assert.deepEqual(current.roads.filter(r=>!adjusted.has(r.id)),historical.roads.filter(r=>!adjusted.has(r.id)),id+' all other original road geometry retained');
 }
});
test('expanded edge chunks are finite, decorated, uniquely owned and remain streamed',()=>{
 for(const id of ['forest','north','ancient']){const c=getRegionContent(id),edge=describeChunk(c,Math.floor((c.width-1)/512),Math.floor((c.height-1)/512));assert.ok(edge.width>0&&edge.height>0);assert.ok(describeChunk(c,Math.floor((c.width-800)/512),Math.floor((c.height-800)/512)).decorations.length>0,'inner edge band is populated; narrow boundary strips remain clear');const a=visibleChunkCoordinates(c,{x:c.width-800,y:c.height-800,width:600,height:600});assert.ok(a.length<40);assert.equal(new Set(a.map(p=>p.key)).size,a.length);assert.deepEqual(edge,describeChunk(c,edge.cx,edge.cy));}
});
test('equipment catalogue, layers, weapon art and existing skill definitions are untouched',()=>{const manifest=JSON.parse(readFileSync('docs/qa/task9/protected-items-and-art.json'));assert.ok(Object.keys(manifest).length>20);for(const [path,hash]of Object.entries(manifest)){let source=readBeforeRelease50(path);if(path==='js/skills/skillSlots.js'){
 const ledgerBytes=readFileSync('docs/qa/interface-package/approved-source-deltas.json');assert.equal(createHash('sha256').update(ledgerBytes).digest('hex'),'2d5e51b830b1f4aa7fd33a6fd80b65c8f44f92a19c1233440bdaf7e4ae042a51');const entry=JSON.parse(ledgerBytes).files[path];assert.ok(entry,'only the approved level guard changes the slot API');assert.equal(createHash('sha256').update(source).digest('hex'),entry.after,path+' exact approved current API');source=Buffer.from(entry.beforeSourceBase64,'base64');assert.equal(createHash('sha256').update(source).digest('hex'),entry.before,path+' exact pre-package API');
 }if(path==='js/equipment/items.js'){let text=withoutMonsterMaterialRegistration(source.toString());const plantImport="import {QUEST_MATERIALS} from"+" './questMaterials.js';\n",plantSpread=",\n ...QUEST_MATERIALS\n";assert.equal(text.split(plantImport).length,2);assert.equal(text.split(plantSpread).length,2);text=text.replace(plantImport,'').replace(plantSpread,'\n');const addedImport="import {ENDGAME_MATERIALS} from"+" './endgameMaterials.js';\n",addedSpread=",\n ...ENDGAME_MATERIALS\n";assert.equal(text.split(addedImport).length,2);assert.equal(text.split(addedSpread).length,2);source=Buffer.from(text.replace(addedImport,'').replace(addedSpread,'\n'));}assert.equal(createHash('sha256').update(source).digest('hex'),hash,path);}});
