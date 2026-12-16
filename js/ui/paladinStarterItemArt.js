import {paladinTier,paladinTierIcon} from '../characters/PaladinTierProfile.js';
import {PALADIN_STARTER_SWORD,PALADIN_STARTER_SHIELD,PALADIN_WEAPON_ART,PALADIN_LINEN_PIECES} from '../characters/PaladinStarterWardrobe.js';

const image=(url,body)=>'<image href="'+url+'" '+body+'/>';
const art={
 chest:'<path d="M17 7l4 4h6l4-4 9 5-2 10-6-2 3 19H13l3-19-6 2-2-10z" fill="#ad8f6e" stroke="#48392f" stroke-width="1.5"/><path d="m20 9 4 7 3-5m-11 13 16 1m-10 1-2 10m8-10 2 9" fill="none" stroke="#6b4c39" stroke-width="2"/><path d="m17 16 1 5m12-5-1 6m-11 8-2 5m14-6 2 6" fill="none" stroke="#d7bb94"/>',
 pants:'<path d="M12 8h24l1 31h-9l-3-18h-2l-3 18h-9z" fill="#534941" stroke="#302927" stroke-width="1.5"/><path d="M12 13h24m-20 1-2 22m19-22 2 21M20 20l-3 6m14-6 3 6" fill="none" stroke="#867264" stroke-width="1.3"/>',
 boots:'<path d="M10 10h11l1 18 2 5v6H6l-2-5 3-4zM27 8h11l1 17 4 5 1 6H25l-1-6 2-5z" fill="#765137" stroke="#382a23" stroke-width="1.5"/><path d="M10 13h10m-11 9 13 1M7 32l11 1m10-21 10-1m-11 10 11-2m-11 12 13-1" fill="none" stroke="#ab7f56" stroke-width="1.5"/>',
 gloves:'<path d="m9 12 13 2-2 21-14-1zm18 1 13-3 3 21-14 3z" fill="#654331" stroke="#3b2c26" stroke-width="1.5"/><path d="m9 16 12 4m-13 1 12 4m-13 1 12 5m9-14 13-4m-12 9 12-4m-11 9 12-4" fill="none" stroke="#a57c57" stroke-width="1.4"/>',
};
export function fittedPaladinItemArt(item,definition,classId){
 const slot=definition?.slot;
 const tier=classId==='paladin'||slot==='weapon'?paladinTier(item,slot):0;
 if(tier)return {theme:'paladin',key:slot+'-tier-'+tier,shape:paladinTierIcon(tier,slot)};
 if(item?.id===PALADIN_STARTER_SWORD&&slot==='weapon')
  return {theme:'paladin',key:'sword-a',shape:'<g transform="rotate(-45 24 24)">'+image(PALADIN_WEAPON_ART.sword.url,'x="1" y="17" width="46" height="14"')+'</g>'};
 if(item?.id===PALADIN_STARTER_SHIELD&&slot==='shield')
  return {theme:'paladin',key:'shield-b',shape:image(PALADIN_WEAPON_ART.shield.url,'x="11" y="5" width="26" height="38"')};
 if(classId==='paladin'&&PALADIN_LINEN_PIECES[slot]?.includes(item?.id))
  return {theme:'paladin',key:'linen-a-'+slot,shape:art[slot]};
 return null;
}
