export const MAGE_STARTER_STAFF_ID='weapon_mage_0';
export const MAGE_STARTER_STAFF_KEY='mage-starter-staff-b';
export const MAGE_STARTER_STAFF_URL='assets/equipment/mage-starter/staff-b.svg';

// Same vertical texture as the item icon. Its canvas grip and actual ember
// center are independent of the sprite's outline / empty texture margins.
export const MAGE_STARTER_STAFF=Object.freeze({
 width:48,height:144,gripX:22,gripY:100,emberX:24,emberY:24,
});
export function mageStarterStaffPose(shaftRotation,gripToEmber){
 const {width,height,gripX,gripY,emberX,emberY}=MAGE_STARTER_STAFF;
 const scale=gripToEmber/(gripY-emberY);
 return {originX:gripX/width,originY:gripY/height,scale,rotation:shaftRotation+Math.PI/2,
  muzzle:{x:gripToEmber,y:(emberX-gripX)*scale}};
}
