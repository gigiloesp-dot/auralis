import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceArcherStride,archerStrideStep,archerStrideBlend,ARCHER_STRIDE_STEPS,ARCHER_STRIDE_DISTANCE} from '../js/characters/animations/archerStride.js';
test('the eight-pose cycle advances by travelled distance, not time or joystick noise',()=>{
 assert.equal(ARCHER_STRIDE_STEPS,8);
 let phase=0;
 for(let i=0;i<8;i++){
  assert.equal(archerStrideStep(phase),i);
  assert.equal(advanceArcherStride(phase,0),phase);
  phase=advanceArcherStride(phase,ARCHER_STRIDE_DISTANCE/8);
 }
 assert.equal(phase,0);
 assert.equal(advanceArcherStride(.25,-4),.25);
 assert.equal(archerStrideStep(-.125),7);
});
test('both contacts keep their original art and have three separate passage phases in each direction',()=>{
 assert.deepEqual(Array.from({length:8},(_,i)=>archerStrideBlend(i)),[0,.25,.5,.75,1,.75,.5,.25]);
});
