import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ARCHER_CROUCH_KEY,ARCHER_CROUCH_URL,archerCrouchPose} from '../js/characters/animations/archerCrouch.js';

test('crouch paints unique four-stage banks with a stable footline in all eight directions',()=>{
 assert.equal(readFileSync(ARCHER_CROUCH_URL).toString('ascii',8,12),'WEBP');
 const cases=[['e',0],['w',0],['n',1],['s',2],['ne',3],['nw',3],['se',4],['sw',4]];
 for(const [d,bank] of cases){
  let before;
  for(let f=0;f<4;f++){
   const p=archerCrouchPose(d,{frame:f});
   assert.deepEqual([p.key,p.frame,p.baseline,p.flipX,p.sourceBank],[ARCHER_CROUCH_KEY,bank*4+f,224/256,d.endsWith('w'),'attack']);
   for(const socket of Object.values(p.anchors))assert.ok(Number.isFinite(socket.x)&&Number.isFinite(socket.y));
   assert.ok(p.anchors.leftFoot.y>=-15&&p.anchors.leftFoot.y<=3);
   if(before)assert.ok(p.anchors.hips.y>before.anchors.hips.y);
   before=p;
  }
 }
 assert.equal(archerCrouchPose('e',null),null);
});
