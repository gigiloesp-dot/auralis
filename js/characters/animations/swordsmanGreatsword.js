import {SWORDSMAN_DIRECTIONS} from './swordsmanGait.js';
import {swordsmanGreatswordFrames} from './swordsmanGreatswordFrames.js';
import {itemDefinition} from '../../equipment/items.js';

export const SWORDSMAN_GREATSWORD_TEXTURE='actor-swordsman-greatsword';
export const SWORDSMAN_GREATSWORD_DIR='assets/actors/heroes/base/swordsman-greatsword/';
const ATTACK=32,GAIT=24,REST=ATTACK*3,STRIDE=REST+1+2*GAIT;
const floors=[248,247,247,247,248,247,246,247];
const fields=['head','neck','hips','rightShoulder','leftShoulder','rightElbow','leftElbow','rightHand','leftHand','rightHip','leftHip','rightKnee','leftKnee','rightFoot','leftFoot','rightAnkle','leftAnkle'];
const frames=new DataView(Uint8Array.from(atob(swordsmanGreatswordFrames),c=>c.charCodeAt(0)).buffer);
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
export function usesGreatswordVisual(hero){
 if(hero?.classId!=='warrior')return false;
 const def=itemDefinition(hero.equipment?.weapon);
 return def?.slot==='weapon'&&(!def.kind||def.kind==='sword')&&(!def.allowedClasses||def.allowedClasses.includes('warrior'));
}
export function swordsmanGreatswordPose(direction,state,pace,phase,pose,scale){
 const d=SWORDSMAN_DIRECTIONS.indexOf(direction);
 if(d<0||!['idle','run','attack'].includes(state))return null;
 let row=REST,bank='idle',move=null;
 if(state==='attack'){
  move=((Math.trunc(pose.index||0)%3)+3)%3;
  const impact=clamp(pose.impactAt??.63,.1,.9),p=clamp(pose.progress??0,0,1);
  // Align the crossing of the blade with the original contact time.
  const key=[.575,.57,.56][move];
  const t=p<=impact?p/impact*key:key+(p-impact)/(1-impact)*(1-key);
  row=move*ATTACK+Math.round(t*(ATTACK-1));bank='attack';
 }else if(state==='run'&&pace){
  const n=Math.floor(((phase%1+1)%1)*GAIT);
  row=REST+1+Number(pace==='run')*GAIT+n;
  bank=n<GAIT/2?'run-a':'run-b';
 }
 const f=d*STRIDE+row;
 const anchors=Object.fromEntries(fields.map((name,i)=>{
  const at=(f*fields.length+i)*4;
  return [name,{x:frames.getInt16(at,true)*scale/4,y:frames.getInt16(at+2,true)*scale/4}];
 }));
 anchors.chest={x:(anchors.neck.x+anchors.hips.x)/2,y:(anchors.neck.y+anchors.hips.y)/2};
 return {key:SWORDSMAN_GREATSWORD_TEXTURE,frame:String(f),direction,baseline:(floors[d]+33)/310,anchors,bank,move};
}
