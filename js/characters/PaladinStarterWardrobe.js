import {clothMaterial,fittedClothPipeline} from './FittedClothPipeline.js';
import {PALADIN_TIER_KEY,PALADIN_TIER_CELL,PALADIN_TIER_COLUMNS,PALADIN_TIER_TONES,PALADIN_PLATE_LENGTH,paladinPlateFrame,paladinTier,registerPaladinPlates} from './PaladinTierProfile.js';
import {PALADIN_GAIT_KEY} from './animations/paladinGait.js';

export const PALADIN_LINEN_KEY='paladin-starter-linen-a';
export const PALADIN_LINEN_DIR='assets/actors/heroes/base/paladin-linen/';
export const PALADIN_STARTER_SWORD='weapon_paladin_0';
export const PALADIN_STARTER_SHIELD='paladinStarterShield';
export const PALADIN_WEAPON_ART=Object.freeze({
 sword:{key:'paladin-starter-sword-a',url:'assets/equipment/paladin-starter/sword-a.svg'},
 shield:{key:'paladin-starter-shield-b',url:'assets/equipment/paladin-starter/shield-b.svg'},
});
export const PALADIN_LINEN_PIECES=Object.freeze({
 pants:['pants_0','leatherPants'],boots:['boots_0','leatherBoots'],
 chest:['chest_0','leatherVest'],gloves:['gloves_0','leatherGloves'],
});
export function queuePaladinLinen(scene){
 if(!scene.textures.exists(PALADIN_LINEN_KEY)){
  const remote=document.querySelector('meta[name=paladin-wardrobe-asset-base]')?.content;
  // Ordinary checkouts stay self-contained; the test site's size-limited
  // distribution may supply the same immutable Git object files via CDN.
  const path=(remote?new URL(PALADIN_LINEN_DIR,remote).href:PALADIN_LINEN_DIR);
  scene.load.multiatlas(PALADIN_LINEN_KEY,path+'atlas.json',remote?'':path,remote?path:undefined);
 }
 for(const art of Object.values(PALADIN_WEAPON_ART))if(!scene.textures.exists(art.key))scene.load.svg(art.key,art.url);
}
export function paladinLinenFrame(key,frame){
 const n=Number(frame);
 if(!Number.isInteger(n)||n<0)return null;
 if(key===PALADIN_GAIT_KEY)return n<936?'g/'+n:null;
 if(!/^actor-paladin-skill-[0-4]$/.test(key)||n>=1200)return null;
 const cycle=n%10,dir=(n/10|0)%8;
 if(cycle===0||cycle===9)return 'g/'+dir;
 return Math.floor(n/240)+'/'+n;
}
const tierPipeline={
 pipelineName:'AuralisPaladinWardrobe',textureKey:PALADIN_TIER_KEY,dataKey:'paladinWardrobe',
 cell:{width:PALADIN_TIER_CELL,height:PALADIN_TIER_CELL},columns:PALADIN_TIER_COLUMNS,
 padding:slot=>slot==='chest'?[25,13,24,41]:slot==='pants'?[26,10]:[20,13],
};
export class PaladinStarterWardrobe{
 constructor(scene,parent,body,hero){
  Object.assign(this,{scene,parent,body,hero,views:{},drawn:new Set()});
 }
 updatePlates(tier,direction,anchors){
  this.plates?.forEach(layer=>layer.setVisible(false));
  if(tier<3||!anchors?.leftHip||!anchors?.rightHip||!this.tierPipe||!this.drawn.has('chest'))return;
  const b=this.body,rear=direction.startsWith('n'),side=direction==='e'||direction==='w';
  const legs=[['left',anchors.leftHip],['right',anchors.rightHip]].sort((a,b)=>a[1].x-b[1].x);
  registerPaladinPlates(this.scene.textures.get(PALADIN_TIER_KEY));
  this.plates??=[];
  for(const [i,[name,hip]]of legs.entries()){
   const knee=anchors[name+'Knee'];
   if(!knee)continue;
   const f=paladinPlateFrame(tier,rear?1-i:i);
   const layer=this.plates[i]??(this.plates[i]=this.scene.add.image(0,0,PALADIN_TIER_KEY,f).setOrigin(.5,.08));
   if(layer.parentContainer!==this.parent)this.parent.addAt(layer,this.parent.getIndex(this.views.chest));
   if(layer.frame.name!==f)layer.setFrame(f);
   const dx=hip.x+(i===0?-2.8:2.8),dy=hip.y-.6,c=Math.cos(b.rotation),s=Math.sin(b.rotation);
   layer.setPosition(b.x+dx*c-dy*s,b.y+dx*s+dy*c)
    .setDisplaySize(side?7.2:9.1,PALADIN_PLATE_LENGTH[tier-1]*(side?.88:1))
    .setRotation(b.rotation+Math.max(-.36,Math.min(.36,-(knee.x-hip.x)*.032)))
    .setAlpha(b.alpha).setVisible(true);
   if(b.isTinted)layer.setTint(b.tintTopLeft);else if(rear)layer.setTint(0xd0c8bf);else layer.clearTint();
  }
 }
 update(direction='s',anchors,nativeIdle=null){
  this.drawn.clear();
  const b=this.body,pose=nativeIdle?paladinLinenFrame(nativeIdle.key,nativeIdle.frame):paladinLinenFrame(b.texture.key,b.frame.name);
  const atlas=pose&&this.scene.textures.exists(PALADIN_LINEN_KEY)?this.scene.textures.get(PALADIN_LINEN_KEY):null;
  const order=Object.keys(PALADIN_LINEN_PIECES);
  const ready=this.scene.textures.exists(PALADIN_TIER_KEY);let chestTier=0;
  for(const [i,slot] of order.entries()){
   let layer=this.views[slot];
   const item=this.hero.equipment?.[slot];
   const tier=ready?paladinTier(item,slot):0;
   const frame=atlas&&(tier||PALADIN_LINEN_PIECES[slot].includes(item?.id))?slot+'/'+pose:null;
   if(!frame||!atlas.has(frame)){layer?.setVisible(false);continue;}
   if(!layer){
    layer=this.views[slot]=this.scene.add.image(0,0,PALADIN_LINEN_KEY,frame);
    const earlier=order.slice(0,i).filter(piece=>this.views[piece]).length;
    this.parent.addAt(layer,this.parent.getIndex(b)+1+earlier);
   }else if(layer.frame.name!==frame)layer.setFrame(frame);
   if(tier){
    this.tierPipe??=fittedClothPipeline(this.scene,tierPipeline);
    if(this.tierPipe){
     if(layer.pipeline?.name!==this.tierPipe)layer.setPipeline(this.tierPipe);
     const fit=layer.pipelineData.paladinWardrobe;
     if(fit?.tier!==tier||fit.direction!==direction)layer.pipelineData.paladinWardrobe={...clothMaterial(slot,tier,direction),direction};
    }
   }else if(layer.pipelineData?.paladinWardrobe){
    delete layer.pipelineData.paladinWardrobe;
    layer.resetPipeline();
   }
   // Native idle is twice the production mask density. Keep that mask on
   // the exact gait registration while retaining the original face pixels.
   const ratio=nativeIdle?2:1;
   layer.setPosition(b.x,b.y).setOrigin(b.originX,nativeIdle?.baseline??b.originY).setScale(b.scaleX*ratio,b.scaleY*ratio)
    .setRotation(b.rotation).setFlipX(b.flipX).setAlpha(b.alpha).setVisible(true);
   if(b.isTinted)layer.setTint(b.tintTopLeft);
   else if(tier&&!this.tierPipe)layer.setTint(PALADIN_TIER_TONES[tier-1]);
   else layer.clearTint();
   this.drawn.add(slot);if(slot==='chest')chestTier=tier;
  }
  this.updatePlates(chestTier,direction,anchors);
  return this.drawn;
 }
 destroy(){for(const layer of [...Object.values(this.views),...this.plates||[]])layer.destroy();}
}
