import {EQUIPMENT_PREVIEW_NATIVE} from '../assets/equipmentPreviewArt.js';
import {CANNONEER_OUTFIT_KEY,CANNONEER_OUTFIT_SLOTS,cannoneerOutfitAPose} from './animations/cannoneerOutfitA.js';
import {CannoneerStarterWardrobe} from './CannoneerStarterWardrobe.js';
import {CANNONEER_GAIT_KEY,cannoneerGaitPace,advanceCannoneerGait,cannoneerGaitPose,cannoneerShotPose,cannoneerGaitWardrobePage} from './animations/cannoneerGait.js';
import {itemDefinition} from '../equipment/items.js';
import {CANNONEER_SKILL_KEY,cannoneerSkillPose} from './animations/cannoneerSkillPoses.js';
import {paintCannoneerSkill} from './animations/cannoneerSkillVfx.js';
import {MageStarterWardrobe} from './MageStarterWardrobe.js';
import {MAGE_SKILL_KEY,mageSkillPose} from './animations/mageSkillPoses.js';
import {paintMageSkill} from './animations/mageSkillVfx.js';
import {MAGE_COMBO_KEY,mageComboPose} from './animations/mageCombo.js';
import {MAGE_GAIT_KEY,mageGaitPace,advanceMageGait,mageGaitPose} from './animations/mageGait.js';
import {PaladinStarterWardrobe} from './PaladinStarterWardrobe.js';
import {PALADIN_GAIT_KEY,paladinGaitPace,advancePaladinGait,paladinGaitPose} from './animations/paladinGait.js';
import {paladinSkillPose} from './animations/paladinSkillPoses.js';
import {SWORDSMAN_GREATSWORD_TEXTURE,swordsmanGreatswordPose,usesGreatswordVisual} from './animations/swordsmanGreatsword.js';
import {SWORDSMAN_TIER_KEY,swordsmanTier} from './SwordsmanTierProfile.js';
import {SWORDSMAN_CLEAN_SCALE_X,SWORDSMAN_CLEAN_SCALE_Y,swordsmanTierBodyFrame,swordsmanTierSwordPose,SwordsmanTierSword} from './SwordsmanTierSword.js';
import {SWORDSMAN_TEXTURE,swordsmanPace,swordsmanPose,advanceSwordsman} from './animations/swordsmanGait.js';
import {SWORDSMAN_SKILL_TEXTURE,swordsmanSkillPose} from './animations/swordsmanSkillPoses.js';
import {ARCHER_REFRESH_KEY,archerRefreshPose,advanceArcherRefreshGait} from './animations/archerRefresh.js';
import {AssassinStarterWardrobe} from './AssassinStarterWardrobe.js';
import {ASSASSIN_ELF_COMBO_KEY,assassinComboPose} from './animations/assassinElfCombo.js';
import {ASSASSIN_ELF_GAIT_KEY,assassinGaitPace,advanceAssassinGait,assassinGaitPose} from './animations/assassinElfGait.js';
import {ArcherStarterWardrobe} from './ArcherStarterWardrobe.js';
import {ARCHER_SKILL_POSE_KEY,archerSkillPose} from './animations/archerSkillPoses.js';
import {ARCHER_COMBO_KEY,archerComboPose} from './animations/archerCombo.js';
import {archerGaitTexture,archerGaitPace,advanceArcherGait,archerGaitPose} from './animations/archerGaits.js';
import {APPROVED_ARCHER_RUN_KEY,approvedArcherDirection,advanceApprovedArcherRun,approvedArcherRunPose} from './animations/approvedArcherRun.js';
import {actorPose} from '../assets/actorArt.js';
import {CharacterEquipmentLayers} from './CharacterEquipmentLayers.js';
import {applyPaintedActorDetail} from './ActorDetailPipeline.js';
import {advanceArcherStride,archerStrideStep,ArcherStrideAtlas} from './animations/archerStride.js';
// Legacy actors retain four painted banks and transformed hurt/death. New
// species may provide actual hurt/death frames; neither path changes hero gear.
export class PaintedActor{
 constructor(scene,root,entry,hero=null){
  this.scene=scene;this.root=root;this.entry=entry;this.hero=hero;this.elapsed=0;this.deathTime=0;this.destroyed=false;
  this.lease=scene.actorTextures.acquire(entry);
  this.ready=this.lease.ready.then(loaded=>{
   if(!loaded||this.destroyed||!root.scene)return false;
   this.sprite=scene.add.image(0,0,entry.key,'idle/s').setOrigin(.5,(entry.footlines?.['idle/s']??entry.baselines?.idle??225)/(entry.frameHeight||256)).setScale(entry.scale);
   if(hero?.classId==='archer'&&entry.baseBody&&!entry.refreshArcher){
    this.stride=new ArcherStrideAtlas(scene.textures,scene.textures?.get?.(entry.key),entry.scale);this.stridePhase=0;this.approvedRunPhase=0;
    this.contactShadow=scene.add.graphics();root.add(this.contactShadow);
   }
   root.add(this.sprite);
   if(hero&&entry.baseBody)applyPaintedActorDetail(scene,this.sprite);
   if(this.stride||entry.refreshArcher)this.wardrobe=new ArcherStarterWardrobe(scene,root,this.sprite,hero);
   else if(entry.refreshCannoneer)this.wardrobe=new CannoneerStarterWardrobe(scene,root,this.sprite,hero);
   else if(entry.refreshMage)this.wardrobe=new MageStarterWardrobe(scene,root,this.sprite,hero);
   else if(entry.refreshPaladin)this.wardrobe=new PaladinStarterWardrobe(scene,root,this.sprite,hero);
   else if(entry.elfBody)this.wardrobe=new AssassinStarterWardrobe(scene,root,this.sprite,hero);
   if(entry.baseBody&&entry.equipment){this.layers=new CharacterEquipmentLayers(scene,hero,entry,{sprite:this.sprite,parent:root});this.gear=this.layers.root;}
   else this.gear=entry.equipment?scene.add.graphics():null;
   if(this.gear)root.add(this.gear);return true;
  });
 }
 update(state,angle,dt,pose={}){
  this.updatePose(state,angle,dt,pose);
  this.updateRefinementEffects();
 }
 updateRefinementEffects(elapsed=this.elapsed){if(this.sprite&&!this.destroyed)this.layers?.updateRefinementEffects?.(this,elapsed);}
 updatePose(state,angle,dt,pose={}){
  if(!this.sprite||this.destroyed)return;this.elapsed+=Math.max(0,dt);
  const p=actorPose(state,angle,this.elapsed,pose.progress||0);if(this.entry.refreshCannoneer){this.updateRefreshedCannoneer(p,state,angle,dt,pose);return;}if(this.entry.refreshMage){this.updateRefreshedMage(p,state,angle,dt,pose);return;}if(this.entry.refreshPaladin){this.updateRefreshedPaladin(p.direction,state,angle,dt,pose);return;}if(this.entry.refreshWarrior){this.updateRefreshedSwordsman(p,state,angle,dt,pose);return;}if(this.entry.refreshArcher&&this.scene.textures.exists(ARCHER_REFRESH_KEY)){this.updateRefreshedArcher(p.direction,state,angle,dt,pose);return;}if(['hurt','death'].includes(state)&&this.entry.poseBanks?.includes(state)){p.bank=state;p.frame=state+'/'+p.direction;}this.currentFrame=p.frame;this.poseBank=p.bank;this.directionAngle=angle;
  if(this.stride&&pose.travelDistance>0)this.stridePhase=advanceArcherStride(this.stridePhase,pose.travelDistance);
  const gaitPace=state==='run'&&this.stride?archerGaitPace(pose.joystickMagnitude??0):null;
  const gaitKey=gaitPace&&(this.scene.textures.exists(archerGaitTexture(p.direction,gaitPace))?archerGaitTexture(p.direction,gaitPace):archerGaitTexture(p.direction,'walk'));
  const gaitReady=gaitKey&&this.scene.textures.exists(gaitKey);
  let gait=null;
  if(gaitReady){
   // A tempo change keeps the same support-foot phase rather than jumping back to frame zero.
   if(this.gaitDirection!==p.direction)this.gaitPhase=0;
   this.gaitDirection=p.direction;
   this.gaitPhase=advanceArcherGait(this.gaitPhase,p.direction,gaitPace,pose.travelDistance||0,angle);
   gait=archerGaitPose(p.direction,gaitKey===archerGaitTexture(p.direction,gaitPace)?gaitPace:'walk',this.gaitPhase,this.entry.scale);
  }else this.gaitDirection=null;
  this.archerGaitPace=gait?gaitPace:null;
  const side=!gait&&state==='run'&&this.stride&&approvedArcherDirection(p.direction)&&this.scene.textures.exists(APPROVED_ARCHER_RUN_KEY);
  if(side){
   if(this.approvedRunDirection!==p.direction)this.approvedRunPhase=0;
   this.approvedRunDirection=p.direction;
   this.approvedRunPhase=advanceApprovedArcherRun(this.approvedRunPhase,pose.travelDistance||0,angle);
  }else this.approvedRunDirection=null;
  const approved=side?approvedArcherRunPose(p.direction,this.approvedRunPhase,this.entry.scale):null;
  const attackDrawn=state==='attack'&&this.stride&&pose.basic?.archerShot&&this.scene.textures.exists(ARCHER_COMBO_KEY)?archerComboPose(p.direction,pose.basic.archerShot):null;
  const elfAttack=state==='attack'&&this.entry.elfBody&&this.scene.textures.exists(ASSASSIN_ELF_COMBO_KEY)?assassinComboPose(p.direction,pose.basic):null;
  this.elfAttackPose=elfAttack;
  const skillDrawn=state==='special'&&this.stride&&pose.skillId&&this.scene.textures.exists(ARCHER_SKILL_POSE_KEY)?archerSkillPose(p.direction,pose.skillId,pose.progress):null;
  let elfGait=null;
  if(state==='run'&&this.entry.elfBody&&this.scene.textures.exists(ASSASSIN_ELF_GAIT_KEY)){
   const pace=assassinGaitPace(pose.joystickMagnitude??0);
   this.elfPhase=advanceAssassinGait(this.elfPhase??0,p.direction,pace,pose.travelDistance??0,angle);
   elfGait=assassinGaitPose(p.direction,pace,this.elfPhase);this.elfGaitPace=pace;
  }else this.elfGaitPace=null;
  const drawn=skillDrawn||attackDrawn||elfAttack||gait||elfGait||approved||(state==='run'&&this.stride?.frame(p.direction,archerStrideStep(this.stridePhase)));
  if(this.stride){
   const atlasPose=skillDrawn||attackDrawn||gait||approved;this.sprite.setFlipX(!!atlasPose?.flipX);this.sprite.x=atlasPose?.originX??0;
   this.approvedRunFrame=(gait||approved)?.frame??null;
  }
  if(drawn){
   if(this.sprite.texture.key!==drawn.key)this.sprite.setTexture(drawn.key,drawn.frame);
   else if(String(this.sprite.frame.name)!==String(drawn.frame))this.sprite.setFrame(drawn.frame);
   this.sprite.setOrigin(.5,drawn.baseline);this.currentFrame=drawn.frame;this.strideFrame=(skillDrawn||attackDrawn||elfAttack||gait||approved)?null:drawn.frame;
   p.bank=drawn.sourceBank;p.frame=p.bank+'/'+p.direction;this.poseBank=p.bank;
  }else{
   if(this.sprite.texture.key!==this.entry.key)this.sprite.setTexture(this.entry.key,p.frame);
   else if(this.sprite.frame.name!==p.frame)this.sprite.setFrame(p.frame);
   this.sprite.setOrigin(.5,(this.entry.footlines?.[p.frame]??this.entry.baselines?.[p.bank]??225)/(this.entry.frameHeight||256));
   this.strideFrame=null;
  }
  const breath=state==='idle'?Math.sin(this.elapsed*3)*.008:0,basic=state==='attack'?pose.basic:null;
  const scale=this.entry.scale*(drawn?.pixelScale||1);
  this.sprite.setScale(scale,scale*(1+breath));
  this.sprite.y=state==='run'&&!this.stride&&!this.entry.elfBody?-Math.abs(Math.sin(this.elapsed*9*Math.PI))*1.6:0;
  if(this.contactShadow){
   this.contactShadow.clear();
   for(const toe of drawn?.toes||[])if(toe.planted)this.contactShadow.fillStyle(0x152219,.21)
    .fillEllipse(toe.x*this.entry.scale,toe.y*this.entry.scale+1.5,10,3.8);
  }
  if(state==='death'){this.deathTime+=dt;this.sprite.rotation=this.entry.drawnDeath?0:Math.min(1,this.deathTime/.5)*1.2;this.sprite.alpha=1-Math.min(1,this.deathTime/.5)*.35;}
  else{this.deathTime=0;this.sprite.rotation=state==='hurt'?Math.sin(this.elapsed*55)*.07:elfAttack?0:basic?.lean||0;this.sprite.alpha=1;}
  if(state==='hurt')this.sprite.setTint(0xffb3a3);else if(state==='special'&&!skillDrawn)this.sprite.setTint(0xc9e8ff);else this.sprite.clearTint();
  const fittedSlots=this.wardrobe?.update(p.direction);
  const runAnchors=drawn?Object.fromEntries(Object.entries(drawn.anchors).map(([name,{x,y}])=>[name,{x:x*this.entry.scale,y:y*this.entry.scale}])):null;
  if(this.layers)this.layers.update(p.frame,p.direction,state,{...pose,fittedSlots,aimAngle:angle,archerGait:gait?{pace:gaitPace,phase:this.gaitPhase,originX:this.sprite.x}:null,skillGesture:skillDrawn?.gesture,runAnchors:attackDrawn||skillDrawn||elfAttack?null:runAnchors,attackAnchors:attackDrawn||skillDrawn||elfAttack?runAnchors:null,daggerAngles:elfAttack?.daggerAngles},{rotation:this.sprite.rotation,y:this.sprite.y,scaleY:1+breath});
  else if(this.gear)this.drawEquipment(p.direction,state);
 }
 // A one-frame anatomical stagger where a compatible authored gait pose
 // is already resident on the same atlas page. It uses the normal wardrobe
 // registration, then the death rig holds that pose. Never request art here.
 finishDeathBrace(angle){
  const sprite=this.sprite;if(!sprite||this.destroyed)return false;
  const {direction}=actorPose('idle',angle,0),entry=this.entry,scale=entry.scale;
  let slot,phase,art;
  const sample={joystickMagnitude:.42,travelDistance:0};
  if(entry.refreshArcher){
   slot='refreshPhase';phase=.22;art=archerRefreshPose(direction,'run',sample,phase);
  }else if(entry.elfBody){
   slot='elfPhase';phase=.69;art=assassinGaitPose(direction,'walk',phase);
  }else if(entry.refreshMage){
   slot='magePhase';phase=.16;art=mageGaitPose(direction,'walk',phase,scale);
  }else if(entry.refreshPaladin){
   slot='paladinPhase';phase=.23;art=paladinGaitPose(direction,'run',phase,'walk',sample,scale);
  }else if(entry.refreshWarrior){
   slot='swordsmanPhase';phase=.31;
   const sword=usesGreatswordVisual(this.hero)&&this.scene.textures.exists(SWORDSMAN_GREATSWORD_TEXTURE)?swordsmanGreatswordPose(direction,'run','walk',phase,sample,scale):null;
   art=sword||swordsmanPose(direction,'idle','walk',phase,scale);
   const tier=swordsmanTier(this.hero.equipment?.weapon,'weapon');
   if(tier&&sword&&this.scene.textures.exists(SWORDSMAN_TIER_KEY))art=swordsmanTierBodyFrame('clean',sword.frame)??art;
  }else if(entry.refreshCannoneer&&this.wardrobe?.gpuPipeline){
   // The CPU cannoneer fitter builds sheets. A lethal hit is never a reason
   // to bake another sheet on that path.
   slot='cannoneerPhase';phase=.63;const weapon=itemDefinition(this.hero?.equipment?.weapon);
   art=cannoneerGaitPose(direction,'walk',phase,scale,weapon?.slot==='weapon'&&weapon.kind==='cannon');
  }
  if(!art||sprite.texture.key!==art.key||!sprite.texture.has?.(art.frame)||sprite.texture.get(art.frame).source!==sprite.frame.source)return false;
  if(String(art.frame)===String(sprite.frame.name))return false;
  const prior=this[slot];this[slot]=phase;
  try{this.update('run',angle,0,sample);}finally{this[slot]=prior;}
  return true;
 }
 updateRefreshedCannoneer(p,state,angle,dt,pose){
  const direction=p.direction,sprite=this.sprite,gaitReady=this.scene.textures.exists(CANNONEER_GAIT_KEY);
  const pace=state==='run'&&gaitReady?cannoneerGaitPace(pose.joystickMagnitude??0):null;
  if(pace)this.cannoneerPhase=advanceCannoneerGait(this.cannoneerPhase??0,direction,pace,pose.travelDistance??0,angle);
  const weapon=itemDefinition(this.hero?.equipment?.weapon);
  const armed=gaitReady&&weapon?.slot==='weapon'&&weapon.kind==='cannon';
  const gait=cannoneerGaitPose(direction,pace,this.cannoneerPhase??0,this.entry.scale,armed);
  const attack=armed&&state==='attack'?cannoneerShotPose(direction,pose.basic?.progress??pose.progress,pose.basic?.impact??pose.impactAt,this.entry.scale):null;
  const ability=state==='special'&&pose.skillId&&this.scene.textures.exists(CANNONEER_SKILL_KEY)?cannoneerSkillPose(direction,pose.skillId,pose.progress,this.entry.scale):null;
  const drawn=(armed&&ability)||attack||gait;
  const fitting=armed&&this.scene.textures.exists(CANNONEER_OUTFIT_KEY)?cannoneerOutfitAPose(this.hero.equipment,direction,state,pose.basic?.progress??pose.progress,pose.basic?.impact??pose.impactAt):null;
  const preview=pose.previewNative&&state==='idle'&&direction==='s';
  const nativeBare=preview&&!armed&&this.scene.textures.get(this.entry.key).has('idle/s');
  const nativeArmed=preview&&armed&&this.scene.textures.exists(EQUIPMENT_PREVIEW_NATIVE.key);
  const visual=nativeArmed?{...drawn,key:EQUIPMENT_PREVIEW_NATIVE.key,frame:fitting?'cannonStarter':'cannonArmed',pixelScale:1}:fitting||drawn;
  const useGait=gaitReady&&!nativeBare;
  const key=useGait?visual.key:this.entry.key,frame=useGait?visual.frame:'idle/'+direction;
  if(sprite.texture.key!==key)sprite.setTexture(key,frame);else if(sprite.frame.name!==frame)sprite.setFrame(frame);
  sprite.setOrigin(.5,useGait?visual.baseline:gait.nativeBaseline);
  const scale=this.entry.scale*(useGait?visual.pixelScale??2:1);
  sprite.setScale(scale,this.entry.scale*(useGait?visual.pixelScaleY??visual.pixelScale??2:1));
  if(state==='death')this.deathTime+=Math.max(0,dt);else this.deathTime=0;
  const fall=Math.min(1,this.deathTime/.5);
  sprite.rotation=state==='death'?fall*1.2:state==='hurt'?Math.sin(this.elapsed*55)*.07:0;
  sprite.alpha=1-fall*.35;
  if(state==='hurt')sprite.setTint(0xffb3a3);else sprite.clearTint();
  this.currentFrame=frame;this.poseBank=drawn.bank;this.directionAngle=angle;this.cannoneerGaitPace=pace;
  this.cannoneerMuzzle=armed?(drawn.muzzle??drawn.anchors?.muzzle):null;
  this.cannoneerSkill=ability;
  const frames=!nativeBare&&!nativeArmed&&!this.wardrobe?.gpuPipeline&&gaitReady&&drawn.key===CANNONEER_GAIT_KEY?cannoneerGaitWardrobePage(drawn,pace,this.entry.scale,armed):null;
  const liveFit=this.wardrobe?.update(fitting?null:drawn.anchors,{direction,armed,frames});
  this.cannoneerPaintedOutfit=!!fitting;
  this.layers?.update(this.poseBank+'/'+direction,direction,state,{...pose,registeredAnchors:drawn.anchors,bakedCannoneer:armed,fittedSlots:fitting?CANNONEER_OUTFIT_SLOTS:liveFit,aimAngle:angle},{rotation:sprite.rotation,y:0,scaleY:1});
  if(ability){
   if(!this.cannoneerSkillEffects){this.cannoneerSkillEffects=this.scene.add.graphics();this.root.add(this.cannoneerSkillEffects);}
   this.cannoneerSkillEffects.clear().setVisible(true);
   paintCannoneerSkill(this.cannoneerSkillEffects,armed?ability:{...ability,muzzle:drawn.anchors.rightHand,anchors:drawn.anchors},angle);
  }else if(this.cannoneerSkillEffects?.visible)this.cannoneerSkillEffects.clear().setVisible(false);
 }
 updateRefreshedMage(p,state,angle,dt,pose){
  const direction=p.direction,sprite=this.sprite,gaitReady=this.scene.textures.exists(MAGE_GAIT_KEY);
  const pace=state==='run'&&gaitReady?mageGaitPace(pose.joystickMagnitude??0):null;
  if(pace)this.magePhase=advanceMageGait(this.magePhase??0,direction,pace,pose.travelDistance??0,angle);
  const a=mageGaitPose(direction,pace,this.magePhase??0,this.entry.scale);
  const combo=state==='attack'&&this.scene.textures.exists(MAGE_COMBO_KEY)?mageComboPose(direction,pose,this.entry.scale):null;
  const skill=state==='special'&&this.scene.textures.exists(MAGE_SKILL_KEY)?mageSkillPose(direction,pose.skillId,pose.progress,this.entry.scale):null;
  const drawn=skill||combo;this.mageCombo=combo;this.mageSkill=skill;
  // The eight idle gait frames are exact half-resolution copies of this
  // already-loaded baseline; keep their sockets but skip that resample.
  const nativeIdle=state==='idle'&&gaitReady&&this.scene.textures.get(this.entry.key).has('idle/'+direction);
  const key=drawn?.key??(gaitReady&&!nativeIdle?a.key:this.entry.key);
  const frame=drawn?.frame??(gaitReady&&!nativeIdle?a.frame:'idle/'+direction);
  if(sprite.texture.key!==key)sprite.setTexture(key,frame);else if(sprite.frame.name!==frame)sprite.setFrame(frame);
  sprite.setOrigin(.5,drawn?.baseline??(gaitReady&&!nativeIdle?a.baseline:a.nativeBaseline));
  const breath=state==='idle'?Math.sin(this.elapsed*3)*.008:0;
  const scale=this.entry.scale*(drawn?.pixelScale??(gaitReady&&!nativeIdle?2:1));
  sprite.setScale(scale,this.entry.scale*(drawn?.pixelScaleY??scale/this.entry.scale)*(1+breath));
  if(state==='death')this.deathTime+=Math.max(0,dt);else this.deathTime=0;
  const fall=Math.min(1,this.deathTime/.5);
  sprite.rotation=state==='death'?fall*1.2:state==='hurt'?Math.sin(this.elapsed*55)*.07:state==='attack'&&!combo?pose.basic?.lean||0:0;
  sprite.alpha=1-fall*.35;
  if(state==='hurt')sprite.setTint(0xffb3a3);else sprite.clearTint();
  this.currentFrame=frame;this.poseBank=drawn?.bank??a.bank;this.directionAngle=angle;this.mageGaitPace=pace;
  const registeredAnchors=drawn?.anchors??a.anchors;
  this.layers?.update(this.poseBank+'/'+direction,direction,state,{...pose,registeredAnchors,fittedSlots:this.wardrobe?.update(direction,registeredAnchors,nativeIdle?a:null),aimAngle:angle,mageStaffAngle:drawn?.staffAngle},{rotation:sprite.rotation,y:0,scaleY:1+breath});
  if(skill){
   if(!this.mageSkillEffects){this.mageSkillEffects=this.scene.add.graphics();this.root.add(this.mageSkillEffects);}
   this.mageSkillEffects.clear().setVisible(true);
   const muzzle=this.layers?.hasWeapon?this.layers.weaponMuzzleScreen():null;
   const tip=muzzle?this.root.getWorldTransformMatrix().applyInverse(muzzle.x,muzzle.y,{}):null;
   paintMageSkill(this.mageSkillEffects,skill,angle,tip);
  }else if(this.mageSkillEffects?.visible)this.mageSkillEffects.clear().setVisible(false);
 }
 updateRefreshedPaladin(direction,state,angle,dt,pose){
  const gaitReady=this.scene.textures.exists(PALADIN_GAIT_KEY);
  const pace=state==='run'&&gaitReady?paladinGaitPace(pose.joystickMagnitude??0):null;
  if(pace)this.paladinPhase=advancePaladinGait(this.paladinPhase??0,direction,pace,pose.travelDistance??0,angle);
  const skill=state==='special'&&pose.skillId?paladinSkillPose(direction,pose.skillId,pose.progress,this.entry.scale):null;
  const active=skill&&this.scene.textures.exists(skill.key)?skill:null;
  const a=active||paladinGaitPose(direction,gaitReady?state:'idle',this.paladinPhase??0,pace,pose,this.entry.scale);
  const sprite=this.sprite,nativeIdle=state==='idle'&&gaitReady&&this.scene.textures.get(this.entry.key).has('idle/'+direction);
  const painted=!!active||gaitReady&&!nativeIdle,key=painted?a.key:this.entry.key,frame=painted?a.frame:'idle/'+direction;
  if(sprite.texture.key!==key)sprite.setTexture(key,frame);else if(sprite.frame.name!==frame)sprite.setFrame(frame);
  sprite.setOrigin(.5,painted?a.baseline:a.nativeBaseline);
  const breath=state==='idle'?Math.sin(this.elapsed*3)*.008:0,s=this.entry.scale*(painted?2:1);
  sprite.setScale(s,s*(1+breath));
  if(state==='death')this.deathTime+=Math.max(0,dt);else this.deathTime=0;
  const fall=Math.min(1,this.deathTime/.5);
  sprite.rotation=state==='death'?fall*1.2:state==='hurt'?Math.sin(this.elapsed*55)*.055:0;
  sprite.alpha=1-fall*.35;
  if(state==='hurt')sprite.setTint(0xffb3a3);else if(state==='special'&&!active)sprite.setTint(0xffedb5);else sprite.clearTint();
  this.currentFrame=frame;this.poseBank=a.bank;this.directionAngle=angle;this.paladinGaitPace=pace;this.paladinSkillFrame=active?.frame??null;
  this.layers?.update(a.bank+'/'+direction,direction,state,{...pose,fittedSlots:this.wardrobe?.update(direction,a.anchors,nativeIdle?a:null),registeredAnchors:a.anchors,aimAngle:angle,paladinBladeAngle:a.bladeAngle,paladinShieldAngle:a.shieldAngle},{rotation:sprite.rotation,y:0,scaleY:1+breath});
 }
 updateRefreshedSwordsman(p,state,angle,dt,pose){
  const hasAtlas=this.scene.textures.exists(SWORDSMAN_TEXTURE);
  const pace=hasAtlas&&state==='run'?swordsmanPace(pose.joystickMagnitude??0):null;
  if(pace)this.swordsmanPhase=advanceSwordsman(this.swordsmanPhase??0,pace,pose.travelDistance??0);
  const skill=state==='special'&&this.scene.textures.exists(SWORDSMAN_SKILL_TEXTURE)?
   swordsmanSkillPose(p.direction,pose.skillId,pose.progress,this.entry.scale):null;
  const sword=usesGreatswordVisual(this.hero)&&this.scene.textures.exists(SWORDSMAN_GREATSWORD_TEXTURE)?
   swordsmanGreatswordPose(p.direction,state,pace,this.swordsmanPhase??0,pose,this.entry.scale):null;
  this.swordsmanGreatsword=sword;
  this.swordsmanRefinementGrip=sword&&this.hero.equipment?.weapon?.refinement?swordsmanTierSwordPose(sword.frame):null;
  const a=skill||sword||swordsmanPose(p.direction,hasAtlas?p.bank:state==='run'?'idle':p.bank,pace,this.swordsmanPhase??0,this.entry.scale);
  const painted=!!(skill||sword)||hasAtlas,direction=a.direction??p.direction;
  const tier=swordsmanTier(this.hero.equipment?.weapon,'weapon');
  const tierTexture=tier&&this.scene.textures.exists(SWORDSMAN_TIER_KEY);
  const clean=tierTexture&&sword?swordsmanTierBodyFrame('clean',sword.frame):null;
  const custom=!!(tierTexture&&(!sword||clean));
  const preview=pose.previewNative&&state==='idle'&&direction==='s';
  const nativeBare=preview&&!sword&&this.scene.textures.get(this.entry.key).has('idle/s');
  const nativeArmed=preview&&sword&&this.scene.textures.exists(EQUIPMENT_PREVIEW_NATIVE.key);
  const native=!!(nativeBare||nativeArmed);
  const sprite=this.sprite,key=nativeArmed?EQUIPMENT_PREVIEW_NATIVE.key:nativeBare?this.entry.key:clean?.key||(painted?a.key:this.entry.key),
   frame=nativeArmed?(custom?'swordClean':'swordArmed'):nativeBare?'idle/s':clean?.frame||(painted?a.frame:a.bank+'/'+direction);
  if(sprite.texture.key!==key)sprite.setTexture(key,frame);
  else if(sprite.frame.name!==frame)sprite.setFrame(frame);
  sprite.setOrigin(.5,painted&&!nativeBare?a.baseline:a.nativeBaseline);
  const breath=state==='idle'?Math.sin(this.elapsed*3)*.008:0,scale=this.entry.scale*(painted&&!native?2:1);
  sprite.setScale(scale*(clean&&!native?SWORDSMAN_CLEAN_SCALE_X:1),scale*(1+breath)*(clean&&!native?SWORDSMAN_CLEAN_SCALE_Y:1));
  if(state==='death')this.deathTime+=Math.max(0,dt);else this.deathTime=0;
  const fall=Math.min(1,this.deathTime/.5);
  sprite.rotation=state==='death'?fall*1.2:state==='hurt'?Math.sin(this.elapsed*55)*.07:state==='attack'&&!sword?pose.basic?.lean||0:0;
  sprite.alpha=1-fall*.35;
  if(state==='hurt')sprite.setTint(0xffb3a3);else if(state==='special'&&!skill)sprite.setTint(0xc9e8ff);else sprite.clearTint();
  this.currentFrame=frame;this.poseBank=a.bank;this.directionAngle=angle;this.swordsmanGaitPace=pace;
  this.layers?.update(a.bank+'/'+direction,direction,state,{...pose,warriorSockets:a.anchors,warriorGreatsword:!!sword||custom,warriorPainted:painted&&!sword&&!nativeBare?{key,frame,baseline:a.baseline,pixelScale:2}:null,aimAngle:skill?.bladeAngle??angle},{rotation:sprite.rotation,y:0,scaleY:1+breath});
  if(custom&&this.layers?.reference){
   const limb=this.tierSword??(this.tierSword=new SwordsmanTierSword(this.scene,this.layers.reference));
   const authored=this.swordsmanRefinementGrip||(sword?swordsmanTierSwordPose(sword.frame):null);
   const spriteScale=this.entry.scale*2;
   const grip=authored??{x:a.anchors.rightHand.x/spriteScale,y:a.anchors.rightHand.y/spriteScale,
    angle:skill?.bladeAngle??(direction==='e'||direction==='ne'||direction==='se'?-Math.PI*.78:-Math.PI*.23),near:1,far:1,depth:direction.startsWith('n')?1:0};
   limb.update({tier,pose:grip,scale:spriteScale,body:sprite,handFrame:nativeArmed?{key,frame:'swordHand'}:clean?swordsmanTierBodyFrame('hands',sword.frame):null});
   (this.layers.reference.tierWardrobe||this.layers.reference.tierArmor)?.bringBracersToTop();
  }else this.tierSword?.hide();
 }
 updateRefreshedArcher(direction,state,angle,dt,pose){
  const pace=state==='run'?archerGaitPace(pose.joystickMagnitude??0):null;
  if(pace)this.refreshPhase=advanceArcherRefreshGait(this.refreshPhase??0,direction,pace,pose.travelDistance??0,angle);
  const a=archerRefreshPose(direction,state,pose,this.refreshPhase??0),sprite=this.sprite;
  // Archer static() exported both exact 192×256 and downsampled 96×128
  // copies of these same poses. Keep the existing fitted/clothing sockets.
  const nativeFrame='idle/'+direction,nativeIdle=state==='idle'&&this.scene.textures.get(this.entry.key).has(nativeFrame);
  const key=nativeIdle?this.entry.key:a.key,frame=nativeIdle?nativeFrame:a.frame;
  if(sprite.texture.key!==key)sprite.setTexture(key,frame);
  else if(sprite.frame.name!==frame)sprite.setFrame(frame);
  sprite.setOrigin(.5,a.baseline);
  const breath=state==='idle'?Math.sin(this.elapsed*3)*.008:0,scale=this.entry.scale*(nativeIdle?1:a.pixelScale);
  sprite.setScale(scale,scale*(1+breath));
  if(state==='death')this.deathTime+=Math.max(0,dt);else this.deathTime=0;
  const fall=Math.min(1,this.deathTime/.5);
  sprite.rotation=state==='death'?fall*1.2:state==='hurt'?Math.sin(this.elapsed*55)*.07:0;
  sprite.alpha=1-fall*.35;
  if(state==='hurt')sprite.setTint(0xffb3a3);else sprite.clearTint();
  this.currentFrame=a.frame;this.poseBank=a.bank;this.directionAngle=angle;
  this.archerGaitPace=pace;this.approvedRunFrame=pace?a.frame:null;this.strideFrame=null;
  const fittedSlots=this.wardrobe.update(direction,state,a.anchors,nativeIdle?a:null);
  const registeredAnchors=Object.fromEntries(Object.entries(a.anchors).map(([k,q])=>[k,{x:q.x*this.entry.scale,y:q.y*this.entry.scale}]));
  this.layers?.update(a.bank+'/'+direction,direction,state,{...pose,registeredAnchors,fittedSlots,aimAngle:angle,
   archerGait:pace?{pace,phase:this.refreshPhase}:null,skillGesture:a.gesture},{rotation:sprite.rotation,y:0,scaleY:1+breath});
 }
 drawEquipment(direction,state){
  const g=this.gear,items=this.hero?.equipment||{},back=['nw','n','ne'].includes(direction),side=direction==='e'?1:direction==='w'?-1:direction.endsWith('e')?.7:direction.endsWith('w')?-.7:0;
  g.clear();g.alpha=state==='death'?.5:state==='hurt'?.65:1;g.rotation=this.sprite.rotation;const crouch=this.poseBank==='attack'?({paladin:.74,assassin:.77,archer:.85}[this.hero.classId]||1):1;g.setScale(this.entry.gearScale||1,(this.entry.gearScale||1)*(this.entry.equipmentScaleY||1)*crouch);g.y=this.sprite.y+(this.entry.gearOffsetY||0);
  const color=i=>({common:0xa7b5bd,uncommon:0x79aa7d,rare:0x729fd1,epic:0xb68bd4,legendary:0xe9c66b}[i?.rarity]||0xa7b5bd);
  const plate=(item,points)=>{if(!item)return;g.fillStyle(color(item),.9).lineStyle(1,0x35414b,1).beginPath().moveTo(...points[0]);for(const p of points.slice(1))g.lineTo(...p);g.closePath().fillPath().strokePath();};
  // Equipment follows the painted body's anatomical landmarks, in world pixels.
  const x=side*3;
  plate(items.pants,[[x-8,-29],[x+8,-29],[x+9,-18],[x+2,-16],[x,-24],[x-2,-16],[x-9,-18]]);
  for(const dx of [-6,6])plate(items.boots,[[x+dx-4,-11],[x+dx+4,-11],[x+dx+5,-2],[x+dx-5,-2]]);
  plate(items.chest,[[x-12,-56],[x-8,-61],[x+8,-61],[x+12,-56],[x+8,-34],[x-8,-34]]);
  for(const dx of [-14,14])plate(items.gloves,[[x+dx-3,-40],[x+dx+3,-40],[x+dx+4,-32],[x+dx-4,-32]]);
  if(!back){if(items.amulet)g.fillStyle(color(items.amulet)).fillCircle(x,-49,2.6);if(items.ring)g.lineStyle(1.6,color(items.ring)).strokeCircle(x-14,-32,2);}
  plate(items.shield,[[x-17,-48],[x-8,-43],[x-10,-28],[x-17,-22],[x-24,-28],[x-26,-43]]);
  // Legacy dressed appearances keep their previous accent renderer. Neutral
  // base bodies always use CharacterEquipmentLayers and contain no baked blade.
  if(items.weapon){g.lineStyle(2,color(items.weapon),.95);const sign=side<0?-1:1,c=this.entry.weaponType||({archer:'bow',mage:'staff',cannoneer:'cannon',assassin:'dagger'}[this.hero.classId]||'sword');
   if(c==='bow'){g.beginPath().arc(x+sign*15,-39,15,-Math.PI/2,Math.PI/2,sign<0).strokePath();}
   else if(c==='staff'){g.fillStyle(color(items.weapon),.8).fillCircle(x+sign*17,-75,3.5);}
   else if(c==='cannon'){g.lineStyle(3,color(items.weapon)).strokeRect(x+sign*12-5,-38,15,9);}
   else{g.beginPath().moveTo(x+sign*16,-31).lineTo(x+sign*29,-18).strokePath();if(c==='dagger')g.beginPath().moveTo(x-sign*14,-31).lineTo(x-sign*23,-20).strokePath();}
   g.fillStyle(color(items.weapon)).fillCircle(x+sign*15,-32,2.5);
  }
 }
 get equipmentCommandCount(){return this.layers?this.layers.commandCount:this.gear?.commandBuffer?.length||0;}
 weaponMuzzleScreen(){
  if(this.cannoneerMuzzle){
   const {x,y}=this.cannoneerMuzzle,c=Math.cos(this.sprite.rotation),s=Math.sin(this.sprite.rotation);
   return this.root.getWorldTransformMatrix().transformPoint(c*x-s*y,s*x+c*y,{});
  }
  const combo=this.mageCombo;
  if(combo&&(combo.freeHand||!this.layers?.hasWeapon)){
   const hand=combo.anchors[combo.freeHand?'leftHand':'rightHand'];
   return this.root.getWorldTransformMatrix().transformPoint(hand.x,hand.y,{});
  }
  if(this.layers)return this.layers.weaponMuzzleScreen();const m=this.sprite?.getWorldTransformMatrix?.(),angle=this.directionAngle||0,socket=this.entry.weaponSocket||{reach:85,height:130};return m?.transformPoint?.(Math.cos(angle)*socket.reach,-socket.height+Math.sin(angle)*45,{});}
 destroy(){if(this.destroyed)return;this.destroyed=true;this.wardrobe?.destroy();this.tierSword?.destroy();this.mageSkillEffects?.destroy();this.cannoneerSkillEffects?.destroy();this.sprite?.destroy();this.contactShadow?.destroy();this.stride?.destroy();if(this.layers)this.layers.destroy();else this.gear?.destroy();this.lease.release();}
}
