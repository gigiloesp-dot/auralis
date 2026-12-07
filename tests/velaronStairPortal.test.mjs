import test from 'node:test';
import assert from 'node:assert/strict';
import {getRegionContent} from '../js/world/regionContent.js';
import {worldWalkable} from '../js/world/chunkGeometry.js';
import {CITADEL,citadelElevation} from '../js/world/riverhavenCitadel.js';

test('Velaron waystone stands at the upper staircase without blocking the route or crowding the hall',()=>{
 const world=getRegionContent('forest'),town=world.riverhavenCitadel;
 const portal=world.npcs.find(n=>n.id==='forest-teleporter');
 assert.ok(portal?.portalStructure);
 assert.equal(citadelElevation(world,portal.x,portal.y),CITADEL.levelHeight);
 assert.ok(portal.x<town.x+CITADEL.upperEdge&&portal.x>=town.x+CITADEL.upperEdge-60);
 assert.ok(portal.y>town.y+CITADEL.stairHalf&&portal.y<town.y+CITADEL.stairHalf+85);
 assert.ok(worldWalkable(world,portal.x,portal.y));
 for(let d=-152;d<=CITADEL.stairFoot;d+=8)assert.ok(worldWalkable(world,town.x+d,town.y),'unobstructed stair '+d);
 for(let d=0;d<=128;d+=8)assert.ok(worldWalkable(world,town.x-152,town.y+d),'walkable portal approach '+d);
 assert.equal(world.capitalProps.some(p=>p.decoration.id==='riverhaven-capital-portal-marker'),false);
});
