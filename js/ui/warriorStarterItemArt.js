import {swordsmanTier,swordsmanTierArtIcon} from '../characters/SwordsmanTierProfile.js';
import {swordsmanArmorIcon} from '../characters/SwordsmanTierWardrobe.js';
import frames,{WARRIOR_LINEN_SIZE} from '../characters/warriorLinenFrames.js';
import {WARRIOR_LINEN_PIECES,WARRIOR_LINEN_URL,WARRIOR_STARTER_SWORD} from '../characters/WarriorLinenWardrobe.js';
const sprite=(name,x,y,w,h,rotate=0)=>{
 const f=frames[name];
 return '<g transform="rotate('+rotate+' '+(x+w/2)+' '+(y+h/2)+')"><svg x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" viewBox="'+[f.x,f.y,f.w,f.h].join(' ')+'"><image href="'+WARRIOR_LINEN_URL+'" width="'+WARRIOR_LINEN_SIZE.w+'" height="'+WARRIOR_LINEN_SIZE.h+'"/></svg></g>';
};
const art={
 chest:sprite('sleeve',5,9,13,16,19)+sprite('sleeve',30,9,13,16,-19)+sprite('tunic',9,5,30,39),
 pants:sprite('thigh',9,15,15,16,6)+sprite('thigh',24,15,15,16,-6)+sprite('shin',8,27,15,16,6)+sprite('shin',25,27,15,16,-6)+sprite('waist',9,5,30,20),
 boots:sprite('boot-shaft',8,7,15,21,5)+sprite('boot-shaft',24,9,15,21,-4)+sprite('boot-foot',6,23,19,20,7)+sprite('boot-foot',23,25,19,20,-7),
 gloves:sprite('wrap',6,9,21,24,14)+sprite('wrap',23,15,20,25,-12),
};
export function fittedWarriorItemArt(item,definition,classId){
 const tier=definition?.slot==='weapon'?swordsmanTier(item,'weapon'):0;
 if(tier)return {theme:'warrior',key:'tier-'+tier+'-weapon',shape:swordsmanTierArtIcon(tier,4)};
 if(item?.id===WARRIOR_STARTER_SWORD&&definition?.slot==='weapon')
  return {theme:'warrior',key:'greatsword-a',shape:'<image href="assets/equipment/warrior-starter/sword-icon.png" x="3" y="3" width="42" height="42"/>'};
 const slot=definition?.slot;
 if(classId==='warrior'&&WARRIOR_LINEN_PIECES[slot]?.includes(item?.id))
  return {theme:'warrior',key:'linen-a-'+slot,shape:art[slot]};
 return swordsmanArmorIcon(item,definition,classId);
}
