import {SWORDSMAN_TIER_KEY,SWORDSMAN_TIER_URL,SWORDSMAN_TIER_CELL,swordsmanTierArtFrame} from './SwordsmanTierProfile.js';
import {swordsmanTierAtlasData,swordsmanTierArtGrips} from './swordsmanTierAtlasData.js';
import {swordsmanTierGripData} from './animations/swordsmanTierGripData.js';

export const SWORDSMAN_CLEAN_SCALE_X=220/143,SWORDSMAN_CLEAN_SCALE_Y=155/101;
const width=143,height=101;
const base='assets/actors/heroes/base/swordsman-greatsword-';
const pageKey=(set,i)=>'swordsman-tier-body-'+set+'-'+i;
const dictionaries={};
const gripBytes=new DataView(Uint8Array.from(atob(swordsmanTierGripData),c=>c.charCodeAt(0)).buffer);
export function swordsmanTierSwordPose(frame){
 const n=Number(frame),at=n*12;if(!Number.isInteger(n)||at<0||at+12>gripBytes.byteLength)return null;
 return {x:gripBytes.getInt16(at,true)/16,y:gripBytes.getInt16(at+2,true)/16,
  angle:gripBytes.getInt16(at+4,true)/8192,near:gripBytes.getUint16(at+6,true)/16384,far:gripBytes.getUint16(at+8,true)/16384,
  carry:gripBytes.getUint8(at+10)/255,depth:gripBytes.getUint8(at+11)};
}
export function swordsmanTierBodyFrame(set,frame){
 return dictionaries[set]?.[Number(frame)]??null;
}
export function queueSwordsmanTierSword(scene){
 if(!scene.textures.exists(SWORDSMAN_TIER_KEY))scene.load.spritesheet(SWORDSMAN_TIER_KEY,SWORDSMAN_TIER_URL,{frameWidth:SWORDSMAN_TIER_CELL,frameHeight:SWORDSMAN_TIER_CELL});
 for(const [set,{pages}] of Object.entries(swordsmanTierAtlasData))
  pages.forEach((url,i)=>{const key=pageKey(set,i);if(!scene.textures.exists(key))scene.load.image(key,base+set+'/'+url);});
}
export function registerSwordsmanTierSword(scene){
 for(const [set,{pages,recordB64}] of Object.entries(swordsmanTierAtlasData)){
  if(pages.some((_,i)=>!scene.textures.exists(pageKey(set,i))))continue;
  const records=dictionaries[set]??(dictionaries[set]=[]);
  const data=new DataView(Uint8Array.from(atob(recordB64),c=>c.charCodeAt(0)).buffer);
  for(let off=0;off<data.byteLength;off+=11){
   const id=data.getUint16(off,true),key=pageKey(set,data.getUint8(off+2)),name=String(id),texture=scene.textures.get(key);
   records[id]={key,frame:name};
   if(texture.has(name))continue;
   const w=data.getUint8(off+7),h=data.getUint8(off+8);
   const frame=texture.add(name,0,data.getUint16(off+3,true),data.getUint16(off+5,true),w,h);
   frame.setTrim(width,height,data.getUint8(off+9),data.getUint8(off+10),w,h);
  }
 }
}

// Static cutout over the authored grip. No CanvasTexture or per-pose texture upload.
export class SwordsmanTierSword{
 constructor(scene,reference){this.scene=scene;this.reference=reference;}
 hide(){this.blade?.setVisible(false);this.hand?.setVisible(false);}
 update({tier,pose,scale,body,handFrame}){
  if(!tier||!pose||!this.reference){this.hide();return;}
  const front=this.reference.front,back=this.reference.back;
  const sprite=this.blade??(this.blade=this.scene.add.image(0,0,SWORDSMAN_TIER_KEY,swordsmanTierArtFrame(tier,10)));
  const parent=pose.depth===1?back:front;
  if(sprite.parentContainer!==parent)parent.add(sprite);
  sprite.setFrame(swordsmanTierArtFrame(tier,10));
  const [gx,gy,tx,ty]=swordsmanTierArtGrips[tier-1],len=Math.hypot(tx-gx,ty-gy),axis=Math.atan2(ty-gy,tx-gx);
  const reach=(9+61.5*pose.near+61.5*pose.far)/2;
  this.refinementTipX=(pose.x+Math.cos(pose.angle)*reach)*scale;
  this.refinementTipY=(pose.y+Math.sin(pose.angle)*reach)*scale;
  sprite.setOrigin(gx/SWORDSMAN_TIER_CELL,gy/SWORDSMAN_TIER_CELL)
   .setPosition(pose.x*scale,pose.y*scale).setScale(scale*reach/len,scale*67/len)
   .setRotation(pose.angle-axis).setVisible(true).setAlpha(body.alpha);
  if(body.isTinted)sprite.setTint(body.tintTopLeft);else sprite.clearTint();
  if(pose.depth!==1)front.bringToTop(sprite);
  if(pose.depth===2&&handFrame){
   const glove=this.hand??(this.hand=this.scene.add.image(0,0,handFrame.key,handFrame.frame));
   if(glove.parentContainer!==front)front.add(glove);
   glove.setTexture(handFrame.key,handFrame.frame).setOrigin(body.originX,body.originY).setPosition(body.x,body.y)
    .setScale(body.scaleX,body.scaleY).setRotation(body.rotation).setVisible(true).setAlpha(body.alpha);
   if(body.isTinted)glove.setTint(body.tintTopLeft);else glove.clearTint();
   front.bringToTop(glove);
  }else this.hand?.setVisible(false);
 }
 destroy(){this.blade?.destroy();this.hand?.destroy();}
}
