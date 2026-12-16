import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PALADIN_LINEN_PIECES,paladinLinenFrame} from '../js/characters/PaladinStarterWardrobe.js';
import {PALADIN_GAIT_KEY} from '../js/characters/animations/paladinGait.js';
import {PALADIN_SKILL_ATLASES} from '../js/characters/animations/paladinSkillPoses.js';
import {fittedPaladinItemArt} from '../js/ui/paladinStarterItemArt.js';
test('every Paladin gait, basic and cast frame has all four independent linen layers',()=>{
 const atlas=JSON.parse(readFileSync('assets/actors/heroes/base/paladin-linen/atlas.json'));
 const frames=new Map(atlas.textures.flatMap(p=>p.frames.map(f=>[f.filename,f])));
 assert.equal(frames.size,7584);
 function fits(key,i){
  const name=paladinLinenFrame(key,i);
  for(const slot of Object.keys(PALADIN_LINEN_PIECES)){
   const f=frames.get(slot+'/'+name);
   assert.ok(f,slot+'/'+name);
   assert.deepEqual(f.sourceSize,{w:96,h:131});
  }
 }
 for(let i=0;i<936;i++)fits(PALADIN_GAIT_KEY,i);
 for(let i=0;i<1200;i++)fits(PALADIN_SKILL_ATLASES[Math.floor(i/240)].key,i);
 assert.equal(paladinLinenFrame('actor-assassin-base','idle/s'),null);
});
test('icons are scoped to Paladin kit; approved sword and shield use the in-game art',()=>{
 for(const [slot,[id]] of Object.entries(PALADIN_LINEN_PIECES)){
  assert.match(fittedPaladinItemArt({id},{slot},'paladin').key,/linen-a/);
  assert.equal(fittedPaladinItemArt({id},{slot},'warrior'),null);
 }
 assert.match(fittedPaladinItemArt({id:'weapon_paladin_0'},{slot:'weapon'},'paladin').shape,/sword-a\.svg/);
 assert.match(fittedPaladinItemArt({id:'paladinStarterShield'},{slot:'shield'},'paladin').shape,/shield-b\.svg/);
});
