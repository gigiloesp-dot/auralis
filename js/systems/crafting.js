import {CLASSES} from '../characters/classes.js';
import {GALA_KEY_TIERS,GALA_KEY_PARTS_REQUIRED,GALA_KEY_DROP} from '../equipment/galaKeys.js';
import {GENERATED_ITEMS} from '../equipment/catalog.js';
import {addItem,ITEM_DEFS,itemCount,normalizeEquipmentItem} from '../equipment/items.js';
import {CRAFT_COMPONENTS,CRAFTING_MATERIALS} from '../equipment/craftingMaterials.js';
import {allowedGearRarities,isJewelry} from '../equipment/rarity.js';
import {REFINEMENT_SCROLL_IDS} from '../equipment/refinement.js';
import {npcShopCategory} from '../npc/shopCategories.js';
import {isVipMerchant,VIP_MERCHANTS} from '../npc/settlementVipMerchants.js';
import {getRegionContent} from '../world/regionContent.js';
import {REGIONS} from '../world/worldData.js';
import {createDungeonContent,DUNGEONS} from '../dungeons/dungeonData.js';
import {CATACOMBS,createCatacombContent} from '../dungeons/catacombData.js';
import {MONSTER_TYPES,monsterKind} from '../monsters/monsters.js';
import {CRAFT_DROP_RATES,CRAFT_DROP_QUANTITIES} from '../loot/craftingDrops.js';
import {equipmentPrice} from './trading.js';

const classes=Object.freeze(Object.keys(CLASSES));
const armorSlots=new Set(['boots','chest','gloves','pants']);
const categoryFor=slot=>slot==='weapon'||slot==='shield'?'weapon':armorSlots.has(slot)?'armor':isJewelry(slot)||slot==='scroll'||slot==='galaKey'?'consumables':null;
const regionFor=level=>level<25?'forest':level<35?'north':level<=42?'ancient':'desert';
const orderOf={common:0,uncommon:1,epic:2,legendary:3};
// The catalogue prices recipe inputs, not inventory stacks: a requirement may
// span several stacks. Drop rates, stack limits and gold fees stay unchanged.
const materialRequirementMultiplier=Object.freeze({ore:7,fiber:7,seal:2});
const ingredient=(id,quantity,{scale=true}={})=>Object.freeze({
 id,quantity:quantity*(scale?materialRequirementMultiplier[CRAFTING_MATERIALS[id].component]:1)
});
function makeRecipe(id,rarity,{level,slot,allowedClasses},ingredients,gold){
 return Object.freeze({id:id+':'+rarity,item:Object.freeze({id,rarity,quantity:1}),slot,level,
  classes:allowedClasses?Object.freeze([...allowedClasses]):classes,category:categoryFor(slot),ingredients:Object.freeze(ingredients),gold});
}
function equipmentRecipe(id,def,rarity){
 const {level,slot}=def,tier=def.tier??0,quality=orderOf[rarity],region=regionFor(level);
 const {ore,fiber,seal}=CRAFT_COMPONENTS[region],main=7+tier*2,side=3+tier;
 const metal=slot==='weapon'&&!['bow','staff'].includes(def.kind)||slot==='shield'||isJewelry(slot);
 const heavy=['weapon','shield','chest','pants'].includes(slot);
 const mainQuantity=(heavy?main:main-2)+[0,4,10,26][quality],sideQuantity=side+[0,2,4,15][quality];
 const ingredients=[ingredient(metal?ore:fiber,mainQuantity),ingredient(metal?fiber:ore,sideQuantity)];
 if(rarity==='epic'&&level>=15)ingredients.push(ingredient(seal,level===56&&heavy?2:1));
 if(rarity==='legendary')ingredients.push(ingredient(seal,level>=48&&heavy?3:2));
 const fee=[40+3*level*level,110+7*level*level,350+13*level*level,2500+80*level*level][quality];
 // Craft-and-resell never turns gold into more gold; material prices don't
 // need to rescue a broken economy. This still costs less than buying gear.
 const floor=Math.floor(equipmentPrice({id,rarity})*.25)+1;
 const step=rarity==='legendary'?100:5,gold=Math.ceil(Math.max(fee,floor)/step)*step;
 return makeRecipe(id,rarity,def,ingredients,gold);
}
const catalogue=Object.freeze([
 ...Object.entries({...GENERATED_ITEMS,paladinStarterShield:ITEM_DEFS.paladinStarterShield}).flatMap(([id,def])=>
  categoryFor(def.slot)?allowedGearRarities(def).map(r=>equipmentRecipe(id,def,r)):[]),
 makeRecipe(REFINEMENT_SCROLL_IDS.weapon,'common',{level:1,slot:'scroll'},[ingredient(CRAFT_COMPONENTS.forest.fiber,16,{scale:false}),ingredient(CRAFT_COMPONENTS.forest.ore,10,{scale:false})],7300),
 ...GALA_KEY_TIERS.map(t=>makeRecipe(t.key,'common',{level:t.level,slot:'galaKey'},[ingredient(t.part,GALA_KEY_PARTS_REQUIRED,{scale:false})],0)),
 makeRecipe(REFINEMENT_SCROLL_IDS.armor,'common',{level:1,slot:'scroll'},[ingredient(CRAFT_COMPONENTS.forest.fiber,10,{scale:false}),ingredient(CRAFT_COMPONENTS.forest.ore,6,{scale:false})],4300)
].sort((a,b)=>a.level-b.level||a.slot.localeCompare(b.slot)||a.item.id.localeCompare(b.item.id)||orderOf[a.item.rarity]-orderOf[b.item.rarity]));
const recipesById=new Map(catalogue.map(r=>[r.id,r]));
const noRecipes=Object.freeze([]);
const vipRecipes=Object.freeze(catalogue.filter(r=>r.item.rarity==='legendary'));
const byCategory=Object.freeze(Object.fromEntries(['weapon','armor','consumables'].map(category=>[category,Object.freeze(catalogue.filter(r=>r.category===category&&r.item.rarity!=='legendary'))])));
const registeredVip=npc=>isVipMerchant(npc)&&VIP_MERCHANTS.some(shop=>shop.id===npc.id&&shop.region===npc.region&&shop.townId===npc.townId);
export function craftingRecipes(npc){return registeredVip(npc)?vipRecipes:byCategory[npcShopCategory(npc)]||noRecipes;}
const craftsAt=(recipe,npc)=>recipe.item.rarity==='legendary'?registeredVip(npc):!isVipMerchant(npc)&&recipe.category===npcShopCategory(npc);

