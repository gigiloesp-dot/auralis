import test from 'node:test';
import assert from 'node:assert/strict';
import {NPCS} from '../js/npc/npcData.js';
import {CAPITAL_LOCATIONS} from '../js/world/capitalLocations.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {npcTravelOptions,npcTravelDestination} from '../js/world/npcTravel.js';
import {worldWalkable} from '../js/world/chunkGeometry.js';
import {openSettlementPortal,paintSettlementPortal,senderForSettlementArch,usesSettlementArch} from '../js/world/render/SettlementPortalArt.js';

test('physical gold portals replace only the four capital NPC bodies; all eight services retain their approved routes',()=>{
 const senders=NPCS.filter(n=>n.roles.includes('teleporter'));
 assert.equal(senders.length,8);
 assert.deepEqual(senders.filter(n=>n.portalStructure).map(n=>n.townId).sort(),Object.values(CAPITAL_LOCATIONS).map(c=>c.townId).sort());
 for(const n of senders){
  const c=getRegionContent(n.region),arch=c.capitalProps?.find(({decoration:d})=>senderForSettlementArch(c,d)?.id===n.id);
  assert.equal(usesSettlementArch(c,n),['north-teleporter','desert-teleporter'].includes(n.id),n.id);
  if(arch)assert.ok(arch.obstacle.r&&!worldWalkable(c,arch.obstacle.x,arch.obstacle.y,12),n.id+' original arch collision');
  assert.ok(worldWalkable(c,n.x,n.y,15),n.id+' interaction anchor');
  const h={region:n.region,x:n.x,y:n.y,hp:100};
  const destinations=npcTravelOptions(h,n);
  assert.equal(destinations.length,n.portalStructure?(['forest','north'].includes(n.region)?5:6):(['forest','north'].includes(n.region)?3:4),n.id);
  for(const d of destinations)assert.ok(npcTravelDestination(h,n.id,d.id).ok,n.id);
 }
});
test('clicking the world object opens the original sender only nearby and while alive',()=>{
 const sender=NPCS.find(n=>n.id==='desert-teleporter');
 const opened=[],hero={...sender,hp:10};
 const scene={hero,panelsOpen:()=>false,npcPanel:{show:x=>opened.push(x)}};
 let stopped=0;
 const event={stopPropagation(){stopped++;}};
 assert.equal(openSettlementPortal(scene,sender,event),true);
 assert.deepEqual(opened,[sender]);assert.equal(stopped,1);
 for(const attributes of [{x:sender.x+151},{region:'forest'},{hp:0}]){
  Object.assign(hero,sender,{hp:10},attributes);
  assert.equal(openSettlementPortal(scene,sender,event),false);
 }
 assert.equal(stopped,1);
});
test('gold sprite uses a visible clear anchor and a dedicated generous hit zone',()=>{
 const n=NPCS.find(n=>n.id==='forest-teleporter')||NPCS.find(n=>n.region==='forest'&&n.portalStructure);
 let rendered,zoneArgs,call;
 const chain={setOrigin(){return this;},setScale(){return this;}};
 const hit={setInteractive(){return this;},on(_type,fn){call=fn;return this;}};
 const body={setDepth(){return this;},setData(key,id){assert.equal(key,'settlementPortal');assert.equal(id,n.id);return this;},add(){return this;}};
 let opens=0;
 const scene={hero:{...n,hp:10},npcPanel:{show(){opens++;}},textures:{exists:()=>true,get:()=>({getSourceImage:()=>({width:200,height:200})})},
  add:{container:()=>body,image(_x,_y,key){rendered=key;return chain;},zone(...args){zoneArgs=args;return hit;}}};
 paintSettlementPortal(scene,{x:340,y:240},9,n);
 assert.equal(rendered,'portal-stone-gold');
 assert.ok(zoneArgs[2]>95&&zoneArgs[3]>105);
 call();
 assert.equal(opens,1);
});
