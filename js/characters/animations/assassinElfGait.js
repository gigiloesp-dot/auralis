import {elfSocketData,elfStatic} from './assassinElfPoseData.js';
import {wrapPhase} from './archerFootPlant.js';
import {ARCHER_SIDE_PACE_FACTOR,heroScreenPaceFactor} from '../../input/heroJoystickScale.js';
export const ASSASSIN_ELF_GAIT_KEY='actor-assassin-elf-gaits';
export const ASSASSIN_ELF_GAIT_URL='assets/actors/heroes/base/assassin-elf-gaits.webp';
export const ASSASSIN_ELF_CELL=Object.freeze({frameWidth:80,frameHeight:112});
export const ASSASSIN_ELF_SAMPLES=20;
const directions=['e','se','s','sw','w','nw','n','ne'];
const anchors=['neck','chest','hips','rightHand','leftHand','rightFoot','leftFoot'];
const bytes=Uint8Array.from(atob(elfSocketData),c=>c.charCodeAt(0));
const sockets=new DataView(bytes.buffer);
export const assassinGaitPace=magnitude=>magnitude>.5?'run':'walk';
export function advanceAssassinGait(phase,direction,pace,distance,angle){
 const stride=pace==='run'?72:52;
 const factor=heroScreenPaceFactor('assassin',Math.cos(angle),Math.sin(angle));
 return wrapPhase(phase+Math.max(0,distance)*ARCHER_SIDE_PACE_FACTOR/(factor*stride));
}
export function assassinGaitPose(direction,pace,phase){
 const i=directions.indexOf(direction);if(i<0)return null;
 const n=pace==='run'?8+i:i;
 const j=Math.floor(wrapPhase(phase)*ASSASSIN_ELF_SAMPLES);
 const byteStart=(n*ASSASSIN_ELF_SAMPLES+j)*anchors.length*4;
 const component=offset=>(sockets.getUint16(byteStart+offset*2,true)-512)/2;
 return {key:ASSASSIN_ELF_GAIT_KEY,frame:j*16+n,baseline:(238-32)/224,pixelScale:2,sourceBank:j<ASSASSIN_ELF_SAMPLES/2?'run-a':'run-b',anchors:Object.fromEntries(anchors.map((name,k)=>[name,{x:component(k*2),y:component(k*2+1)}]))};
}
export function elfStaticCalibration(scale){
 const footlines={},attachments={};
 for(const [name,[floor,a]] of Object.entries(elfStatic)){
  footlines[name]=floor;
  attachments[name]=Object.fromEntries(anchors.map((key,i)=>[key,{x:(a[i*2]-96)*scale,y:(a[i*2+1]-floor)*scale}]));
 }
 return {footlines,attachments};
}
