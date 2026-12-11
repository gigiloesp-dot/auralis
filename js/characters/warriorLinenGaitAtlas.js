import {WARRIOR_LINEN_GAIT_PAGES,warriorLinenGaitData} from './warriorLinenGaitData.js';

export const WARRIOR_LINEN_GAIT_SLOTS=Object.freeze(['pants','boots','chest','gloves']);
const DIR='assets/equipment/warrior-linen/gait/';
const pageKey=p=>'equipment-warrior-linen-gait-'+p;
const WIDTH=100,HEIGHT=112,STRIDE=14,ARMED=8*48;
const registered=new WeakSet();
let records;
export function queueWarriorLinenGait(scene){
 for(let i=0;i<WARRIOR_LINEN_GAIT_PAGES;i++)if(!scene.textures.exists(pageKey(i)))scene.load.image(pageKey(i),DIR+'page-'+i+'.webp');
 scene.load.once('complete',()=>registerWarriorLinenGait(scene.textures));
}
export function registerWarriorLinenGait(textures){
 if(registered.has(textures))return true;
 if(Array.from({length:WARRIOR_LINEN_GAIT_PAGES},(_,p)=>p).some(p=>!textures.exists(pageKey(p))))return false;
 records??=new DataView(Uint8Array.from(atob(warriorLinenGaitData),c=>c.charCodeAt(0)).buffer);
 for(let i=0;i<records.byteLength/STRIDE;i++){
  const at=i*STRIDE,get=(n)=>records.getUint16(at+n*2,true);
  const texture=textures.get(pageKey(get(0))),name=String(i);
  if(!texture.has(name))texture.add(name,0,get(1),get(2),get(3),get(4)).setTrim(WIDTH,HEIGHT,get(5),get(6),get(3),get(4));
 }
 registered.add(textures);
 return true;
}
export function warriorLinenGaitFrame(textureKey,name,slot){
 const f=Number(name),s=WARRIOR_LINEN_GAIT_SLOTS.indexOf(slot);
 let p=-1;
 if(s<0||!Number.isInteger(f)||f<0)return null;
 if(textureKey==='actor-swordsman-greatsword'){
  const d=Math.floor(f/145),within=f%145-97;
  if(d<8&&within>=0&&within<48)p=d*48+within;
 }else if(textureKey==='actor-swordsman-registered'&&f>=16&&f<656)p=ARMED+f-16;
 if(p<0)return null;
 const n=p*4+s;
 return {key:pageKey(records.getUint16(n*STRIDE,true)),frame:String(n)};
}
