import {clothMaterial,fittedClothPipeline} from './FittedClothPipeline.js';
import {ASSASSIN_TIER_CELL,ASSASSIN_TIER_COLUMNS,ASSASSIN_TIER_KEY,ASSASSIN_TIER_TONES,assassinTier} from './AssassinTierProfile.js';
import {ASSASSIN_ELF_COMBO_KEY} from './animations/assassinElfCombo.js';
import {ASSASSIN_ELF_GAIT_KEY} from './animations/assassinElfGait.js';

export const ASSASSIN_WARDROBE_KEY='assassin-starter-wardrobe-a';
export const ASSASSIN_WARDROBE_DIR='assets/actors/heroes/base/assassin-wardrobe/';
export const ASSASSIN_A_DAGGERS='weapon_assassin_0';
export const ASSASSIN_A_PIECES=Object.freeze({
 pants:['pants_0','leatherPants'],boots:['boots_0','leatherBoots'],
 chest:['chest_0','leatherVest'],gloves:['gloves_0','leatherGloves'],
});
const SHEETS=Object.freeze({
 'actor-assassin-base':['base',2],
 [ASSASSIN_ELF_GAIT_KEY]:['gait',1],
 [ASSASSIN_ELF_COMBO_KEY]:['combo',1],
});
const tierPipeline={
 pipelineName:'AuralisAssassinWardrobe',textureKey:ASSASSIN_TIER_KEY,dataKey:'assassinWardrobe',
 cell:{width:ASSASSIN_TIER_CELL,height:ASSASSIN_TIER_CELL},columns:ASSASSIN_TIER_COLUMNS,
 padding:slot=>slot==='chest'?[25,13,22,10]:slot==='pants'?[26,10]:[20,13],
};
// Native, fitted garment frames reuse the already selected body pose.
// Clothing never drives a combat clock, hitbox, grip or movement.
export class AssassinStarterWardrobe{
 constructor(scene,parent,body,hero){
  Object.assign(this,{scene,parent,body,hero,views:{},drawn:new Set()});
 }
 update(direction='s'){
  this.drawn.clear();
  const b=this.body,source=SHEETS[b.texture.key];
  const atlas=source&&this.scene.textures.exists(ASSASSIN_WARDROBE_KEY)?this.scene.textures.get(ASSASSIN_WARDROBE_KEY):null;
  const order=Object.keys(ASSASSIN_A_PIECES),ready=this.scene.textures.exists(ASSASSIN_TIER_KEY);
  for(const [i,slot] of order.entries()){
   let layer=this.views[slot];
   const item=this.hero.equipment?.[slot];
   const tier=ready?assassinTier(item,slot):0;
   const frame=atlas&&(tier||ASSASSIN_A_PIECES[slot].includes(item?.id))?slot+'/'+source[0]+'/'+b.frame.name:null;
   if(!frame||!atlas.has(frame)){layer?.setVisible(false);continue;}
   if(!layer){
    layer=this.views[slot]=this.scene.add.image(0,0,ASSASSIN_WARDROBE_KEY,frame);
    const earlier=order.slice(0,i).filter(piece=>this.views[piece]).length;
    this.parent.addAt(layer,this.parent.getIndex(b)+1+earlier);
   }else if(layer.frame.name!==frame)layer.setFrame(frame);
   if(tier){
    this.tierPipe??=fittedClothPipeline(this.scene,tierPipeline);
    if(this.tierPipe){
     if(layer.pipeline?.name!==this.tierPipe)layer.setPipeline(this.tierPipe);
     const fit=layer.pipelineData.assassinWardrobe;
     if(fit?.tier!==tier||fit.direction!==direction)layer.pipelineData.assassinWardrobe={...clothMaterial(slot,tier,direction),direction};
    }
   }else if(layer.pipelineData?.assassinWardrobe){
    delete layer.pipelineData.assassinWardrobe;
    layer.resetPipeline();
   }
   layer.setPosition(b.x,b.y).setOrigin(b.originX,b.originY).setScale(b.scaleX*source[1],b.scaleY*source[1])
    .setRotation(b.rotation).setFlipX(b.flipX).setAlpha(b.alpha).setVisible(true);
   if(b.isTinted)layer.setTint(b.tintTopLeft);
   else if(tier&&!this.tierPipe)layer.setTint(ASSASSIN_TIER_TONES[tier-1]);
   else layer.clearTint();
   this.drawn.add(slot);
  }
  return this.drawn;
 }
 destroy(){for(const layer of Object.values(this.views))layer.destroy();}
}
