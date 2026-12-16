import {mageTier,mageTierIcon} from '../characters/MageTierProfile.js';
import {MAGE_WARDROBE_PIECES} from '../characters/MageStarterWardrobe.js';
import {MAGE_STARTER_STAFF_ID,MAGE_STARTER_STAFF_URL} from '../characters/animations/mageStarterStaff.js';

const slots={
 chest:'<path d="M17 7l4 4h6l4-4 9 5-2 11-6-2 3 19H13l3-19-6 2-2-11z" fill="#79505a" stroke="#432e36" stroke-width="1.5"/><path d="m22 11 2 5 2-5m-11 13 18 2m-11 0-3 10m8-10 2 10" fill="none" stroke="#554a43" stroke-width="2"/><path d="m17 18 1 4m12-5-1 6m-11 8-2 5m14-6 2 6" fill="none" stroke="#b48189"/>',
 pants:'<path d="M12 8h24l1 31h-9l-3-18h-2l-3 18h-9z" fill="#685748" stroke="#3c3028" stroke-width="1.5"/><path d="M12 13h24m-20 1-2 22m19-22 2 21M20 20l-3 6m14-6 3 6" fill="none" stroke="#a1886c" stroke-width="1.3"/>',
 boots:'<path d="M10 10h11l1 18 2 5v6H6l-2-5 3-4zM27 8h11l1 17 4 5 1 6H25l-1-6 2-5z" fill="#684631" stroke="#382a23" stroke-width="1.5"/><path d="M10 13h10m-11 9 13 1M7 32l11 1m10-21 10-1m-11 10 11-2m-11 12 13-1" fill="none" stroke="#a18168" stroke-width="1.5"/>',
 gloves:'<path d="m9 12 13 2-2 21-14-1zm18 1 13-3 3 21-14 3z" fill="#674c40" stroke="#3b2c26" stroke-width="1.5"/><path d="m9 16 12 4m-13 1 12 4m-13 1 12 5m9-14 13-4m-12 9 12-4m-11 9 12-4" fill="none" stroke="#a57c68" stroke-width="1.4"/>',
};
export function fittedMageItemArt(item,definition,classId){
 const slot=definition?.slot;
 const tier=slot==='weapon'||classId==='mage'?mageTier(item,slot):0;
 if(tier)return {theme:'mage',key:slot+'-tier-'+tier,shape:mageTierIcon(tier,slot)};
 if(item?.id===MAGE_STARTER_STAFF_ID&&slot==='weapon')
  return {theme:'mage',key:'amber-staff-b',shape:'<g transform="rotate(-42 24 24)"><image href="'+MAGE_STARTER_STAFF_URL+'" x="10" y="1" width="28" height="46"/></g>'};
 if(classId==='mage'&&MAGE_WARDROBE_PIECES[slot]?.includes(item?.id))
  return {theme:'mage',key:'plum-b-'+slot,shape:slots[slot]};
 return null;
}
