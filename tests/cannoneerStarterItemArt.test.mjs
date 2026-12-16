import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fittedCannoneerItemArt} from '../js/ui/cannoneerStarterItemArt.js';
import {itemArt,itemSummary} from '../js/ui/itemPresentation.js';
import {itemDefinition} from '../js/equipment/items.js';

const ids=['weapon_cannoneer_0','chest_0','pants_0','boots_0','gloves_0'];
test('approved Cannon B and outfit A have real unique compact icon assets',()=>{
 const keys=new Set();
 for(const id of ids){
  const item={id};
  const def=itemDefinition(item);
  const art=fittedCannoneerItemArt(item,def,'cannoneer');
  assert.equal(art.theme,'cannoneer');
  assert.ok(!keys.has(art.key));
  keys.add(art.key);
  const href=art.shape.match(/href="([^"]+)"/)[1];
  assert.match(readFileSync(new URL(href),'utf8'),/^<svg .*viewBox="0 0 48 48"/);
  if(def.slot==='weapon')assert.deepEqual(fittedCannoneerItemArt(item,def),art);
  else assert.equal(fittedCannoneerItemArt(item,def,'mage'),null);
 }
 assert.equal(fittedCannoneerItemArt({id:'weapon_cannoneer_1'},{slot:'weapon'},'cannoneer').key,'weapon-tier-1');
});
test('common item art and shop summary preserve the same Cannoneer icon',()=>{
 const prior=globalThis.document;
 globalThis.document={createElement:tag=>({tag,dataset:{},style:{},children:[],append(...items){this.children.push(...items);}})};
 try{
  for(const id of ids){
   const item={id,rarity:'common'};
   const html=itemArt(item,undefined,'cannoneer').innerHTML;
   assert.match(html,/data-fitted-art="cannoneer-/);
   const summary=itemSummary(item,{classId:'cannoneer',language:'en',price:99});
   assert.equal(summary.children[0].innerHTML,html);
  }
 }finally{if(prior===undefined)delete globalThis.document;else globalThis.document=prior;}
});
