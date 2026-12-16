import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {swordsmanGreatswordPose,usesGreatswordVisual,SWORDSMAN_GREATSWORD_DIR as dir} from '../js/characters/animations/swordsmanGreatsword.js';
import {SWORDSMAN_DIRECTIONS as facings} from '../js/characters/animations/swordsmanGait.js';

test('approved game atlas has every attack, rest, walk and run pose',()=>{
 const a=JSON.parse(readFileSync(dir+'atlas.json'));
 const names=new Set(a.textures.flatMap(p=>p.frames.map(f=>f.filename)));
 assert.equal(names.size,1160);
 for(const d of facings){
  const sample=(state,pace,phase,i,p)=>swordsmanGreatswordPose(d,state,pace,phase,{index:i,progress:p},1);
  const seen=new Set();
  for(const [state,pace,phase,i,p] of [['idle',null,0,0,0],...['walk','run'].flatMap(pace=>Array.from({length:24},(_,j)=>['run',pace,(j+.25)/24,0,0])),...Array.from({length:3},(_,i)=>Array.from({length:121},(_,j)=>['attack',null,0,i,j/120])).flat()]){
   const x=sample(state,pace,phase,i,p);
   assert.ok(names.has(x.frame));
   seen.add(x.frame);
   assert.ok(Object.values(x.anchors).every(a=>Number.isFinite(a.x)&&Number.isFinite(a.y)));
  }
  assert.equal(seen.size,145);
  for(let i=0;i<3;i++){
   const rest=sample('idle',null,0,0,0);
   assert.deepEqual(sample('attack',null,0,i,0).anchors,rest.anchors);
   assert.deepEqual(sample('attack',null,0,i,1).anchors,rest.anchors);
   assert.notDeepEqual(sample('attack',null,0,i,.64).anchors.leftHand,rest.anchors.leftHand);
  }
  assert.equal(sample('special',null,0,0,0),null);
 }
});
test('only an equipped swordsman sword selects the temporary art',()=>{
 for(const id of ['weapon_warrior_0','weapon_warrior_1','weapon_warrior_3','rustySword'])assert.ok(usesGreatswordVisual({classId:'warrior',equipment:{weapon:{id}}}));
 for(const [classId,id] of [['warrior',null],['paladin','rustySword'],['warrior','chest_0'],['warrior','weapon_archer_0']])
  assert.equal(usesGreatswordVisual({classId,equipment:{weapon:{id}}}),false);
});
