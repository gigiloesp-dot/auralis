import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ARCHER_COMBO_KEY,ARCHER_COMBO_URL,ARCHER_COMBO_CELL,archerComboPose} from '../js/characters/animations/archerCombo.js';
import {archerComboAnchors} from '../js/characters/animations/archerComboAtlasData.js';

test('both gestures have calibrated anchors for sixteen frames in all eight directions',()=>{
 const img=readFileSync(ARCHER_COMBO_URL);
 assert.equal(img.toString('ascii',8,12),'WEBP');
 assert.equal(archerComboAnchors.length,160);
 assert.ok(archerComboAnchors.every(row=>row.length===14&&row.every(Number.isFinite)));
 assert.equal(ARCHER_COMBO_CELL.frameWidth,132);
 assert.equal(ARCHER_COMBO_CELL.frameHeight,156);
 for(const [d,bank] of Object.entries({e:0,w:0,n:1,s:2,ne:3,nw:3,se:4,sw:4})){
  for(const variant of [0,1])for(let f=0;f<16;f++){
   const p=archerComboPose(d,{frame:f,variant});
   assert.equal(p.key,ARCHER_COMBO_KEY);
   assert.equal(p.frame,bank*32+variant*16+f);
   assert.equal(p.flipX,d.endsWith('w'));
   assert.ok(p.anchors.leftHand.y<0);
  }
  const grounded=archerComboPose(d,{frame:0,variant:1});
  const high=archerComboPose(d,{frame:10,variant:1});
  assert.ok(Math.min(high.anchors.rightFoot.y,high.anchors.leftFoot.y)<
    Math.min(grounded.anchors.rightFoot.y,grounded.anchors.leftFoot.y)-8);
 }
});
