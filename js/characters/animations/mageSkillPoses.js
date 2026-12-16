import {mageSkillFrames} from './mageSkillFrames.js';
import {MAGE_DIRECTIONS} from './mageGait.js';
import {castView,readMageCastFrame} from './mageCombo.js';
export const MAGE_SKILL_KEY='actor-mage-skills';
export const MAGE_SKILL_DIR='assets/actors/heroes/base/mage-skills/';
const data=castView(mageSkillFrames);
// The held pose aligns to the gameplay cast timeline, not to FPS.
export function mageSkillPose(direction,id,progress,scale){
 const match=/^mage_(0|[1-9]|1[0-4])$/.exec(id),d=MAGE_DIRECTIONS.indexOf(direction);
 if(!match||d<0)return null;
 const n=Number(match[1]),sample=Math.round(Math.max(0,Math.min(1,progress||0))*9),frame=(n*8+d)*10+sample;
 return {key:MAGE_SKILL_KEY,frame:String(frame),baseline:246/262,pixelScale:192/72,pixelScaleY:262/98,bank:'attack',
  ...readMageCastFrame(data,frame,scale),index:n,progress:Math.max(0,Math.min(1,progress||0))};
}
