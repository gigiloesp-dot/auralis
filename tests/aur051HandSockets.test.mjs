import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ACTOR_ART,ACTOR_DIRECTIONS} from '../js/assets/actorArt.js';
import {bodyAttachments} from '../js/characters/bodyAttachments.js';
import {nativeHandSockets,equipmentHandIsRear} from '../js/characters/neutralHandSockets.js';
import {pngAlpha} from './pngAlpha.mjs';

for(const id of ['archer','paladin','mage','assassin','cannoneer'])test(id+' calibrated grips follow all 32 original art cells',()=>{
 const entry=ACTOR_ART[id],atlas=JSON.parse(readFileSync(entry.atlasURL)).frames,png=pngAlpha(entry.url);
 assert.equal(Object.keys(atlas).length,32);
 for(const [name,{frame}] of Object.entries(atlas)){
  const sockets=nativeHandSockets(entry,name),actual=bodyAttachments(entry,name),y0=entry.footlines?.[name]??entry.baselines[name.split('/')[0]];
  assert.deepEqual(actual.rightHand,sockets.rightHand);assert.deepEqual(actual.leftHand,sockets.leftHand);
  const x=p=>Math.round(p.x/entry.scale+96),y=p=>Math.round(p.y/entry.scale+y0);
  for(const name of ['rightHand','leftHand']){
   const p=sockets[name];let min=Infinity;
   for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)
    if(png.alpha[(frame.y+y(p)+dy)*png.width+frame.x+x(p)+dx]>=170)min=Math.min(min,Math.hypot(dx,dy));
   assert.ok(min<=Math.SQRT2,id+' '+name+' must contact its existing pixels');
  }
  assert.ok(Math.hypot(actual.rightHand.x-actual.leftHand.x,actual.rightHand.y-actual.leftHand.y)>=3,
   'left and right hand stay distinct');
 }
});

test('far-hand occlusion switches correctly across eight facings; measured archer movement takes precedence',()=>{
 const depths=side=>ACTOR_DIRECTIONS.map(dir=>equipmentHandIsRear(dir,side));
 assert.deepEqual(depths('right'),[false,false,false,true,true,true,false,false]);
 assert.deepEqual(depths('left'),[true,true,false,false,false,false,false,true]);
 const live={x:22,y:-34},entry=ACTOR_ART.archer;
 assert.deepEqual(bodyAttachments(entry,'run-a/s','s','run',{runAnchors:{leftHand:live}}).leftHand,live);
 assert.notDeepEqual(bodyAttachments(entry,'idle/s','s','idle',{runAnchors:{leftHand:live}}).leftHand,live);
});
