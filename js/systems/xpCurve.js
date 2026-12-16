import {GAME_CONFIG} from '../config/gameConfig.js';
export const XP_CURVE_VERSION=2;
// Cumulative XP to enter each level. The checkpoints follow finite regional
// quest routes and their required kills, not repeatable farming.
const ENTER_XP=Object.freeze([0,0,78,210,432,780,2100,3700,5300,8000,11500,15300,18667,22033,25400,33100,39450,45800,53800,64900,71600,78900,86900,95700,105300,115800,132000,177000,217000,260000,300000,344000,385000,430000,490000,534000,567000,590400,615200,795000,987000,1185000,1405000,1770000,1850000,1930000,2010000,2075000,2145000,2215000,2290000,2365000,2420000,2475000,2585000,2690000,2795000]);
export const legacyXpForNextLevel=level=>Math.round(60+level*level*18);
export function v1XpForNextLevel(level){
 return Number.isInteger(level)&&level>=1&&level<GAME_CONFIG.maxLevel?ENTER_XP[level+1]-ENTER_XP[level]:legacyXpForNextLevel(level);
}
export function xpForNextLevel(level){
 if(!Number.isInteger(level)||level<25||level>=GAME_CONFIG.maxLevel)return v1XpForNextLevel(level);
 const base=v1XpForNextLevel(level);
 // A band applies to the hero's current level, not to the location or the
 // source of XP. Higher bands replace the multiplier, they do not compound.
 return Math.ceil(base*(level>=41?3.5:level>=37?3:2));
}
export function xpCurveState(data,level,{fromSave=false}={}){
 const raw=Number.isFinite(data.xp)?Math.min(Number.MAX_SAFE_INTEGER,Math.max(0,data.xp)):0;
 let xp=raw;
 if(fromSave&&level<GAME_CONFIG.maxLevel){
  const previous=data.xpCurveVersion;
  const old=previous===1?v1XpForNextLevel(level):previous===0||previous===undefined?legacyXpForNextLevel(level):null;
  // Preserve the fraction of a legitimate saved XP bar. Old imported
  // overflow is left intact and can never award an extra level on reload.
  if(old>0&&raw<old&&old!==xpForNextLevel(level))xp=Math.min(xpForNextLevel(level)-1,Math.floor(raw*xpForNextLevel(level)/old));
 }
 return {xp,xpCurveVersion:XP_CURVE_VERSION};
}
