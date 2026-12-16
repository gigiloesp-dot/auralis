import {elfComboFrames} from './assassinElfComboData.js';
export const ASSASSIN_ELF_COMBO_KEY='actor-assassin-elf-combo';
export const ASSASSIN_ELF_COMBO_URL='assets/actors/heroes/base/assassin-elf-combo.webp';
export const ASSASSIN_ELF_COMBO_CELL=Object.freeze({frameWidth:128,frameHeight:112});
const directions=['e','se','s','sw','w','nw','n','ne'];
const anchors=['head','neck','chest','hips','rightHand','leftHand','rightFoot','leftFoot'];
const moves=['dagger-right','dagger-left','dagger-cross'];
const impacts=[.63,.65,.70];
const bytes=Uint8Array.from(atob(elfComboFrames),c=>c.charCodeAt(0));
const frames=new DataView(bytes.buffer);
function comboFrame(direction,index,progress){
 const p=Math.max(0,Math.min(1,progress??0)),peak=impacts[index];
 return (direction*3+index)*21+Math.round(p<=peak?p/peak*13:13+(p-peak)/(1-peak)*7);
}
function coordinate(frame,i){return frames.getInt16(frame*36+i*2,true);}
function handAt(frame,i){
 return {x:coordinate(frame,i*2)/4,y:coordinate(frame,i*2+1)/4};
}
export function assassinComboPose(direction,basic){
 const d=directions.indexOf(direction),index=moves.indexOf(basic?.move?.id);
 if(d<0||index<0)return null;
 const frame=comboFrame(d,index,basic.progress);
 return {
  key:ASSASSIN_ELF_COMBO_KEY,frame,baseline:(238-32)/224,pixelScale:2,sourceBank:'attack',
  anchors:Object.fromEntries(anchors.map((name,i)=>[name,handAt(frame,i)])),
  daggerAngles:[coordinate(frame,16)/4096,coordinate(frame,17)/4096],
  direction:d,index
 };
}
// Separate visual trails for each striking hand. The paired strike shares one
// animation contact and still emits the regular single gameplay impact.
export function paintAssassinComboTrail(g,pose,motion,scale,bladeLength){
 const t=motion.progress,peak=impacts[pose.index];
 if(t<peak-.13||t>peak+.14)return;
 const clamp=x=>Math.min(1,Math.max(0,x));
 const envelope=clamp((t-(peak-.13))/.09)*clamp((peak+.14-t)/.10);
 for(const side of pose.index===2?[0,1]:[pose.index]){
  const points=Array.from({length:7},(_,j)=>{
   const frame=comboFrame(pose.direction,pose.index,t-(6-j)*.015);
   const p=handAt(frame,4+side),a=coordinate(frame,16+side)/4096;
   return [p.x*scale+Math.cos(a)*bladeLength,p.y*scale+Math.sin(a)*bladeLength];
  });
  for(let j=1;j<points.length;j++){
   const k=j/(points.length-1);
   g.lineStyle(1.05+1.85*k,0xd3c0ed,envelope*k*.68).beginPath().moveTo(...points[j-1]).lineTo(...points[j]).strokePath();
  }
 }
}
