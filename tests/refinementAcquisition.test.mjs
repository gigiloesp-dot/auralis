import test from 'node:test';
import assert from 'node:assert/strict';
import {NPCS} from '../js/npc/npcData.js';
import {merchantRefinementScrolls,buyRefinementScroll,commitTrade,merchantSellsPotions} from '../js/systems/trading.js';
import {rollRefinementScrollDrop,REFINEMENT_SCROLL_DROP_RATE} from '../js/loot/refinementDrops.js';
import {itemDefinition} from '../js/equipment/items.js';
import {itemIcon} from '../js/ui/itemIcons.js';

test('consumables shops sell the two exact scrolls with the same icons in every view',()=>{
 for(const npc of NPCS){
  const stock=merchantRefinementScrolls(npc);
  if(!merchantSellsPotions(npc)){assert.deepEqual(stock,[]);continue;}
  assert.deepEqual(stock.map(x=>[x.id,x.price]),[['weaponRefinementScroll',10000],['armorRefinementScroll',6000]]);
  assert.deepEqual(stock.map(x=>itemDefinition(x).name),['Свиток чарования оружия','Свиток чарования доспехов']);
  const hero={region:npc.region,hp:50,gold:16000,inventory:[]};
  const original=structuredClone(hero);
  assert.equal(commitTrade(hero,()=>buyRefinementScroll(hero,npc,'weaponRefinementScroll'),()=>false).reason,'storage');
  assert.deepEqual(hero,original);
  for(const entry of stock){
   const def=itemDefinition(entry);
   assert.ok(def&&!def.slot);
   assert.match(def.iconURL,/^assets\/icons\/vip\/.*-scroll\.svg$/);
   assert.ok(itemIcon(entry,def).includes(def.iconURL));
   assert.ok(buyRefinementScroll(hero,npc,entry.id).ok);
  }
  assert.equal(hero.gold,0);assert.equal(hero.inventory.length,2);
 }
});
test('2% means one scroll total and a separate fair choice of type',()=>{
 const monster={key:'forest:wolf-17',kind:{level:9}},at=1760000000000;
 const rolls=(hit,kind)=>{const a=[hit,kind];return ()=>a.shift();};
 assert.equal(REFINEMENT_SCROLL_DROP_RATE,.02);
 assert.deepEqual(rollRefinementScrollDrop(monster,at,rolls(.02,0)),[]);
 assert.deepEqual(rollRefinementScrollDrop(monster,at,rolls(.0199,0)),[{id:'weaponRefinementScroll',rarity:'common',quantity:1}]);
 assert.deepEqual(rollRefinementScrollDrop(monster,at,rolls(0,.5)),[{id:'armorRefinementScroll',rarity:'common',quantity:1}]);
 assert.deepEqual(rollRefinementScrollDrop({},at,()=>0),[]);
 assert.deepEqual(rollRefinementScrollDrop(monster,NaN,()=>0),[]);
 const totals={weaponRefinementScroll:0,armorRefinementScroll:0};
 for(let i=0;i<20000;i++)for(const loot of rollRefinementScrollDrop({...monster,key:'boss:'+i},at+i))totals[loot.id]++;
 for(const n of Object.values(totals))assert.ok(n>150&&n<250,JSON.stringify(totals));
});
