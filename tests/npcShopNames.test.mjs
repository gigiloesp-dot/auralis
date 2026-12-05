import test from 'node:test';
import assert from 'node:assert/strict';
import {NPCS} from '../js/npc/npcData.js';
import {npcDisplayName,isTeleportService,TELEPORT_SERVICE_NAMES} from '../js/npc/npcNames.js';

const labels={
 weapon:{ru:'Магазин оружия',en:'Weapon Shop',es:'Tienda de armas'},
 armor:{ru:'Магазин доспехов',en:'Armor Shop',es:'Tienda de armaduras'},
 consumables:{ru:'Расходники',en:'Consumables',es:'Consumibles'}
};
const languages=['ru','en','es'];

test('all dedicated shops show only a localized service label, retaining authored identity',()=>{
 const shops=NPCS.filter(npc=>npc.shopCategories?.length===1);
 assert.equal(shops.length,24);
 assert.deepEqual(new Set(shops.map(npc=>npc.shopCategories[0])),new Set(Object.keys(labels)));
 for(const npc of shops){
  const before=JSON.stringify(npc);
  for(const lang of languages){
   const display=npcDisplayName(npc,lang);
   assert.equal(display,labels[npc.shopCategories[0]][lang],npc.id);
   if(npc.names?.[lang])assert.ok(!display.includes(npc.names[lang]),npc.id);
  }
  assert.equal(npcDisplayName(npc,'xx'),labels[npc.shopCategories[0]].ru);
  assert.equal(JSON.stringify(npc),before);
 }
});

test('all other NPCs keep their established teleporter or personal display labels',()=>{
 for(const npc of NPCS.filter(npc=>!npc.shopCategories))for(const lang of languages){
  assert.equal(npcDisplayName(npc,lang),isTeleportService(npc)?TELEPORT_SERVICE_NAMES[lang]:npc.names[lang],npc.id);
 }
});
