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
 assert.deepEqual(effects.map(e=>e.kind),[...Array(6).fill('aura'),'spark','fire','vortex',...Array(4).fill('lightning')]);
 for(const language of ['ru','en','es'])assert.equal(itemName({id,refinement:6},language),'+6 '+itemName({id},language));
});
