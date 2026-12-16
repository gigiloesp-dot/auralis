import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {itemDefinition} from '../js/equipment/items.js';
import {MAGE_STARTER_STAFF,MAGE_STARTER_STAFF_ID,MAGE_STARTER_STAFF_URL,mageStarterStaffPose} from '../js/characters/animations/mageStarterStaff.js';

test('staff B uses the level-one staff without changing another item',()=>{
 assert.equal(MAGE_STARTER_STAFF_ID,'weapon_mage_0');
 assert.equal(itemDefinition({id:MAGE_STARTER_STAFF_ID})?.kind,'staff');
});
test('staff B shot socket maps onto the drawn ember for every orientation',()=>{
 const {width,height,emberX,emberY}=MAGE_STARTER_STAFF;
 for(const length of [12,25,48]){
  for(let direction=0;direction<8;direction++){
   const angle=direction*Math.PI/4;
   const sprite=mageStarterStaffPose(angle,length);
   const ex=(emberX-sprite.originX*width)*sprite.scale;
   const ey=(emberY-sprite.originY*height)*sprite.scale;
   const imageX=ex*Math.cos(sprite.rotation)-ey*Math.sin(sprite.rotation);
   const imageY=ex*Math.sin(sprite.rotation)+ey*Math.cos(sprite.rotation);
   const shotX=sprite.muzzle.x*Math.cos(angle)-sprite.muzzle.y*Math.sin(angle);
   const shotY=sprite.muzzle.x*Math.sin(angle)+sprite.muzzle.y*Math.cos(angle);
   assert.ok(Math.hypot(imageX-shotX,imageY-shotY)<1e-10);
  }
 }
});
test('the baked ember and static halo use the registered art coordinates',()=>{
 const art=readFileSync(new URL('../'+MAGE_STARTER_STAFF_URL,import.meta.url),'utf8');
 const {width,height,emberX,emberY}=MAGE_STARTER_STAFF;
 assert.match(art,new RegExp('viewBox="0 0 '+width+' '+height+'"'));
 assert.match(art,new RegExp('cx="'+emberX+'" cy="'+emberY+'"[^>]*fill="url\\(#ember\\)"'));
 assert.match(art,/id="glow"/);
 assert.doesNotMatch(art,/<animate/);
});
