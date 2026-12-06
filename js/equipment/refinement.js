export const MAX_REFINEMENT=13;
export const REFINEMENT_SCROLL_IDS=Object.freeze({weapon:'weaponRefinementScroll',armor:'armorRefinementScroll'});
const PROTECTION_IDS=Object.freeze({weapon:'weaponRefinementWard',armor:'armorRefinementWard'});
const LUCKY_ID='refinementLuckyStone';
const scroll=(names,icon,refineUse,price)=>Object.freeze({
 slot:null,level:1,stackLimit:100,saleValue:0,name:names.ru,names:Object.freeze(names),
 refinementScroll:true,refineUse,price,iconURL:'assets/icons/vip/'+icon+'.svg'
});
export const REFINEMENT_SCROLL_ITEMS=Object.freeze({
 [REFINEMENT_SCROLL_IDS.weapon]:scroll({ru:'Свиток дарования оружия',en:'Weapon Enchantment Scroll',es:'Pergamino de mejora de armas'},'weapon-scroll','weaponScroll',10000),
 [REFINEMENT_SCROLL_IDS.armor]:scroll({ru:'Свиток дарования доспехов',en:'Armor Enchantment Scroll',es:'Pergamino de mejora de armaduras'},'armor-scroll','armorScroll',6000)
});
const armorSlots=new Set(['chest','gloves','pants','boots','shield']);
const chances=Object.freeze({
 armor:Object.freeze([0,1,1,1,.95,.90,.80,.70,.55,.40,.30,.20,.125,.05]),
 weapon:Object.freeze([0,1,1,1,.925,.85,.75,.65,.50,.35,.25,.15,.08,.01])
});
export const refinementCategory=def=>def?.slot==='weapon'?'weapon':armorSlots.has(def?.slot)?'armor':null;
export function refinementRank(item){
 const value=item?.refinement;
 return typeof value==='number'&&Number.isFinite(value)?Math.min(MAX_REFINEMENT,Math.max(0,Math.trunc(value))):0;
}
export function normalizeRefinement(item,def){
 if(!Object.hasOwn(item,'refinement'))return item;
 const rank=refinementRank(item),result={...item};
 if(refinementCategory(def)&&rank>0)result.refinement=rank;
 else delete result.refinement;
 return result;
}
export function refinementStatMultiplier(item,def){
 const category=refinementCategory(def);
 return category?1+refinementRank(item)*(category==='weapon'?.02:.015):1;
}
export function refinementRules(category,rank,{useProtection=false,useLuckyStone=false}={}){
 if(!Object.hasOwn(chances,category)||!Number.isInteger(rank)||rank<0||rank>=MAX_REFINEMENT)return null;
 const next=rank+1,baseChance=chances[category][next];
 const protectionsRequired=Math.max(0,next-4);
 return {
  current:rank,next,baseChance,chance:useLuckyStone?Math.min(1,(Math.round(baseChance*1000)+100)/1000):baseChance,
  scrollId:REFINEMENT_SCROLL_IDS[category],scrollsRequired:next<=10?1:next===11?2:next===12?3:5,
  protectionId:PROTECTION_IDS[category],protectionsRequired,luckyId:LUCKY_ID,
  goldRequired:next===MAX_REFINEMENT?100000:0,
  failureRank:useProtection&&protectionsRequired>0?rank:next===MAX_REFINEMENT?rank-1:Math.max(Math.min(rank,3),rank-2)
 };
}
