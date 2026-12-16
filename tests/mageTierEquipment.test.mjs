import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {itemDefinition} from '../js/equipment/items.js';
import {fittedMageItemArt} from '../js/ui/mageStarterItemArt.js';
import {MAGE_TIER_CELL,MAGE_TIER_URL,mageTier,mageTierStaffPose} from '../js/characters/MageTierProfile.js';

test('approved Mage looks use the existing level gates and one appearance per rarity',()=>{
 assert.equal(readFileSync(MAGE_TIER_URL).toString('ascii',8,12),'WEBP');
 const armor=[5,9,14,21,28,32,37,42,48,52,56],staff=[4,8,15,22,27,33,38,42,48,52,56];
 const keys=new Set();
 for(let tier=1;tier<=11;tier++)for(const slot of ['chest','pants','gloves','boots','weapon']){
  const item={id:(slot==='weapon'?'weapon_mage':slot)+'_'+tier,rarity:'common'};
  const def=itemDefinition(item),a=fittedMageItemArt(item,def,'mage');
  assert.equal(def.level,(slot==='weapon'?staff:armor)[tier-1]);
  assert.equal(mageTier(item,slot),tier);assert.ok(a.shape.includes(MAGE_TIER_URL));
  assert.deepEqual(fittedMageItemArt({...item,rarity:'legendary'},def,'mage'),a);
  if(slot!=='weapon')assert.equal(fittedMageItemArt(item,def,'assassin'),null);
  keys.add(a.key);
 }
 assert.equal(keys.size,55);
 assert.equal(mageTier({id:'weapon_mage_0'},'weapon'),0);
 assert.equal(mageTier({id:'weapon_mage_12'},'weapon'),0);
 assert.equal(mageTier({id:'weapon_archer_4'},'weapon'),0);
 assert.equal(mageTier({id:'helmet_4'},'helmet'),0);
});
test('all staff heads align with the same casting socket at every angle',()=>{
 const colors=new Set(),fr=new Set();
 for(let tier=1;tier<=11;tier++)for(let d=0;d<8;d++){
  const angle=d*Math.PI/4,length=42;
  const pose=mageTierStaffPose(tier,angle,length);
  assert.equal(pose.rotation,angle);
  const x=(95-pose.originX*MAGE_TIER_CELL)*pose.scale;
  const y=(56-pose.originY*MAGE_TIER_CELL)*pose.scale;
  assert.ok(Math.hypot(x-pose.muzzle.x,y-pose.muzzle.y)<1e-8);
  colors.add(pose.glow);fr.add(pose.frame);
 }
 assert.ok(colors.size>8);assert.equal(fr.size,11);
});
