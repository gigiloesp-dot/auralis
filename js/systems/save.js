import {normalizeQuickItemSlots,normalizeWindPotionUntil} from './quickItems.js';
import {migrateCapitalPosition} from '../world/capitalLocations.js';
import {xpCurveState,XP_CURVE_VERSION} from './xpCurve.js';
import {skillPointState} from './progressionPolicy.js';
import {normalizePersistentProgress} from './progressState.js';
import {STORAGE_KEY} from './storageKeys.js';
import {bagExtraRows} from '../equipment/bagExpansion.js';
import {isRetiredHeadgear,retireEquippedHeadgear} from '../equipment/items.js';
import {GAME_CONFIG} from '../config/gameConfig.js';
const PREFIX='auralis_save_v2_slot_',LEGACY='auralis_save_v1',MIGRATED='auralis_save_v1_migrated';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const num=(x,d)=>Number.isFinite(x)?x:d;
const count=(value,fallback)=>Math.max(0,Math.floor(num(value,fallback)));
const slotOK=s=>Number.isInteger(s)&&s>=1&&s<=GAME_CONFIG.saveSlots;
export const Save={
 activeSlot:1,
 upgradeBackupKey(s=this.activeSlot){return this.key(s)+'_before_level56_update';},
 exportUpgradeBackup(s=this.activeSlot){try{return localStorage.getItem(this.upgradeBackupKey(s));}catch{return null;}},
 backupUpgrade(s=this.activeSlot,raw){try{raw??=localStorage.getItem(this.key(s));if(raw===null)return true;let data;try{data=JSON.parse(raw);}catch{return true;}if([1,2].includes(data.version)&&data.skillPointPolicy!==2&&localStorage.getItem(this.upgradeBackupKey(s))===null)localStorage.setItem(this.upgradeBackupKey(s),raw);return true;}catch{return false;}},
 layoutBackupKey(s=this.activeSlot){return this.key(s)+'_before_spots257_update';},
 exportLayoutBackup(s=this.activeSlot){try{return localStorage.getItem(this.layoutBackupKey(s));}catch{return null;}},
 backupLayout(s=this.activeSlot,raw){try{raw??=localStorage.getItem(this.key(s));if(raw===null)return true;let data;try{data=JSON.parse(raw);}catch{return true;}if(data.worldLayoutVersion!==2&&localStorage.getItem(this.layoutBackupKey(s))===null)localStorage.setItem(this.layoutBackupKey(s),raw);return true;}catch{return false;}},
 headgearBackupKey(s=this.activeSlot){return this.key(s)+'_before_headgear_retirement';},
 backupHeadgear(s=this.activeSlot,raw){try{if(raw===null||raw===undefined)return true;let data;try{data=JSON.parse(raw);}catch{return true;}if((isRetiredHeadgear(data.equipment?.helmet)||data.inventory?.some?.(isRetiredHeadgear)||Object.values(data.worldState?.groundLoot?.drops||{}).some(d=>isRetiredHeadgear(d?.item))||Object.values(data.worldState?.groundLoot?.pending||{}).some(d=>d?.items?.some?.(isRetiredHeadgear)))&&localStorage.getItem(this.headgearBackupKey(s))===null)localStorage.setItem(this.headgearBackupKey(s),raw);return true;}catch{return false;}},
 xpBackupKey(s=this.activeSlot,previous=0){return this.key(s)+(previous===1?'_before_xp_curve_v2':'_before_xp_curve_update');},
 exportXpBackup(s=this.activeSlot,previous=0){try{return localStorage.getItem(this.xpBackupKey(s,previous));}catch{return null;}},
 backupXp(s=this.activeSlot,raw){try{raw??=localStorage.getItem(this.key(s));if(raw===null)return true;let data;try{data=JSON.parse(raw);}catch{return true;}if([1,2,3].includes(data.version)&&data.xpCurveVersion!==XP_CURVE_VERSION){const key=this.xpBackupKey(s,data.xpCurveVersion);if(localStorage.getItem(key)===null)localStorage.setItem(key,raw);}return true;}catch{return false;}},
 setSlot(s){if(!slotOK(s))throw new RangeError('Invalid slot');this.activeSlot=s;},
 replacementBackupKey(s=this.activeSlot){return this.key(s)+'_before_import';},
 exportReplacementBackup(s=this.activeSlot){try{return localStorage.getItem(this.replacementBackupKey(s));}catch{return null;}},
 backupKey(s=this.activeSlot){return this.key(s)+'_backup';},
 backup(s=this.activeSlot){const raw=localStorage.getItem(this.key(s));if(raw!==null&&localStorage.getItem(this.backupKey(s))===null)localStorage.setItem(this.backupKey(s),raw);return raw;},
 exportBackup(s=this.activeSlot){try{return localStorage.getItem(this.backupKey(s));}catch{return null;}},
 key(s=this.activeSlot){if(!slotOK(s))throw new RangeError('Invalid slot');return PREFIX+s;},
 normalize(d){if(!obj(d)||!Number.isFinite(d.x)||!Number.isFinite(d.y))return null;
 return {...normalizePersistentProgress(d),quickItemSlots:normalizeQuickItemSlots(d),windPotionUntil:normalizeWindPotionUntil(d),version:3,updatedAt:num(d.updatedAt,Date.now()),name:typeof d.name==='string'?d.name.slice(0,16):'',region:typeof d.region==='string'?d.region:'forest',classId:typeof d.classId==='string'?d.classId:'warrior',
 ...migrateCapitalPosition(d),level:Math.max(1,Math.min(GAME_CONFIG.maxLevel,Math.trunc(num(d.level,1)))),...xpCurveState(d,Math.max(1,Math.min(GAME_CONFIG.maxLevel,Math.trunc(num(d.level,1)))),{fromSave:true}),
 hp:Math.max(0,num(d.hp,100)),mp:Math.max(0,num(d.mp,100)),gold:count(d.gold,0),storageTransaction:typeof d.storageTransaction==='string'?d.storageTransaction.slice(0,128):null,potions:{hp:count(d.potions?.hp,3),mp:count(d.potions?.mp,3)},
 ...retireEquippedHeadgear(d.equipment,d.inventory,d.retiredHeadgear),bagExtraRows:bagExtraRows(d),quests:obj(d.quests)?d.quests:{},
 stats:obj(d.stats)?d.stats:{},attributePoints:Math.max(0,num(d.attributePoints,Math.max(0,(num(d.level,1)-1)*3))),...skillPointState(d),skills:Array.isArray(d.skills)?d.skills:[],learnedSkills:obj(d.learnedSkills)?d.learnedSkills:{},skillSlots:Array.isArray(d.skillSlots)?d.skillSlots.slice(0,4):[null,null,null,null]};},
 load(s=this.activeSlot){try{let raw=localStorage.getItem(this.key(s));if(!raw&&s===1&&!localStorage.getItem(MIGRATED)){const old=localStorage.getItem(LEGACY);if(old){const migrated=this.normalize(JSON.parse(old));if(migrated){if(!this.backupUpgrade(s,old)||!this.backupLayout(s,old)||!this.backupXp(s,old)||!this.backupHeadgear(s,old))return migrated;if(this.write(migrated,s)){localStorage.setItem(MIGRATED,'1');raw=localStorage.getItem(this.key(s));}else return migrated;}}}if(!raw)return null;try{this.backup(s);}catch{}const data=JSON.parse(raw);this.backupUpgrade(s,raw);this.backupLayout(s,raw);this.backupXp(s,raw);this.backupHeadgear(s,raw);return [2,3].includes(data.version)?this.normalize(data):null;}catch{return null;}},
 write(data,s=this.activeSlot){try{const d=this.normalize(data);if(!d)return false;const old=localStorage.getItem(this.key(s))??(s===1&&!localStorage.getItem(MIGRATED)?localStorage.getItem(LEGACY):null);if(!this.backupUpgrade(s,old)||!this.backupLayout(s,old)||!this.backupXp(s,old)||!this.backupHeadgear(s,old))return false;this.backup(s);d.updatedAt=Date.now();localStorage.setItem(this.key(s),JSON.stringify(d));return true;}catch{return false;}},
 list(){return Array.from({length:GAME_CONFIG.saveSlots},(_,i)=>{const slot=i+1,d=this.load(slot);return {slot,exists:!!d,level:d?.level??null,classId:d?.classId??null,name:d?.name??null,updatedAt:d?.updatedAt??null};});},
 resolveStorage(s){try{const raw=localStorage.getItem(STORAGE_KEY);if(!raw)return true;let state;try{state=JSON.parse(raw);}catch{return true;}const pending=state?.pending;if(!pending||pending.slot!==s)return true;const applied=typeof pending.transactionId==='string'&&this.load(s)?.storageTransaction===pending.transactionId;if(!applied&&!this.write(pending.hero,s))return false;delete state.pending;localStorage.setItem(STORAGE_KEY,JSON.stringify(state));return true;}catch{return false;}},
 delete(s){try{const key=this.key(s);if(!this.resolveStorage(s))return false;this.backup(s);if(s===1)localStorage.setItem(MIGRATED,'1');localStorage.removeItem(key);return true;}catch{return false;}},
 export(s=this.activeSlot){const d=this.load(s);return d?JSON.stringify(d,null,2):null;},
 validateImport(json){
  if(typeof json!=='string'||json.length>2*1024*1024)return {ok:false,reason:'size'};
  let parsed;try{parsed=JSON.parse(json);}catch{return {ok:false,reason:'json'};}
  if(!obj(parsed))return {ok:false,reason:'data'};
  if(parsed.version!==undefined&&![1,2,3].includes(parsed.version))return {ok:false,reason:'version'};
  const data=this.normalize(parsed);return data?{ok:true,data}:{ok:false,reason:'data'};
 },
 import(json,s=this.activeSlot){try{
  const checked=this.validateImport(json);if(!checked.ok||!this.resolveStorage(s))return false;
  const current=localStorage.getItem(this.key(s));
  // Preserve the latest pre-import character as well as its original raw backup.
  if(current!==null)localStorage.setItem(this.replacementBackupKey(s),current);
  localStorage.setItem(this.key(s)+'_last_import_source',json);
  return this.write(checked.data,s);
 }catch{return false;}}
};