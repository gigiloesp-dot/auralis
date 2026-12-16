import test from 'node:test';
import assert from 'node:assert/strict';
import {itemDefinition} from '../js/equipment/items.js';
import {cannoneerTier} from '../js/characters/CannoneerTierProfile.js';
import {fittedCannoneerItemArt} from '../js/ui/cannoneerStarterItemArt.js';
import {CANNONEER_DIRECTIONS,cannoneerGaitPose,cannoneerGaitWardrobePage,cannoneerShotPose} from '../js/characters/animations/cannoneerGait.js';
test('All approved cards fit existing level gates, independent slots and all rarities',()=>{
 const armor=[5,9,14,21,28,32,37,42,48,52,56],weapons=[4,8,15,22,27,33,38,42,48,52,56],keys=new Set();
 for(let tier=1;tier<=11;tier++)for(const slot of ['chest','pants','gloves','boots','weapon']){
  const id=(slot==='weapon'?'weapon_cannoneer':slot)+'_'+tier;
  const item={id,rarity:'common'},def=itemDefinition(item),a=fittedCannoneerItemArt(item,def,'cannoneer');
  assert.equal(def.level,(slot==='weapon'?weapons:armor)[tier-1]);
  assert.equal(cannoneerTier(item,slot),tier);
  assert.deepEqual(fittedCannoneerItemArt({...item,rarity:'legendary'},def,'cannoneer'),a);
  assert.equal(keys.has(a.key),false);keys.add(a.key);
  if(slot!=='weapon')assert.equal(fittedCannoneerItemArt(item,def,'mage'),null);
 }
 assert.equal(cannoneerTier({id:'weapon_cannoneer_0'},'weapon'),0);
 assert.equal(cannoneerTier({id:'weapon_mage_2'},'weapon'),0);
 assert.equal(cannoneerTier({id:'helmet_2'},'helmet'),0);
});
test('Pages cover original walk, run, idle and shot frames with no cross-facing bleed',()=>{
 for(const d of CANNONEER_DIRECTIONS)for(const armed of [false,true])for(const pace of [null,'walk','run']){
  const count=pace?(armed?20:12):1;
  for(let f=0;f<count;f++){
   const pose=cannoneerGaitPose(d,pace,(f+.4)/count,.4,armed),page=cannoneerGaitWardrobePage(pose,pace,.4,armed);
   assert.ok(page.some(p=>p===pose));assert.equal(page.length,pace?4:1);
   const other=cannoneerGaitPose(d,pace,(Math.floor(f/4)*4+.4)/count,.4,armed);
   assert.equal(page[0],other);
  }
  const shot=cannoneerShotPose(d,.8,.63,.4),page=cannoneerGaitWardrobePage(shot,null,.4,true);
  assert.equal(page.length,4);assert.ok(page.includes(shot));
 }
});
