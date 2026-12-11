import {advanceCombatStride,combatStrideCropY,combatStrideSeam} from './combatStride.js';
import {PaintedActor} from './PaintedActor.js';
import {actorPose} from '../assets/actorArt.js';
import {swordsmanTierSwordPose} from './SwordsmanTierSword.js';

const PHASE={archer:'refreshPhase',assassin:'elfPhase',warrior:'swordsmanPhase',paladin:'paladinPhase',mage:'magePhase',cannoneer:'cannoneerPhase'};
const WARRIOR_LEG=/^(?:thigh-|shin-|calf-|boot-)/;
const visible=(nodes,fn)=>{for(const n of nodes||[])if(n)fn(n);};
const lowGear=keys=>Object.entries(keys||{}).filter(([key])=>WARRIOR_LEG.test(key)).map(([,node])=>node);

// Present two authored poses without making a new sprite texture. The top
// pose retains its combat attachments. The lower pose uses the existing
// stride art, including real trousers/boots/robe panels at their gait sockets.
export class CombatStrideOverlay{
 constructor(scene,rig){
  this.scene=scene;this.rig=rig;this.upper=rig.painted;
  this.phaseKey=PHASE[rig.classId];this.upperCut=new Set();this.upperHidden=new Set();this.lowerHidden=new Set();
 }
 init(){
  const scene=this.scene;
  // A display-list root is required for Phaser's geometry stencil.
  this.root=scene.add.container(0,0).setVisible(false);
  this.stencil=scene.make.graphics({add:false});this.mask=this.stencil.createGeometryMask();
  this.root.setMask(this.mask);
  this.hero={...this.rig.hero,equipment:{}};
  this.lower=new PaintedActor(scene,this.root,this.upper.entry,this.hero);
 }
 restoreUpper(){
  for(const n of this.upperCut)if(n.scene)n.setCrop();
  for(const n of this.upperHidden)if(n.scene)n.setVisible(true);
  this.upperCut.clear();this.upperHidden.clear();
 }
 showOriginal(){
  this.restoreUpper();
  this.root?.setVisible(false);
 }
 beforePose(state){
  if(this.stride&&state==='run')this.upper[this.phaseKey]=this.stride.phase;
  if(state!=='attack'&&state!=='special')this.stride=null;
  this.showOriginal();
 }
 lowerNodes(actor){
  const w=actor.wardrobe,r=actor.layers?.reference,layer=actor.layers?.slots;
  return new Set([actor.sprite,w?.views?.pants,w?.views?.boots,w?.views?.chest,w?.gpuLayer,
   ...(w?.hems||[]),...(w?.plates||[]),r?.linen?.gait?.pants,r?.linen?.gait?.boots,
   ...lowGear(r?.tierArmor?.nodes),...lowGear(r?.parts),layer?.pants,layer?.boots].filter(n=>n?.visible));
 }
 cropUpper(seam){
  const a=this.upper,w=a.wardrobe,r=a.layers?.reference;
  const crop=node=>{
   if(!node.visible||!node.setCrop)return;
   const y=combatStrideCropY(node,seam);
   if(y!==null&&y<node.frame.realHeight){node.setCrop(0,0,node.frame.realWidth,Math.max(1,y));this.upperCut.add(node);}
  };
  const hide=node=>{if(node.visible){node.setVisible(false);this.upperHidden.add(node);}};
  visible([a.sprite,w?.gpuLayer,w?.layer,w?.views?.chest,w?.views?.pants,w?.views?.boots,r?.linen?.sprite],crop);
  visible([...(w?.hems||[]),...(w?.plates||[]),r?.linen?.gait?.pants,r?.linen?.gait?.boots,
   ...lowGear(r?.tierArmor?.nodes),...lowGear(r?.parts),a.layers?.slots?.pants,a.layers?.slots?.boots],hide);
 }
 hideExcept(container,keep){
  let exists=false;
  for(const node of container.list){
   const included=node.list?this.hideExcept(node,keep):keep.has(node);
   if(!included&&node.visible){node.setVisible(false);this.lowerHidden.add(node);}
   exists||=included;
  }
  return exists;
 }
 afterPose(state,angle,pose){
  if(!this.phaseKey||!this.scene.game?.renderer?.gl||!['attack','special'].includes(state)||!(pose.travelDistance>.001))return;
  const upper=this.upper,upperAnchors=upper.layers?.anchors;
  if(!upperAnchors?.hips)return;
  // Keep the entire arm and prop before the split. Very low full-body
  // gestures stay intact rather than drawing a severed hand.
  const {direction}=actorPose(state,angle,0);
  let splitAnchors=upperAnchors;
  // The starter sword is painted into its basic pose. Keep its silhouette
  // intact on low sweeps; other weapon rendering is already a separate node.
  if(upper.swordsmanGreatsword&&!upper.tierSword?.blade?.visible){
   const grip=swordsmanTierSwordPose(upper.swordsmanGreatsword.frame);
   if(grip){
    const tip=grip.y+Math.max(0,Math.sin(grip.angle)*(9+61.5*(grip.near+grip.far))/2);
    splitAnchors={...upperAnchors,protectedBottom:(tip+3)*upper.sprite.scaleY};
   }
  }
  if(upper.cannoneerMuzzle){
   splitAnchors={...splitAnchors,protectedBottom:Math.max(splitAnchors.protectedBottom??-Infinity,upper.cannoneerMuzzle.y+3)};
  }
  const seam=combatStrideSeam(this.rig.classId,splitAnchors,direction);
  if(seam===null)return;
  this.stride=advanceCombatStride(this.stride??{phase:upper[this.phaseKey]},{
   classId:this.rig.classId,distance:pose.travelDistance,travelAngle:pose.travelAngle,aimAngle:angle,joystickMagnitude:pose.joystickMagnitude
  });
  if(!this.lower)this.init();
  if(!this.lower.sprite)return;
  if(this.rig.classId==='cannoneer'&&this.lower.wardrobe)this.lower.wardrobe.strideFit=true;
  for(const n of this.lowerHidden)if(n.scene)n.setVisible(true);
  this.lowerHidden.clear();
  const {equipment={}}=this.rig.hero;
  this.hero.equipment={pants:equipment.pants,boots:equipment.boots};
  if(this.rig.classId==='mage'||this.rig.classId==='paladin')this.hero.equipment.chest=equipment.chest;
  if(this.rig.classId==='warrior'||this.rig.classId==='cannoneer')this.hero.equipment.weapon=equipment.weapon;
  this.lower[this.phaseKey]=this.stride.phase;
  this.lower.updatePose('run',this.stride.angle,0,{travelDistance:0,joystickMagnitude:pose.joystickMagnitude});
  const legs=this.lowerNodes(this.lower),lowerAnchors=this.lower.layers?.anchors;
  if(!legs.has(this.lower.sprite)||!lowerAnchors?.hips)return;
  // Use only small lateral registration corrections. Never rescale a limb,
  // lift its floor contact, or change the trajectory/hit of the attack.
  const correction=Math.max(-4,Math.min(4,upperAnchors.hips.x-lowerAnchors.hips.x));
  const body=this.rig.root;
  this.root.setPosition(body.x+correction,body.y).setDepth(body.depth-.05);
  this.stencil.clear().fillStyle(0xffffff).fillRect(body.x-180,body.y+seam-1.6,360,180);
  this.hideExcept(this.root,legs);
  this.cropUpper(seam);
  this.root.setVisible(true);
 }
 destroy(){
  this.showOriginal();
  this.lower?.destroy();this.root?.clearMask();this.root?.destroy();this.mask?.destroy();this.stencil?.destroy();
 }
}