const bossRules={
 mini:{ru:'Мини-боссы и боссы подземелий',en:'Minibosses and dungeon bosses',es:'Minijefes y jefes de mazmorra'},
 world:{ru:'Мировые боссы',en:'World bosses',es:'Jefes de mundo'}
};
const mobNames={ru:'Обычные монстры',en:'Ordinary monsters',es:'Monstruos normales'};
const commonExamples={forest:'forestWolf',north:'iceWolf',ancient:'fallenKnight',desert:'ancientSentinel'};
const sourceCache=new Map();
export function craftingSources(itemId){
 const keyTier=GALA_KEY_TIERS.find(t=>t.part===itemId);
 if(keyTier){
  if(sourceCache.has(itemId))return sourceCache.get(itemId);
  const c=createCatacombContent(keyTier.catacomb,5),boss=c.bosses[0];
  const rows=Object.freeze([[1,GALA_KEY_DROP.single],[2,GALA_KEY_DROP.double]].map(([quantity,chance])=>Object.freeze({
   region:keyTier.region,kind:'boss',type:'dungeon',names:c.names,quantity,chance,
   minLevel:boss.level,maxLevel:boss.level,examples:quantity===1?[boss.names]:[]
  })));
  sourceCache.set(itemId,rows);return rows;
 }
 const def=CRAFTING_MATERIALS[itemId];
 if(!Object.hasOwn(CRAFTING_MATERIALS,itemId))return noRecipes;
 if(sourceCache.has(itemId))return sourceCache.get(itemId);
 const {region,component}=def,area=getRegionContent(region),regional=REGIONS[region];
 let rows;
 const source=(kind,type,names,chance,levels,examples)=>Object.freeze({region,kind,type,name:names.ru,names:Object.freeze(names),chance,
  minLevel:Math.min(...levels),maxLevel:Math.max(...levels),quantity:CRAFT_DROP_QUANTITIES[component],examples:Object.freeze(examples.map(n=>Object.freeze({...n})))});
 if(component==='seal'){
  const dungeons=[...DUNGEONS.filter(d=>d.region===region).map(d=>createDungeonContent(d.id,'easy')),...CATACOMBS.filter(d=>d.region===region).map(d=>createCatacombContent(d.id,5))];
  const mini=area.bosses.filter(b=>b.bossType==='mini'),world=area.bosses.filter(b=>b.bossType==='world'),inside=dungeons.flatMap(d=>d.bosses);
  rows=[
   source('boss','mini',bossRules.mini,CRAFT_DROP_RATES.mini,[...mini,...inside].map(d=>d.level),[...mini.slice(0,2),...inside.slice(0,1)].map(d=>monsterKind(d).names)),
   source('boss','world',bossRules.world,CRAFT_DROP_RATES.world,world.map(b=>b.level),world.slice(0,2).map(d=>monsterKind(d).names))
  ];
 }else{
  const representative=area.camps.filter(c=>c.type===commonExamples[region]).slice(0,2).map(c=>monsterKind(c.spawns[0]).names);
  if(!representative.length)representative.push(MONSTER_TYPES[commonExamples[region]].names);
  const levels=[regional.minLevel,regional.maxLevel,...CATACOMBS.filter(d=>d.region===region).flatMap(d=>d.levels)];
  rows=[source('monster',commonExamples[region],mobNames,CRAFT_DROP_RATES[component],levels,representative)];
 }
 const result=Object.freeze(rows);sourceCache.set(itemId,result);return result;
}
const funds=hero=>Number.isSafeInteger(hero?.gold)&&hero.gold>=0?hero.gold:0;
const materialCount=(items,id)=>items.reduce((sum,item)=>sum+(item?.id===id?itemCount(item):0),0);
function buildCraft(hero,npc,recipeId){
 const recipe=recipesById.get(recipeId);
 if(!recipe||!craftsAt(recipe,npc)||hero?.region!==npc?.region||typeof hero?.region!=='string'||!(hero.hp>0)||!Array.isArray(hero.inventory))return {ok:false,reason:'invalid'};
 const ownedGold=funds(hero),gold=recipe.gold,ingredients=recipe.ingredients.map(need=>({...need,owned:materialCount(hero.inventory,need.id)}));
 const common={recipe,gold,ownedGold,ingredients};
 if(ingredients.some(need=>need.owned<need.quantity))return {ok:false,reason:'materials',...common};
 if(ownedGold<gold)return {ok:false,reason:'funds',...common};
 const inventory=hero.inventory.map(item=>({...item}));
 for(const need of ingredients){
  let pending=need.quantity;
  for(let i=inventory.length-1;i>=0&&pending>0;i--){
   const item=inventory[i];if(item.id!==need.id)continue;
   const quantity=itemCount(item),used=Math.min(pending,quantity);pending-=used;
   if(used===quantity)inventory.splice(i,1);else item.quantity=quantity-used;
  }
 }
 if(!addItem({inventory,bagExtraRows:hero.bagExtraRows},recipe.item))return {ok:false,reason:'full',...common};
 return {ok:true,inventory,...common};
}
export function craftPreview(hero,npc,recipeId){
 const {inventory,...preview}=buildCraft(hero,npc,recipeId);
 return preview;
}
const transactions=new WeakSet();
export function craftItem(hero,npc,recipeId,persist,rng=Math.random){
 if(typeof persist!=='function'||transactions.has(hero))return {ok:false,reason:'invalid'};
 const result=buildCraft(hero,npc,recipeId);
 if(!result.ok)return result;
 const previous=hero.inventory,gold=hero.gold;
 transactions.add(hero);
 try{
  let crafted=result.recipe.item;
  if(crafted.rarity==='legendary'){
   // An equipment item always appends one new slot in buildCraft. Only after
   // validation do we replace its provisional copy with a fresh loot-style
   // affix, included in the same save as the ingredients and gold.
   crafted=normalizeEquipmentItem(crafted,{rng});
   result.inventory[result.inventory.length-1]=crafted;
  }
  hero.inventory=result.inventory;hero.gold=result.ownedGold-result.gold;
  if(persist()===true)return {ok:true,recipe:result.recipe,item:crafted,gold:result.gold};
 }catch{}finally{transactions.delete(hero);}
 hero.inventory=previous;hero.gold=gold;return {ok:false,reason:'storage'};
}
