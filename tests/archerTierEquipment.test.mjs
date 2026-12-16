import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ITEM_DEFS} from '../js/equipment/items.js';
import {fittedArcherItemArt} from '../js/ui/archerStarterItemArt.js';
import {archerTier,ARCHER_TIER_CELL,ARCHER_TIER_COLUMNS,ARCHER_TIER_URL} from '../js/characters/ArcherTierEquipment.js';

test('eleven non-starter archer tier looks use distinct parts from the same approved art sheet',()=>{
 const art=new Set();
 const image=readFileSync(ARCHER_TIER_URL);
 assert.equal(image.toString('ascii',8,12),'WEBP');
 for(let i=1;i<=11;i++){
  for(const [slot,col] of Object.entries(ARCHER_TIER_COLUMNS)){
   const id=(slot==='weapon'?'weapon_archer':slot)+'_'+i;
   const def=ITEM_DEFS[id];
   assert.ok(def,id);
   const item={id,rarity:'legendary'};
   assert.equal(archerTier(item,slot),i);
   const fit=fittedArcherItemArt(item,def,'archer');
   assert.equal(fit.key,'tier-'+i+'-'+slot);
   assert.ok(fit.shape.includes(ARCHER_TIER_URL));
   const {width:w,height:h}=ARCHER_TIER_CELL;
   assert.ok(fit.shape.includes('viewBox="'+(col*w)+' '+((i-1)*h)+' '+w+' '+h+'"'));
   assert.deepEqual(fit,fittedArcherItemArt({...item,rarity:'normal'},def,'archer'));
   if(slot!=='weapon')assert.equal(fittedArcherItemArt(item,def,'mage'),null);
   art.add(fit.shape);
  }
 }
 assert.equal(art.size,55);
 assert.equal(fittedArcherItemArt({id:'weapon_archer_0'},ITEM_DEFS.weapon_archer_0,'archer').key,'shortbow-a');
 assert.equal(fittedArcherItemArt({id:'chest_0'},ITEM_DEFS.chest_0,'archer').key,'chest');
});
