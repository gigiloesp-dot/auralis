import test from 'node:test';
import assert from 'node:assert/strict';
import {getRegionContent} from '../js/world/regionContent.js';
import {worldWalkable} from '../js/world/chunkGeometry.js';
import {npcTravelOptions,npcTravelDestination} from '../js/world/npcTravel.js';
import {CITADEL,citadelElevation} from '../js/world/riverhavenCitadel.js';

test('Velaron intercity waystone uses the exact requested portal post and remains usable',()=>{
 const world=getRegionContent('forest'),town=world.riverhavenCitadel;
 const portal=world.npcs.find(n=>n.id==='forest-teleporter');
 assert.ok(portal?.portalStructure);
 assert.deepEqual([portal.x,portal.y],[8163,12539]);
 assert.equal(citadelElevation(world,portal.x,portal.y),0);
 const hero={region:'forest',hp:100,level:56,x:portal.x,y:portal.y};
 const northern=npcTravelOptions(hero,portal).find(r=>r.region==='north'&&r.home);
 assert.ok(northern);
 assert.ok(npcTravelDestination(hero,portal.id,northern.id).ok);
 assert.equal(npcTravelDestination({...hero,x:8094,y:12953},portal.id,northern.id).ok,false);
 assert.ok(worldWalkable(world,portal.x,portal.y));
 for(let d=-152;d<=CITADEL.stairFoot;d+=8)assert.ok(worldWalkable(world,town.x+d,town.y),'unobstructed stair '+d);
 for(let d=0;d<=128;d+=8)assert.ok(worldWalkable(world,town.x-152,town.y+d),'walkable portal approach '+d);
 assert.equal(world.capitalProps.some(p=>p.decoration.id==='riverhaven-capital-portal-marker'),false);
});
