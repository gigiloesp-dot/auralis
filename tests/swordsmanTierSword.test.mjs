import test from 'node:test';
import assert from 'node:assert/strict';
import {registerSwordsmanTierSword,swordsmanTierBodyFrame,swordsmanTierSwordPose,SWORDSMAN_CLEAN_SCALE_X,SWORDSMAN_CLEAN_SCALE_Y} from '../js/characters/SwordsmanTierSword.js';
import {swordsmanTier,swordsmanTierArtFrame} from '../js/characters/SwordsmanTierProfile.js';
test('all authored greatsword poses have a stable weaponless frame and real hilt transform with explicit depth',()=>{
 const textures=new Map();
 const scene={textures:{exists:()=>true,get:key=>{
  if(!textures.has(key)){
   const records=new Set();textures.set(key,{has:n=>records.has(n),add(n,_page,x,y,w,h){records.add(n);assert.ok(x>=0&&y>=0&&w>0&&h>0);return {setTrim(W,H,X,Y){assert.equal(W,143);assert.equal(H,101);assert.ok(X+w<=W&&Y+h<=H);}};}});
  }return textures.get(key);
 }}};
 registerSwordsmanTierSword(scene);
 let hands=0;const depths=new Set();
 for(let i=0;i<1160;i++){
  const p=swordsmanTierSwordPose(String(i)),frame=swordsmanTierBodyFrame('clean',String(i));
  assert.equal(frame.frame,String(i));assert.ok(frame.key.startsWith('swordsman-tier-body-clean-'));
  assert.ok(Math.abs(p.angle)<=Math.PI+.001&&p.near>0&&p.far>0&&Number.isFinite(p.x+p.y));
  depths.add(p.depth);
  if(swordsmanTierBodyFrame('hands',i))hands++;
 }
 assert.equal(hands,567);assert.ok(depths.has(1)&&depths.has(2));assert.equal(swordsmanTierSwordPose(1160),null);
 assert.equal(143*SWORDSMAN_CLEAN_SCALE_X,220);assert.equal(101*SWORDSMAN_CLEAN_SCALE_Y,155);
});
test('tier sword images are independent of rarity and do not replace the original starter',()=>{
 for(let n=1;n<=11;n++){
  assert.equal(swordsmanTier({id:'weapon_warrior_'+n,rarity:'legendary'},'weapon'),n);
  assert.equal(swordsmanTier({id:'weapon_warrior_'+n,rarity:'common'},'weapon'),n);
  assert.equal(swordsmanTierArtFrame(n,10),(n-1)*11+10);
 }
 assert.equal(swordsmanTier({id:'weapon_warrior_0'},'weapon'),0);
 assert.equal(swordsmanTier({id:'weapon_archer_11'},'weapon'),0);
});
