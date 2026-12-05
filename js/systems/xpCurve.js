import {GAME_CONFIG} from '../config/gameConfig.js';
export const XP_CURVE_VERSION=1;
// Cumulative XP to enter each level. The checkpoints follow finite regional
// quest routes and their required kills, not repeatable farming.
const ENTER_XP=Object.freeze([0,0,78,210,432,780,2100,3700,5300,8000,11500,15300,18667,22033,25400,33100,39450,45800,53800,64900,71600,78900,86900,95700,105300,115800,132000,177000,217000,260000,300000,344000,385000,430000,490000,534000,567000,590400,615200,795000,987000,1185000,1405000,1770000,1850000,1930000,2010000,2075000,2145000,2215000,2290000,2365000,2420000,2475000,2585000,2690000,2795000]);
export const legacyXpForNextLevel=level=>Math.round(60+level*level*18);
export function xpForNextLevel(level){
 return Number.isInteger(level)&&level>=1&&level<GAME_CONFIG.maxLevel?ENTER_XP[level+1]-ENTER_XP[level]:legacyXpForNextLevel(level);
}
export function xpCurveState(data,level,{fromSave=false}={}){
 const raw=Number.isFinite(data.xp)?Math.min(Number.MAX_SAFE_INTEGER,Math.max(0,data.xp)):0;
 let xp=raw;
 if(fromSave&&data.xpCurveVersion!==XP_CURVE_VERSION&&level<GAME_CONFIG.maxLevel){
  const old=legacyXpForNextLevel(level);
  // Preserve the fraction of a legitimate saved XP bar. Old imported
  // overflow is left intact and can never award an extra level on reload.
  if(raw<old)xp=Math.min(xpForNextLevel(level)-1,Math.floor(raw*xpForNextLevel(level)/old));
 }
 return {xp,xpCurveVersion:XP_CURVE_VERSION};
}
