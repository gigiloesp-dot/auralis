import test from 'node:test';
import assert from 'node:assert/strict';
import {NPC_ART} from '../js/assets/npcArt.js';
import {ENVIRONMENT_ART,environmentFrame} from '../js/assets/environmentArt.js';
import {climateFrame} from '../js/assets/climateArt.js';
import {desertFrame} from '../js/assets/desertArt.js';
import {monsterArt,MONSTER_ART} from '../js/assets/monsterArt.js';
import {MonsterStream} from '../js/monsters/MonsterStream.js';
import {monsterKind} from '../js/monsters/monsters.js';
import {DUNGEONS,createDungeonContent} from '../js/dungeons/dungeonSystem.js';
import {CATACOMBS,createCatacombContent} from '../js/dungeons/catacombData.js';
import {generateArenaContent} from '../js/world/arena.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {WORLD_MATERIAL_KINDS,ensureWorldMaterialProps,paintWorldMaterialProp,worldMaterialFrame} from '../js/world/render/WorldMaterialProps.js';

const graphics=()=>{
 const calls=[], noop=(method,...args)=>calls.push([method,...args]);
 const keys=['arc','beginPath','clip','closePath','ellipse','fill','lineTo','moveTo','restore','save','scale','stroke','translate'];
 const gradient=(...args)=>{noop('gradient',...args);return {addColorStop:(...values)=>noop('stop',...values)};};
 return {calls,ctx:{...Object.fromEntries(keys.map(k=>[k,(...args)=>noop(k,...args)])),createLinearGradient:gradient,createRadialGradient:gradient}};
};
test('directional painted NPC sprites are available for every mapped world resident',()=>{
 for(const id of ['forest','north','ancient','desert']){
  const content=getRegionContent(id);
  assert.ok(content.npcs.length);
  for(const npc of content.npcs)assert.ok(NPC_ART[npc.appearanceId||npc.id],npc.id);
 }
});
test('existing painted foliage, rocks, and climate art are not replaced by vector fallback',()=>{
 assert.equal(ENVIRONMENT_ART.frameWidth,512);
 for(const kind of ['oak','pine','cypress','rock'])assert.equal(environmentFrame(kind).texture,ENVIRONMENT_ART.key);
 for(const kind of ['snowPine','snowRock','charredTree','lavaRock'])assert.equal(climateFrame(kind).texture,'climateProps');
 assert.equal(desertFrame('palm').texture,'desertEnvironment');
 for(const kind of WORLD_MATERIAL_KINDS)assert.equal(environmentFrame(kind),null);
});
test('procedural detail atlas is built once, with 2x pixel cells mapped to the original footprint',()=>{
 const {ctx}=graphics(),frames=[];let texture,refreshes=0;
 const manager={exists:k=>texture===k,createCanvas(k,w,h){
  texture=k;assert.equal(w,640);assert.equal(h,704);
  return {context:ctx,add:(...args)=>frames.push(args),refresh:()=>refreshes++};
 }};
 assert.equal(ensureWorldMaterialProps(manager),true);
 assert.equal(ensureWorldMaterialProps(manager),true);
 assert.equal(refreshes,1);
 assert.deepEqual(frames,[
  ['cliff',0,0,0,320,352],['ice',0,320,0,320,352],['ruin1',0,0,352,320,352],['ruin2',0,320,352,320,352]
 ]);
 for(const kind of WORLD_MATERIAL_KINDS)assert.deepEqual(worldMaterialFrame(manager,kind),{texture,frame:kind,scale:.5});
 assert.equal(worldMaterialFrame(manager,'oak'),null);
});
test('each procedural silhouette has reproducible shading traces and a different material',()=>{
 const designs=[];
 for(const kind of WORLD_MATERIAL_KINDS){
  const a=graphics(),b=graphics();
  assert.equal(paintWorldMaterialProp(a.ctx,kind),true);
  assert.equal(paintWorldMaterialProp(b.ctx,kind),true);
  assert.deepEqual(a.calls,b.calls);
  assert.ok(a.calls.filter(([name])=>name==='gradient').length>=2);
  assert.ok(a.calls.filter(([name])=>name==='ellipse').length>=150);
  designs.push(JSON.stringify(a.calls));
 }
 assert.equal(new Set(designs).size,4);
 assert.equal(paintWorldMaterialProp(graphics().ctx,'oak'),false);
});

test('every shipped encounter descriptor resolves painted animation, including generated arena aliases',()=>{
 const contents=[
  ...['forest','north','ancient','desert'].map(getRegionContent),
  ...DUNGEONS.flatMap(d=>['easy','medium','hard'].map(level=>createDungeonContent(d.id,level)).filter(Boolean)),
  ...CATACOMBS.flatMap(c=>[1,2,3,4,5].map(level=>createCatacombContent(c.id,level)))
 ];
 for(const content of contents){
  const monsters=new MonsterStream(content,{},()=>{},()=>{}).descriptors;
  assert.ok(monsters.length,content.id);
  for(const m of monsters)assert.ok(monsterArt(m.type,monsterKind(m),m),m.id);
 }
 for(let level=1;level<=56;level++){
  const m=generateArenaContent({level}).bosses[0],art=monsterArt(m.type,monsterKind(m),m);
  assert.ok(MONSTER_ART[m.type],m.type);
  assert.match(art.url,/task10-legacy-upgrade-[abc]/);
  assert.ok(art.poseBanks?.includes('death'));
 }
});
