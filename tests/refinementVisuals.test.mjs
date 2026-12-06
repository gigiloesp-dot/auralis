import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ITEM_DEFS,itemName} from '../js/equipment/items.js';
import {refinementVisual} from '../js/equipment/refinementVisuals.js';

test('world effects apply to all weapons, all shields and only legendary chest pieces',()=>{
 for(const [id,{slot,level}] of Object.entries(ITEM_DEFS)){
  assert.equal(refinementVisual({id,rarity:'legendary'}),null);
  for(const rarity of ['common','uncommon','epic','legendary']){
   const eligible=slot==='weapon'||slot==='shield'||(slot==='chest'&&rarity==='legendary'&&level>=30);
   assert.equal(Boolean(refinementVisual({id,refinement:13,rarity})),eligible,id+' '+rarity);
  }
 }
});

test('each rank has its own palette, high ranks use lightning, item name is prefixed in all three languages',()=>{
 const id=Object.keys(ITEM_DEFS).find(id=>ITEM_DEFS[id].slot==='weapon');
 const effects=Array.from({length:13},(_,i)=>refinementVisual({id,refinement:i+1}));
 assert.equal(new Set(effects.map(e=>e.color)).size,13);
 assert.deepEqual(effects.map(e=>e.kind),[...Array(10).fill('orbit-ribbon'),...Array(3).fill('branch-lightning')]);
 for(const language of ['ru','en','es'])assert.equal(itemName({id,refinement:6},language),'+6 '+itemName({id},language));
});

test('weapon changes preserve the first nine rank colors and do not restyle shields or legendary armor',()=>{
 const weapon=rank=>refinementVisual({id:'rustySword',refinement:rank});
 const shield=rank=>refinementVisual({id:'shield_11',refinement:rank});
 const torso=rank=>refinementVisual({id:'chest_11',rarity:'legendary',refinement:rank});
 for(let rank=1;rank<=9;rank++) assert.equal(weapon(rank).color,shield(rank).color);
 assert.equal(weapon(9).color,0x08070b);
 assert.equal(shield(9).kind,'vortex');
 assert.equal(torso(8).kind,'fire');
 assert.equal(weapon(10).kind,'orbit-ribbon');
 assert.equal(shield(10).kind,'lightning');
 assert.equal(torso(13).accent,0xffdc72);
 assert.equal(weapon(13).accent,0xffc7ba);
});
