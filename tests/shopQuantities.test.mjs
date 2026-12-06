import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NPCS} from '../js/npc/npcData.js';
import {buyPotion,buyReturnScroll,buyRefinementScroll,commitTrade,merchantReturnScroll} from '../js/systems/trading.js';

const npc=NPCS.find(n=>n.id==='mira');
const returnId=merchantReturnScroll(npc).id;
const filler=()=>Array.from({length:59},()=>({id:'rustySword',rarity:'common'}));
test('buy explicit quantity of consumables without partial gold or inventory changes',()=>{
 const h={region:npc.region,hp:10,gold:2000000,potions:{hp:93,mp:1},inventory:[{id:returnId,quantity:47}]};
 assert.equal(buyPotion(h,'hp',npc,7).reason,'limit');
 assert.equal(buyPotion(h,'hp',npc,-1).reason,'invalid');
 assert.equal(buyPotion(h,'hp',npc,1.5).reason,'invalid');
 assert.equal(h.gold,2000000);
 assert.equal(buyPotion(h,'hp',npc,6).ok,true);
 assert.deepEqual(h.potions,{hp:99,mp:1});
 assert.equal(h.gold,1999940);
 assert.equal(buyReturnScroll(h,npc,105).price,7350);
 assert.deepEqual(h.inventory.map(i=>i.quantity),[50,50,50,2]);
 assert.equal(buyRefinementScroll(h,npc,'armorRefinementScroll',103).price,618000);
 assert.deepEqual(h.inventory.filter(i=>i.id==='armorRefinementScroll').map(i=>i.quantity),[100,3]);
});
test('full bag, funds and persistence leave an entire bulk order unchanged',()=>{
 const h={region:npc.region,hp:10,gold:60000,potions:{hp:10,mp:0},inventory:[...filler(),{id:returnId,quantity:49}]};
 const before=structuredClone(h);
 assert.equal(buyReturnScroll(h,npc,2).reason,'full');
 assert.deepEqual(h,before);
 assert.equal(buyRefinementScroll(h,npc,'armorRefinementScroll',11).reason,'funds');
 assert.deepEqual(h,before);
 assert.equal(commitTrade(h,()=>buyPotion(h,'hp',npc,20),()=>false).reason,'storage');
 assert.deepEqual(h,before);
});
