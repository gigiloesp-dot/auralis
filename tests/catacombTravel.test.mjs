import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catacombFloorActions,CATACOMB_ENTRANCES,enterCatacomb,nearbyCatacombAction,openCatacombQuickExit,restoredCatacombContent,useCatacombAction} from '../js/dungeons/catacombSystem.js';
import {createCatacombContent} from '../js/dungeons/catacombData.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {worldWalkable} from '../js/world/chunkGeometry.js';
import {Save} from '../js/systems/save.js';
import {monsterArt} from '../js/assets/monsterArt.js';
import {monsterKind} from '../js/monsters/monsters.js';

test('3 voluntary entrances with level and proximity checks, reciprocal landings and correct direct/basement exits',()=>{
 assert.equal(CATACOMB_ENTRANCES.length,3);
 for(const d of CATACOMB_ENTRANCES){
  const outside=getRegionContent(d.region),out={region:d.region,x:d.returnX??d.x,y:d.returnY??d.y+80};
  assert.ok(worldWalkable(outside,d.x,d.y));assert.ok(worldWalkable(outside,out.x,out.y));
  const hero={region:d.region,x:d.x+165,y:d.y,hp:100,level:d.level};
  assert.equal(enterCatacomb(hero,d.id).reason,'distance');
  hero.x=d.x;hero.level--;
  assert.equal(enterCatacomb(hero,d.id).reason,'level');
  hero.level++;
  let current=enterCatacomb(hero,d.id);assert.ok(current.ok);Object.assign(hero,current.destination);
  assert.equal(restoredCatacombContent(hero).id,current.content.id);
  for(let floor=1;floor<5;floor++){
   const up=current.content.floorLinks.find(a=>a.direction==='up');
   assert.equal(useCatacombAction(hero,current.content,'up').ok,false,'portal cannot be triggered remotely');
   hero.x=up.x;hero.y=up.y;
   assert.equal(nearbyCatacombAction(hero,current.content).direction,'up');
   current=useCatacombAction(hero,current.content,'up');assert.ok(current.ok);
   Object.assign(hero,current.destination);
   assert.equal(hero.dungeonSession.floor,floor+1);
   assert.ok(worldWalkable(current.content,hero.x,hero.y));
   assert.equal(nearbyCatacombAction(hero,current.content),undefined,'no immediate bounce');
  }
  assert.equal(catacombFloorActions(hero,current.content).some(p=>p.direction==='quick'),false);
  assert.equal(openCatacombQuickExit(hero,current.content,{id:'wrong',kind:{boss:true}}),false);
  const boss=current.content.bosses[0];
  assert.ok(monsterArt(boss.type,monsterKind(boss),boss),'existing boss appearance reused');
  assert.equal(openCatacombQuickExit(hero,current.content,{id:boss.id,kind:{boss:true}}),true);
  const state=Save.normalize({...hero,version:3,xpCurveVersion:2});
  assert.equal(state.dungeonSession.quickExit,true);
  assert.equal(restoredCatacombContent(state).floor,5);
  for(let floor=5;floor>1;floor--){
   const down=current.content.floorLinks.find(a=>a.direction==='down');hero.x=down.x;hero.y=down.y;
   current=useCatacombAction(hero,current.content,'down');assert.ok(current.ok);Object.assign(hero,current.destination);
   assert.equal(hero.dungeonSession.floor,floor-1);
  }
  const exit=current.content.exit;hero.x=exit.x;hero.y=exit.y;
  assert.deepEqual(useCatacombAction(hero,current.content,'leave').destination,out);
  const fastFloor=createCatacombContent(d.id,5),quick=fastFloor.quickExit;
  Object.assign(state,{x:quick.x,y:quick.y});
  assert.deepEqual(useCatacombAction(state,fastFloor,'quick').destination,out);
  assert.equal(state.dungeonSession,null);
 }
});

test('existing in-catacomb sessions leave at the moved entrance instead of the archived point',()=>{
 const old={north:{x:13700,y:16500},ancient:{x:7190,y:12580},desert:{x:2640,y:9800}};
 for(const d of CATACOMB_ENTRANCES){
  const content=createCatacombContent(d.id,1),returnLocation={region:d.region,...old[d.region]};
  const hero={hp:1,region:content.id,...content.exit,returnLocation,dungeonSession:{dungeonId:d.id,farmCatacomb:true,floor:1,returnLocation}};
  const result=useCatacombAction(hero,content,'leave');
  assert.ok(result.ok);
  assert.deepEqual(result.destination,{region:d.region,x:d.returnX,y:d.returnY});
  assert.notDeepEqual(result.destination,returnLocation);
 }
});
