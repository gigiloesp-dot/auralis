import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {DUNGEONS,DIFFICULTIES,createDungeonContent} from '../js/dungeons/dungeonSystem.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {monsterKind} from '../js/monsters/monsters.js';
import {monsterArt} from '../js/assets/monsterArt.js';

const regions=['forest','north','ancient','desert'];
const languages=['ru','en','es'];
const regular=content=>content.camps.flatMap(camp=>camp.spawns);
const resolve=spawn=>monsterArt(spawn.type,monsterKind(spawn),spawn);
const checkedAssets=new Set();

function assertArt(spawn){
 const kind=monsterKind(spawn),art=monsterArt(spawn.type,kind,spawn);
 assert.ok(art?.key&&art.url&&art.atlasURL,spawn.id+' resolves a real atlas');
 if(!checkedAssets.has(art.key)){
  assert.ok(existsSync(art.url)&&existsSync(art.atlasURL),art.key+' ships artwork and atlas data');
  checkedAssets.add(art.key);
 }
 for(const language of languages)assert.ok(kind.names[language]?.trim(),spawn.id+' localized '+language);
 return art;
}

test('the 341 outdoor camp species stay unique; dungeon art is accounted independently',()=>{
 const worldKeys=new Set(),worldIds=new Set();
 for(const region of regions)for(const camp of getRegionContent(region).camps){
  const first=camp.spawns[0],key=resolve(first)?.key;
  assert.ok(first.speciesId&&key,camp.id);
  assert.ok(!worldIds.has(first.speciesId)&&!worldKeys.has(key),camp.id+' must not share an outdoor slot');
  assert.ok(camp.spawns.every(spawn=>spawn.speciesId===first.speciesId&&resolve(spawn)?.key===key),camp.id+' one outdoor species per camp');
  worldIds.add(first.speciesId);worldKeys.add(key);
 }
 assert.equal(worldKeys.size,341);
 const ordinaryKeys=new Set(),bossKeys=new Set(),shared=new Set();
 let ordinary=0,bosses=0,sharedSpawns=0;
 for(const d of DUNGEONS){
  const content=createDungeonContent(d.id,'easy');
  for(const spawn of regular(content)){
   const key=assertArt(spawn).key;
   assert.ok(!monsterKind(spawn).boss,spawn.id);
   ordinaryKeys.add(key);ordinary++;
   if(worldKeys.has(key)){shared.add(key);sharedSpawns++;}
  }
  for(const spawn of content.bosses){
   const key=assertArt(spawn).key;
   assert.ok(monsterKind(spawn).boss&&!worldKeys.has(key)&&!bossKeys.has(key),spawn.id+' has its own boss art');
   bossKeys.add(key);bosses++;
  }
 }
 assert.equal(DUNGEONS.length,17);
 assert.equal(ordinary,417);
 assert.equal(ordinaryKeys.size,14);
 assert.equal(bosses,31);
 assert.ok([...bossKeys].every(key=>!ordinaryKeys.has(key)));
 assert.deepEqual([...shared].sort(),['task10-monster-cactus','task10-monster-scorpion']);
 assert.equal(sharedSpawns,36);
});

test('all 51 variants preserve art bindings, localized names, and per-mode combat metadata',()=>{
 for(const d of DUNGEONS){
  const easy=createDungeonContent(d.id,'easy'),all=content=>[...regular(content),...content.bosses];
  const baseline=new Map(all(easy).map(spawn=>[spawn.id,spawn]));
  for(const [difficulty,mode] of Object.entries(DIFFICULTIES)){
   const content=createDungeonContent(d.id,difficulty),spawns=all(content);
   assert.equal(spawns.length,baseline.size,d.id+'/'+difficulty);
   for(const spawn of spawns){
    const original=baseline.get(spawn.id),kind=monsterKind(spawn),base=monsterKind(original);
    assert.deepEqual([spawn.x,spawn.y,spawn.type,spawn.level],[original.x,original.y,original.type,original.level],spawn.id);
    assert.equal(assertArt(spawn).key,resolve(original).key,spawn.id);
    assert.deepEqual(kind.names,base.names,spawn.id);
    assert.equal(!!kind.boss,!!base.boss,spawn.id);
    assert.ok(kind.hp>0&&kind.attack>0,spawn.id);
    if(mode.multiplier>1)assert.ok(kind.hp>base.hp&&kind.attack>=base.attack,spawn.id+'/'+difficulty);
   }
  }
 }
});
