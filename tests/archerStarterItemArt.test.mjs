import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ITEM_DEFS} from '../js/equipment/items.js';
import {itemArt,itemSummary} from '../js/ui/itemPresentation.js';
import {itemIcon} from '../js/ui/itemIcons.js';

const node=()=>({dataset:{},children:[],style:{},append(...children){this.children.push(...children);}});
globalThis.document={createElement:node};

const examples=[
 ['chest_0','leatherVest','archer-chest','#dec397'],
 ['gloves_0','leatherGloves','archer-cuffs','#935b38'],
 ['pants_0','leatherPants','archer-pants','#5b5940'],
 ['boots_0','leatherBoots','archer-boots','#9c6039'],
 ['weapon_archer_0',null,'archer-shortbow-a','#e2c59a'],
];
test('matching Archer starter art in the bag, slot, item summary, and any locale',()=>{
 const seen=new Set();
 for(const [id,legacy,key,color] of examples){
  const item={id,rarity:'rare',quantity:1};
  const bag=itemArt(item,undefined,'archer').innerHTML;
  assert.ok(bag.includes('data-fitted-art="'+key+'"'),id);
  assert.ok(bag.includes(color),id);
  assert.ok(bag.includes('stroke="#6fa9e2"'),'rarity border retained');
  for(const language of ['ru','en','es'])assert.equal(itemSummary(item,{classId:'archer',language}).children[0].innerHTML,bag);
  if(legacy)assert.equal(itemArt({...item,id:legacy},undefined,'archer').innerHTML,bag);
  seen.add(bag);
 }
 assert.equal(seen.size,5);
});
test('other classes and higher-tier pieces keep their existing art',()=>{
 for(const classId of ['mage','warrior','cannoneer','assassin','paladin',undefined]){
  for(const [id] of examples.filter(([id])=>id!=='weapon_archer_0')){
   const item={id,rarity:'common'};
   assert.equal(itemArt(item,undefined,classId).innerHTML,itemIcon(item,ITEM_DEFS[id]));
  }
 }
 for(const id of ['chest_1','pants_1','boots_1','gloves_1','weapon_archer_1','weapon_mage_0']){
  const item={id,rarity:'rare'};
  assert.equal(itemArt(item,undefined,'archer').innerHTML,itemIcon(item,ITEM_DEFS[id]));
 }
});
