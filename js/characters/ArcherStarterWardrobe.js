import {archerWardrobePipeline,archerWardrobeMaterial} from './ArcherWardrobePipeline.js';
import {ARCHER_TIER_KEY,ArcherTierFit,archerTier} from './ArcherTierEquipment.js';
import {ARCHER_REFRESH_KEY} from './animations/archerRefresh.js';
import {ARCHER_COMBO_KEY} from './animations/archerCombo.js';
import {ARCHER_SKILL_POSE_KEY} from './animations/archerSkillPoses.js';
import {ARCHER_SIDE_GAIT,ARCHER_SIDE_RUN,ARCHER_VERTICAL_GAIT,ARCHER_DIAGONAL_GAIT} from './animations/archerGaits.js';

export const ARCHER_WARDROBE_KEY='archer-starter-wardrobe';
export const ARCHER_WARDROBE_DIR='assets/actors/heroes/base/archer-wardrobe/';
const PIECES=Object.freeze({
 chest:['chest_0','leatherVest'],pants:['pants_0','leatherPants'],
 boots:['boots_0','leatherBoots'],gloves:['gloves_0','leatherGloves'],
});
const SHEETS={
 'actor-archer-base':['base',2],
 [ARCHER_SIDE_GAIT]:['side-walk',2],[ARCHER_SIDE_RUN]:['side-run',2],
 [ARCHER_VERTICAL_GAIT]:['vertical',2],[ARCHER_DIAGONAL_GAIT]:['diagonal',2],
 [ARCHER_COMBO_KEY]:['combo',1],[ARCHER_SKILL_POSE_KEY]:['skill',1],
};

// Layers get their exact frame and transform from the already selected body.
// They don't run on a second clock and don't change weapon anchors or timing.
export class ArcherStarterWardrobe{
 constructor(scene,parent,body,hero){
  this.scene=scene;this.parent=parent;this.body=body;this.hero=hero;
  this.views={};this.drawn=new Set();this.tierFit=new ArcherTierFit(scene);
 }
 update(direction,_state,anchors,nativeIdle=null){
  this.drawn.clear();
  const body=this.body;
  const registered=!!nativeIdle||body.texture.key===ARCHER_REFRESH_KEY;
  const key=registered?ARCHER_REFRESH_KEY:ARCHER_WARDROBE_KEY;
  const source=registered?['',nativeIdle?.pixelScale??1]:SHEETS[body.texture.key];
  const bodyScaleX=body.scaleX*(source?.[1]??1),bodyScaleY=body.scaleY*(source?.[1]??1);
  const poseFrame=nativeIdle?.frame??body.frame.name;
  const atlas=source&&this.scene.textures.exists(key)?this.scene.textures.get(key):null;
  for(const [slot,ids] of Object.entries(PIECES)){
   let layer=this.views[slot];
   const item=this.hero.equipment?.[slot];
   const tier=registered?archerTier(item,slot):0;
   if(!tier)this.tierFit.releaseSlot(slot);
   const name=atlas&&(tier||ids.includes(item?.id))?slot+'/'+(registered?'':source[0]+'/')+poseFrame:null;
   if(!name||!atlas.has(name)){layer?.setVisible(false);continue;}
   const pipeline=tier&&this.scene.textures.exists(ARCHER_TIER_KEY)?(this.pipeline??=archerWardrobePipeline(this.scene)):null;
   const projected=tier&&!pipeline?this.tierFit.silhouette(slot,tier,atlas.get(name),direction):null;
   if(tier&&!pipeline&&!projected){layer?.setVisible(false);continue;}
   const layerKey=projected?.key||key, layerFrame=projected?.frame||name;
   if(!layer){
    layer=this.views[slot]=this.scene.add.image(0,0,layerKey,layerFrame);
    // Append after the previously inserted wardrobe pieces, but below existing equipment/foreground bow.
    const order=Object.keys(PIECES);
    const before=order.slice(0,order.indexOf(slot)).filter(piece=>this.views[piece]).length;
    this.parent.addAt(layer,this.parent.getIndex(body)+1+before);
   }else if(layer.texture.key!==layerKey)layer.setTexture(layerKey,layerFrame);
   else if(layer.frame.name!==layerFrame)layer.setFrame(layerFrame);
   if(pipeline){
    if(layer.pipeline?.name!==pipeline)layer.setPipeline(pipeline);
    const previous=layer.pipelineData.archerWardrobe;
    if(previous?.tier!==tier||previous?.direction!==direction)
     layer.pipelineData.archerWardrobe={...archerWardrobeMaterial(slot,tier,direction),direction};
   }else if(layer.pipelineData?.archerWardrobe){
    delete layer.pipelineData.archerWardrobe;
    layer.resetPipeline();
   }
   layer.setPosition(body.x,body.y).setOrigin(body.originX,body.originY)
    .setScale(bodyScaleX,bodyScaleY)
    .setRotation(body.rotation).setFlipX(body.flipX).setAlpha(body.alpha).setVisible(true);
   if(registered&&slot==='chest'&&anchors){
    // Fit around the real collar, not the sprite center (the latter drifts
    // between attack poses). Raise the shoulder line and end at the waist.
    const {neck,hips}=anchors,side=direction==='e'||direction==='w';
    const sx=side?1.035:1.075,sy=1.035;
    const px=neck.x*.5,py=neck.y*.5,
     lift=Math.min(2.1,Math.max(1.35,Math.hypot(hips.x-neck.x,hips.y-neck.y)*.032));
    const dx=px*bodyScaleX*(1-sx),dy=(py*(1-sy)-lift)*bodyScaleY;
    const c=Math.cos(body.rotation),s=Math.sin(body.rotation);
    layer.setScale(bodyScaleX*sx,bodyScaleY*sy)
     .setPosition(body.x+dx*c-dy*s,body.y+dx*s+dy*c);
   }
   if(body.isTinted)layer.setTint(body.tintTopLeft);else layer.clearTint();
   this.drawn.add(slot);
  }
  return this.drawn;
 }
 destroy(){for(const layer of Object.values(this.views))layer.destroy();this.tierFit.destroy();}
}
