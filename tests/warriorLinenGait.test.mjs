import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {WARRIOR_LINEN_GAIT_PAGES} from '../js/characters/warriorLinenGaitData.js';
import {registerWarriorLinenGait,warriorLinenGaitFrame,WARRIOR_LINEN_GAIT_SLOTS} from '../js/characters/warriorLinenGaitAtlas.js';
test('each swordsman gait frame has four correctly registered, independent pieces',()=>{
 const pages=Array.from({length:WARRIOR_LINEN_GAIT_PAGES},(_,p)=>{
  assert.ok(fs.statSync('assets/equipment/warrior-linen/gait/page-'+p+'.webp').size>1000);
  const frames=new Map();
  return {frames,has:n=>frames.has(n),add(name,index,x,y,w,h){
   assert.ok(x>0&&y>0&&x+w<=1536&&y+h<=1536);
   return {setTrim(W,H,sx,sy,dw,dh){
    assert.deepEqual([W,H],[100,112]);
    assert.ok(sx>=0&&sy>=0&&sx+dw<=W&&sy+dh<=H);
    frames.set(name,true);
   }};
  }};
 });
 const get=k=>pages[Number(k.split('-').at(-1))];
 const tex={exists:k=>!!get(k),get};
 assert.ok(registerWarriorLinenGait(tex));
 const distinct=new Set();
 for(const [key,n,base,span] of [['actor-swordsman-greatsword',48,97,145],['actor-swordsman-registered',80,16,80]])
  for(let d=0;d<8;d++)for(let f=0;f<n;f++)for(const slot of WARRIOR_LINEN_GAIT_SLOTS){
   const rec=warriorLinenGaitFrame(key,String(d*span+base+f),slot);
   assert.ok(get(rec.key).has(rec.frame));distinct.add(rec.frame);
  }
 assert.equal(distinct.size,4096);
 assert.equal(warriorLinenGaitFrame('actor-swordsman-greatsword','94','chest'),null);
 assert.equal(warriorLinenGaitFrame('actor-swordsman-registered','0','chest'),null);
});
