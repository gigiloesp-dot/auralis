import {equipmentItemStats,itemCount,itemDefinition,normalizeEquipmentItem,weaponAttackRange} from '../equipment/items.js';
import {refinementCategory,refinementRank,refinementRules,MAX_REFINEMENT} from '../equipment/refinement.js';
import {maxResources} from './attributes.js';

const count=(inventory,id)=>inventory.reduce((total,item)=>total+(item?.id===id?itemCount(item):0),0);
const gold=hero=>Number.isSafeInteger(hero.gold)&&hero.gold>=0?hero.gold:0;
const describe=(item,hero)=>{
 const values=equipmentItemStats(item,hero),range=weaponAttackRange(item,hero);
 return {attackMin:range.min||values.attack,attackMax:range.max||values.attack,defense:values.defense,maxHpBonus:values.maxHpBonus};
};
const getTarget=(hero,target)=>{
 if(target?.source==='bag'&&Number.isInteger(target.index)&&target.index>=0)return hero.inventory[target.index];
 if(target?.source==='equip'&&Object.hasOwn(hero.equipment||{},target.slot))return hero.equipment[target.slot];
};
export function previewRefinement(hero,target,{useProtection=false,useLuckyStone=false}={}){
 if(!hero||!Array.isArray(hero.inventory))return {ok:false,reason:'invalid'};
 const item=getTarget(hero,target),definition=itemDefinition(item),category=refinementCategory(definition);
 if(target?.expectedItem!==undefined&&target.expectedItem!==item)return {ok:false,reason:'stale'};
 if(!category||target.source==='equip'&&target.slot!==definition.slot)return {ok:false,reason:'invalid'};
 const current=refinementRank(item),before=describe(item,hero);
 if(current===MAX_REFINEMENT)return {ok:false,reason:'max',item,current,before,category};
 const rules=refinementRules(category,current,{useProtection,useLuckyStone});
 const {scrollId,scrollsRequired,protectionId,protectionsRequired,luckyId,goldRequired}=rules;
 const scrollsOwned=count(hero.inventory,scrollId),protectionsOwned=count(hero.inventory,protectionId);
 const luckyOwned=count(hero.inventory,luckyId),goldOwned=gold(hero);
 const canUseProtection=protectionsRequired>0&&protectionsOwned>=protectionsRequired,canUseLuckyStone=luckyOwned>0;
 const reason=scrollsOwned<scrollsRequired?'scrolls':goldOwned<goldRequired?'gold':
  useProtection&&!canUseProtection?'protection':useLuckyStone&&!canUseLuckyStone?'lucky':null;
 return {ok:!reason,reason,item,category,...rules,useProtection:!!useProtection,useLuckyStone:!!useLuckyStone,before,after:describe({...item,refinement:rules.next},hero),
  scrollsOwned,protectionsOwned,luckyOwned,goldOwned,canUseProtection,canUseLuckyStone};
}
function spend(inventory,id,quantity){
 const next=[];
 for(const item of inventory){
  if(item?.id!==id||quantity===0){next.push(item);continue;}
  const owned=itemCount(item),used=Math.min(owned,quantity);quantity-=used;
  if(owned>used)next.push({...item,quantity:owned-used});
 }
 return next;
}
export function commitRefinement(hero,target,options={},persist=()=>true,rng=Math.random){
 const preview=previewRefinement(hero,target,options);
 if(!preview.ok)return preview;
 const success=preview.chance===1||rng()<preview.chance;
 const rank=success?preview.next:preview.failureRank;
 const item=normalizeEquipmentItem({...preview.item,refinement:rank});
 const keys=['inventory','equipment','gold','hp','maxHp'];
 const previous=keys.map(key=>[key,Object.hasOwn(hero,key),hero[key]]);
 let nextInventory=hero.inventory.slice();
 if(target.source==='bag')nextInventory[target.index]=item;
 nextInventory=spend(nextInventory,preview.scrollId,preview.scrollsRequired);
 if(options.useProtection)nextInventory=spend(nextInventory,preview.protectionId,preview.protectionsRequired);
 if(options.useLuckyStone)nextInventory=spend(nextInventory,preview.luckyId,1);
 hero.inventory=nextInventory;
 if(preview.goldRequired)hero.gold=preview.goldOwned-preview.goldRequired;
 if(target.source==='equip'){
  hero.equipment={...hero.equipment,[target.slot]:item};
  if(Number.isFinite(hero.level)&&Number.isFinite(hero.hp)){
   hero.maxHp=maxResources(hero).maxHp;
   hero.hp=Math.min(hero.hp,hero.maxHp);
  }
 }
 let saved=false;
 try{saved=persist()===true;}catch{}
 if(!saved){
  for(const [key,had,value] of previous){if(had)hero[key]=value;else delete hero[key];}
  return {...preview,ok:false,reason:'storage'};
 }
 return {...preview,item,success,rank};
}
