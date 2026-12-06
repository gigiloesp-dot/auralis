import test from 'node:test';
import assert from 'node:assert/strict';
import {monsterKind} from '../js/monsters/monsters.js';
import {getRegionContent} from '../js/world/regionContent.js';

test('forest overworld minibosses and world bosses receive only a 35% HP reduction',()=>{
 const forest=getRegionContent('forest');
 const prior={ 'forest-mini-0':7500,'forest-mini-1':6900,'forest-mini-2':13690,'forest-mini-3':19860,'forest-world-4':40850,'forest-world-5':57820 };
 assert.equal(forest.bosses.length,Object.keys(prior).length);
 for(const d of forest.bosses){
  const before=monsterKind({...d,dungeonId:'balance-test'});
  assert.equal(before.hp,prior[d.id]);
  assert.deepEqual(monsterKind(d),{...before,hp:Math.round(before.hp*.65)},d.id);
 }
 for(const r of ['north','ancient','desert'])
  for(const d of getRegionContent(r).bosses)assert.deepEqual(monsterKind(d),monsterKind({...d,dungeonId:'balance-test'}),d.id);
 for(const d of forest.camps.flatMap(c=>c.spawns))assert.deepEqual(monsterKind(d),monsterKind({...d,dungeonId:'balance-test'}),d.id);
 const sample={region:'forest',type:'forestWolf',level:4};
 for(const bossType of ['arena','dungeon'])assert.deepEqual(monsterKind({...sample,bossType}),monsterKind({...sample,bossType,dungeonId:'balance-test'}));
});
