import {GAME_CONFIG} from '../config/gameConfig.js';
import {EQUIPMENT_SLOTS,canEquip} from '../equipment/armor.js';
import {ITEM_DEFS,addItem,itemDefinition,normalizeEquipmentItem} from '../equipment/items.js';
import {GALA_JEWELRY_ITEMS,galaJewelryId,rollGalaJewelryEffect} from '../equipment/galaJewelry.js';
import {allowedGearRarities} from '../equipment/rarity.js';
import {grantXp,xpForNextLevel} from './progression.js';
import {Save} from './save.js';
import {createCharacter} from '../characters/Character.js';

const TEST_HOST='auralis-master-test.alertpine18.chatgpt.site';
export const TEST_GOLD_AMOUNT=1_000_000;
export const isGearTestHost=(hostname=globalThis.location?.hostname)=>hostname===TEST_HOST;
function eligible(hero,def){
 return !!def?.slot&&EQUIPMENT_SLOTS.includes(def.slot)&&canEquip(def,hero);
}
export function testGearOptions(hero,slot){
 const gala=Object.entries(GALA_JEWELRY_ITEMS).filter(([,def])=>def.galaJewelryEffect==='plain');
 return [...Object.entries(ITEM_DEFS),...gala].filter(([,def])=>def.slot===slot&&eligible(hero,def))
  .map(([id,def])=>({id,level:def.level,rarities:allowedGearRarities(def)})).sort((a,b)=>a.level-b.level);
}
export function testLevelPatch(hero){
 if(hero.level>=GAME_CONFIG.maxLevel)return null;
 const h={...hero};let xp=0;
 for(let level=h.level;level<GAME_CONFIG.maxLevel;level++)xp+=xpForNextLevel(level);
 if(!grantXp(h,Math.max(1,xp-h.xp)))return null;
 const fields=['level','xp','skillPoints','skillPointPolicy','attributePoints','hp','mp','maxHp','maxMp'];
 return Object.fromEntries(fields.map(key=>[key,h[key]]));
}
export function testGearPatch(hero,id,rarity,rng=Math.random){
 let item={id,rarity};const def=itemDefinition(item);
 if(!eligible(hero,def)||!allowedGearRarities(def).includes(rarity))return {error:'invalid'};
 if(def.galaJewelryEffect){
  // The list exposes a single random sample per Gala tier, not each named affix.
  if(def.galaJewelryEffect!=='plain')return {error:'invalid'};
  item={id:galaJewelryId(def.level,def.slot,rollGalaJewelryEffect(rng())),rarity};
 }
 const fork={bagExtraRows:hero.bagExtraRows,inventory:[...hero.inventory]};
 // Test grants use the same affixes as real monster drops.
 if(!addItem(fork,normalizeEquipmentItem(item,{rng})))return {error:'full'};
 return {patch:{inventory:fork.inventory}};
}
// In-place grants use commitGearTest: exact host, active slot, first checkpoint
// and rollback on a failed save, just like gear and level grants.
export function testGoldPatch(hero){
 const gold=hero.gold;
 if(!Number.isSafeInteger(gold)||gold<0||gold>Number.MAX_SAFE_INTEGER-TEST_GOLD_AMOUNT)return {error:'invalid'};
 return {patch:{gold:gold+TEST_GOLD_AMOUNT}};
}
const testKey=slot=>Save.key(slot)+'_master_test_gear_checkpoint';
const currentSave=(scene)=>!scene?.closed&&scene?.hero&&Number.isInteger(scene.saveSlot)&&scene.saveSlot===Save.activeSlot;
export function getGearTestBackup(scene,storage=globalThis.localStorage){
 if(!isGearTestHost()||!currentSave(scene))return null;
 try{
  const raw=storage.getItem(testKey(scene.saveSlot));
  if(!raw)return null;const before=Save.validateImport(raw);
  return before.ok&&before.data.name===scene.hero.name&&before.data.classId===scene.hero.classId?before.data:null;
 }catch{return null;}
}
export function clearGearTestBackup(slot,storage=globalThis.localStorage){
 if(isGearTestHost())try{storage.removeItem(testKey(slot));}catch{}
}
function ensureCheckpoint(scene,storage){
 try{
  if(getGearTestBackup(scene,storage))return true;
  if(!scene.save())return false;
  const raw=storage.getItem(Save.key(scene.saveSlot));
  if(!raw)return false;
  storage.setItem(testKey(scene.saveSlot),raw);
  return true;
 }catch{return false;}
}
export function commitGearTest(scene,change,storage=globalThis.localStorage){
 if(!isGearTestHost()||!currentSave(scene))return 'invalid';
 const {patch,error}=change(scene.hero);
 if(!patch)return error||'invalid';
 if(!ensureCheckpoint(scene,storage))return 'save';
 const before=Object.fromEntries(Object.keys(patch).map(key=>[key,scene.hero[key]]));
 Object.assign(scene.hero,patch);
 let saved=false;
 try{saved=scene.save();}catch{}
 if(!saved){
  Object.assign(scene.hero,before);
  return 'save';
 }
 scene.refreshHud();
 return 'ok';
}
export async function restoreGearTest(scene,storage=globalThis.localStorage){
 const data=getGearTestBackup(scene,storage);
 if(!data||scene.canRestoreCharacter&&!scene.canRestoreCharacter(data))return 'invalid';
 if(!Save.write(data,scene.saveSlot))return 'save';
 // World shutdown persists the live hero. Replace it first, as SavePanel
 // does for imports, so that a restart cannot overwrite the checkpoint.
 scene.hero=createCharacter(data);
 clearGearTestBackup(scene.saveSlot,storage);
 await scene.requestReload();
 return 'ok';
}
