import {shieldRefinementProfile} from './ShieldRefinementArt.js';
import {ASSASSIN_TIER_KEY,assassinTier,assassinDaggerPose,registerAssassinDaggers} from './AssassinTierProfile.js';
import {PALADIN_TIER_KEY,paladinTier,paladinWeaponPose} from './PaladinTierProfile.js';
import {MAGE_TIER_KEY,mageTier,mageTierStaffPose} from './MageTierProfile.js';
import {ARCHER_TIER_KEY,ArcherTierFit,archerTier} from './ArcherTierEquipment.js';
import {PALADIN_STARTER_SWORD,PALADIN_STARTER_SHIELD,PALADIN_WEAPON_ART} from './PaladinStarterWardrobe.js';
import {ASSASSIN_A_DAGGERS} from './AssassinStarterWardrobe.js';
import {drawAssassinDaggerA,drawAssassinDaggerHilt,restingAssassinDaggers} from './animations/assassinStarterDaggers.js';
import {ARCHER_BOW_LIMB_LENGTH,STARTER_BOW_ID,STARTER_BOW_KEY,starterBowPose} from './animations/archerStarterBow.js';
import {MAGE_STARTER_STAFF_ID,MAGE_STARTER_STAFF_KEY,mageStarterStaffPose} from './animations/mageStarterStaff.js';
import {WarriorReferenceLayers} from './WarriorReferenceLayers.js';
import {refinementVisual} from '../equipment/refinementVisuals.js';
import {RefinementEffects,placeLocal} from './RefinementEffects.js';
import {itemDefinition} from '../equipment/items.js';
import {EQUIPMENT_SLOTS} from '../equipment/armor.js';
import {bodyAttachments} from './bodyAttachments.js';
import {equipmentHandIsRear} from './neutralHandSockets.js';
const COLORS={common:0x95a2ac,uncommon:0x78a87c,rare:0x719fce,epic:0xad81cb,legendary:0xe2bf62};
const EDGE=0x303945;
const polygon=(g,color,points)=>{
 g.fillStyle(color,1).lineStyle(1,EDGE,1).beginPath().moveTo(...points[0]);
 for(const point of points.slice(1))g.lineTo(...point);
 g.closePath().fillPath().strokePath();
};
const plate=(g,color,x,y,w,h)=>polygon(g,color,[[x-w*.42,y-h*.5],[x+w*.42,y-h*.5],[x+w*.5,y+h*.32],[x,y+h*.5],[x-w*.5,y+h*.32]]);
const line=(g,color,width,points)=>{g.lineStyle(width,color,1).beginPath().moveTo(...points[0]);for(const p of points.slice(1))g.lineTo(...p);g.strokePath();};
// Each slot owns its draw buffer. Future texture layers can replace individual
// slot nodes without changing the body's animation or inventory/stat logic.
export class CharacterEquipmentLayers{
 constructor(scene,hero,entry,context=null){
  this.hero=hero;this.entry=entry;this.scene=scene;this.destroyed=false;this.root=scene.add.container(0,0);this.slots={};
  for(const slot of EQUIPMENT_SLOTS.filter(slot=>slot!=='weapon')){this.slots[slot]=scene.add.graphics();this.root.add(this.slots[slot]);}
  const weaponRoot=scene.add.container(0,0),primary=scene.add.graphics(),secondary=scene.add.graphics();
  weaponRoot.add([primary,secondary]);this.root.add(weaponRoot);this.slots.weapon=weaponRoot;
  this.weapon={root:weaponRoot,primary,secondary};this.primary=primary;this.secondary=secondary;
  this.anchors=bodyAttachments(entry);this.muzzlePoint={x:0,y:0};this.hasWeapon=false;
  this.depthContext=entry.baseBody&&entry.key!=='actor-warrior-base'&&context?.parent?.addAt?{scene,parent:context.parent,sprite:context.sprite}:null;
  this.reference=entry.key==='actor-warrior-base'&&context&&scene.textures?new WarriorReferenceLayers(scene,hero,entry,this.root,context.parent,context.sprite):null;
 }
 get commandCount(){return Object.entries(this.slots).reduce((n,[slot,node])=>n+(slot==='weapon'?this.weapon.primary.commandBuffer.length+this.weapon.secondary.commandBuffer.length:node.commandBuffer.length),0)+(this.reference?.visibleParts||0);}
 equipmentUnderlay(){
  if(!this.underlay){
   const {scene,parent,sprite}=this.depthContext;
   this.underlay=scene.add.container(0,0);
   parent.addAt(this.underlay,Math.max(0,parent.getIndex(sprite)));
  }
  return this.underlay;
 }
 syncDaggerHiltNodes(split){
  if(split&&!this.daggerHilts){
   const under=this.equipmentUnderlay();
   const add=this.depthContext.scene.add;this.daggerHilts=[add.graphics(),add.graphics()];
   under.add(this.daggerHilts);
  }else if(!split&&this.daggerHilts){
   for(const hilt of this.daggerHilts)hilt.destroy();
   this.daggerHilts=null;
  }
 }
 placeGearDepth(kind,direction,hasShield,starter=null,stowedShield=false){
  if(!this.depthContext)return;
  // Move the existing graphics instead of drawing a duplicate. This keeps
  // the exact visible weapon transform as the origin of its effect.
  const behind=(node,front,showBehind)=>{
   const layer=showBehind?this.equipmentUnderlay():front;
   if(node.parentContainer!==layer)layer.add(node);
  };
  if(kind||this.underlay)behind(this.weapon.primary,this.weapon.root,!!kind&&kind!=='cannon'&&(starter?starter.rear:equipmentHandIsRear(direction,kind==='bow'?'left':'right')));
  if(kind==='daggers'||this.underlay)behind(this.weapon.secondary,this.weapon.root,kind==='daggers'&&equipmentHandIsRear(direction,'left'));
  if(hasShield||this.underlay)behind(this.slots.shield,this.root,hasShield&&(stowedShield?!direction.startsWith('n'):equipmentHandIsRear(direction,'left')));
  if(this.underlay&&!this.underlay.list.length){this.underlay.destroy();this.underlay=null;}
  if(this.underlay){
   this.underlay.rotation=this.root.rotation;this.underlay.y=this.root.y;
   this.underlay.scaleY=this.root.scaleY;this.underlay.alpha=this.root.alpha;
  }
 }
 placeAssassinTierDaggers(tier,nodes,length){
  const scene=this.depthContext?.scene;
  if(!scene?.textures.exists(ASSASSIN_TIER_KEY)||nodes.some(n=>!n.parentContainer))return false;
  registerAssassinDaggers(scene.textures.get(ASSASSIN_TIER_KEY));
  const parts=this.assassinTierArt??={};
  // Keep the rear hilt beneath the painted fist; only the blade follows the
  // front/back depth of the hand. Both halves share the same exact grip.
  const under=this.equipmentUnderlay();
  under.setPosition(this.root.x,this.root.y).setRotation(this.root.rotation).setScale(this.root.scaleX,this.root.scaleY).setAlpha(this.root.alpha);
  for(const [side,node] of nodes.entries())for(const part of ['hilt','blade']){
   const {frame,originX,scale}=assassinDaggerPose(tier,side,part,length);
   const id=side+'-'+part,im=parts[id]??(parts[id]=scene.add.image(0,0,ASSASSIN_TIER_KEY,frame).setOrigin(originX,.5));
   const parent=part==='hilt'?under:node.parentContainer;
   if(im.parentContainer!==parent)parent.add(im);
   if(im.frame.name!==frame)im.setFrame(frame);
   im.setPosition(node.x,node.y).setRotation(node.rotation).setScale(scale).setVisible(true);
  }
  return true;
 }
 placePaladinStarterArt(part,node,x,y,rotation,width,height,edge=1){
  const scene=this.depthContext?.scene,art=PALADIN_WEAPON_ART[part],parent=node.parentContainer;
  if(!parent||!scene?.textures.exists(art.key))return false;
  this.paladinStarterArt??={};
  const im=this.paladinStarterArt[part]??=scene.add.image(0,0,art.key).setOrigin(part==='sword'?.172:.5,part==='sword'?.5:.58);
  if(im.parentContainer!==parent)parent.addAt(im,parent.getIndex(node)+1);
  im.setPosition(x,y).setRotation(rotation).setDisplaySize(width*edge,height).setVisible(true);
  return true;
 }
 placePaladinTierArt(part,tier,node,length,edge=1){
  const scene=this.depthContext?.scene,parent=node.parentContainer;
  if(!parent||!scene?.textures.exists(PALADIN_TIER_KEY))return false;
  const {frame,origin,size}=paladinWeaponPose(part,tier,length,edge);
  const views=this.paladinTierArt??={};
  const im=views[part]??(views[part]=scene.add.image(0,0,PALADIN_TIER_KEY,frame).setOrigin(...origin));
  if(im.parentContainer!==parent)parent.addAt(im,parent.getIndex(node)+1);
  if(im.frame.name!==frame)im.setFrame(frame);
  im.setPosition(node.x,node.y).setRotation(node.rotation).setDisplaySize(...size).setVisible(true);
  return true;
 }
 placeMageStarterStaff(primary,length){
  const scene=this.depthContext?.scene,parent=primary.parentContainer;
  if(!parent||!scene?.textures?.exists(MAGE_STARTER_STAFF_KEY))return false;
  const {originX,originY,scale,rotation,muzzle}=mageStarterStaffPose(primary.rotation,length);
  const im=this.mageStarterStaffArt??=scene.add.image(0,0,MAGE_STARTER_STAFF_KEY).setOrigin(originX,originY);
  if(im.parentContainer!==parent)parent.addAt(im,parent.getIndex(primary)+1);
  im.setPosition(primary.x,primary.y).setRotation(rotation).setScale(scale).setVisible(true);
  this.muzzlePoint=muzzle;
  return true;
 }
 placeMageTierStaff(primary,length,tier){
  const scene=this.depthContext?.scene,parent=primary.parentContainer;
  if(!parent||!scene?.textures?.exists(MAGE_TIER_KEY))return false;
  const posed=mageTierStaffPose(tier,primary.rotation,length);
  const art=this.mageTierStaffArt??=scene.add.image(0,0,MAGE_TIER_KEY,posed.frame);
  const spark=this.mageTierGlow??=scene.add.graphics();
  if(art.parentContainer!==parent)parent.addAt(art,parent.getIndex(primary)+1);
  if(spark.parentContainer!==parent)parent.addAt(spark,parent.getIndex(art)+1);
  if(this.mageTierEquipped!==tier){
   art.setFrame(posed.frame);
   // Light stays visible even against bright snow, but won't overwhelm
   // the miniature silhouette of the approved crystal at normal zoom.
   spark.clear().fillStyle(posed.glow,.16).fillCircle(0,0,6.1)
    .fillStyle(posed.glow,.34).fillCircle(0,0,3.8)
    .fillStyle(0xffffff,.52).fillCircle(0,0,1.35);
   spark.setBlendMode(Phaser.BlendModes.ADD);
   this.mageTierEquipped=tier;
  }
  art.setPosition(primary.x,primary.y).setOrigin(posed.originX,posed.originY)
   .setRotation(posed.rotation).setScale(posed.scale).setVisible(true);
  spark.setPosition(primary.x+Math.cos(posed.rotation)*length,primary.y+Math.sin(posed.rotation)*length)
   .setAlpha(.72+.14*Math.sin(this.depthContext.scene.time.now*.005)).setVisible(true);
  this.muzzlePoint=posed.muzzle;
  return true;
 }
 update(frame,direction,state,pose={},transform={}){
  if(this.destroyed)return;
  this.root.rotation=Number.isFinite(transform.rotation)?transform.rotation:0;
  this.root.y=Number.isFinite(transform.y)?transform.y:0;
  if(this.depthContext)this.root.scaleY=Number.isFinite(transform.scaleY)?transform.scaleY:1;
  this.root.alpha=state==='death'?.5:state==='hurt'?.7:1;
  this.reference?.update(frame,direction,state,pose,transform);
  if(this.paladinStarterArt)for(const im of Object.values(this.paladinStarterArt))im.setVisible(false);
  if(this.paladinTierArt)for(const im of Object.values(this.paladinTierArt))im.setVisible(false);
  if(this.assassinTierArt)for(const im of Object.values(this.assassinTierArt))im.setVisible(false);
  const a=this.anchors=bodyAttachments(this.entry,frame,direction,state,pose),h=a.height,w=a.width;
  const gear=this.hero?.equipment||{},classId=this.hero?.classId||'warrior';
  const light=['archer','assassin','mage'].includes(classId),dwarf=this.entry.bodyDwarf||this.entry.bodyType==='adult-dwarf';
  const valid=slot=>{const item=gear[slot],definition=itemDefinition(item);return definition?.slot===slot?{item,definition,color:COLORS[item.rarity]||COLORS.common}:null;};
  for(const [slot,node]of Object.entries(this.slots)){
   if(slot==='weapon')continue;
   node.clear();const item=valid(slot);node.setVisible(!!item);if(!item)continue;if(pose.fittedSlots?.has(slot)||this.reference?.replaces(slot)){node.setVisible(false);continue;}
   const color=item.color;
   if(slot==='chest'){
    polygon(node,color,[[a.chest.x-w*.4,a.neck.y],[a.chest.x+w*.4,a.neck.y],[a.hips.x+w*.29,a.hips.y-h*.035],[a.hips.x-w*.29,a.hips.y-h*.035]]);
    if(!light)for(const sign of [-1,1])plate(node,color,a.chest.x+sign*w*.36,a.neck.y+h*.05,w*.25,h*.1);
    line(node,EDGE,1,[[a.chest.x,a.neck.y+h*.025],[a.hips.x,a.hips.y-h*.045]]);
   }else if(slot==='pants'){
    plate(node,color,a.hips.x,a.hips.y,w*.7,h*.15);
    for(const [foot,sign]of [[a.rightFoot,-1],[a.leftFoot,1]]){
     const x=(a.hips.x+foot.x)/2+sign*w*.055;
     polygon(node,color,[[a.hips.x+sign*w*.09-w*.13,a.hips.y],[a.hips.x+sign*w*.09+w*.13,a.hips.y],[x+w*.115,-h*.13+foot.y*.4],[x-w*.115,-h*.13+foot.y*.4]]);
    }
   }else if(slot==='boots'){
    for(const foot of [a.rightFoot,a.leftFoot])polygon(node,color,[[foot.x-w*.12,foot.y-h*.15],[foot.x+w*.12,foot.y-h*.15],[foot.x+w*.17,foot.y],[foot.x-w*.16,foot.y]]);
   }else if(slot==='gloves'){
    for(const hand of [a.rightHand,a.leftHand])plate(node,color,hand.x,hand.y-h*.015,w*.22,h*.09);
   }else if(slot==='ring'){
    node.lineStyle(Math.max(1,h*.018),color,1).strokeCircle(a.rightHand.x,a.rightHand.y,w*.065);
   }else if(slot==='amulet'){
    line(node,color,Math.max(1,h*.012),[[a.neck.x-w*.13,a.neck.y],[a.chest.x,a.chest.y-h*.02],[a.neck.x+w*.13,a.neck.y]]);
    plate(node,color,a.chest.x,a.chest.y,w*.13,h*.055);
   }else if(slot==='shield'){
    const stowed=pose.warriorGreatsword&&state==='attack';
    const p=stowed?a.chest:a.leftHand,cy=p.y-(stowed?0:h*.045);
    if(classId==='paladin'&&pose.registeredAnchors){
     node.x=p.x;node.y=cy;node.rotation=pose.paladinShieldAngle||0;
     if(item.item.id===PALADIN_STARTER_SHIELD)continue;
     plate(node,color,0,0,w*.76,h*.31);
     node.lineStyle(1.2,0xd8c6a3,1).strokeCircle(0,0,w*.13);
     line(node,0xe9dcae,1.4,[[0,-h*.126],[0,h*.105]]);
     continue;
    }
    node.x=0;node.y=0;node.rotation=0;
    plate(node,color,p.x,cy,w*(dwarf?.65:.76),h*.31);
    node.lineStyle(1.2,0xd8c6a3,1).strokeCircle(p.x,cy,w*.13);
    if(classId==='paladin')line(node,0xe9dcae,2,[[a.leftHand.x,a.leftHand.y-h*.17],[a.leftHand.x,a.leftHand.y+h*.06]]);
   }
  }
  const primary=this.weapon.primary,secondary=this.weapon.secondary;
  this.refinementBow=null;this.refinementWeaponLength=0;
  primary.clear();secondary.clear();this.starterBowArt?.setVisible(false);const weapon=valid('weapon');this.hasWeapon=!!weapon;
  this.weapon.root.setVisible(this.hasWeapon&&!pose.bakedCannoneer);
  const kind=weapon&&(weapon.definition.kind||({archer:'bow',mage:'staff',assassin:'daggers',cannoneer:'cannon'}[classId]||'sword'));
  this.refinementWeaponKind=kind;this.refinementShieldStowed=pose.warriorGreatsword&&state==='attack';
  const archerBowTier=kind==='bow'&&classId==='archer'?archerTier(gear.weapon,'weapon'):0;
  if(!archerBowTier&&this.tierBowFit?.activeBow)this.tierBowFit.clearBows();
  const archerBow=kind==='bow'&&classId==='archer'&&(gear.weapon?.id===STARTER_BOW_ID&&this.depthContext?.scene.textures?.exists(STARTER_BOW_KEY)||archerBowTier&&this.depthContext?.scene.textures?.exists(ARCHER_TIER_KEY))?
   starterBowPose({direction,state,gait:pose.archerGait,anchors:a,scale:this.entry.scale,basic:pose.basic,gesture:pose.skillGesture,registered:!!pose.registeredAnchors}):null;
  const mageStaffB=kind==='staff'&&classId==='mage'&&gear.weapon.id===MAGE_STARTER_STAFF_ID;
  const mageStaffTier=kind==='staff'&&classId==='mage'?mageTier(gear.weapon,'weapon'):0;
  this.mageTierStaffArt?.setVisible(false);this.mageTierGlow?.setVisible(false);
  if(this.mageStarterStaffArt){
   this.mageStarterStaffArt.setVisible(false);
   if(!mageStaffB&&this.mageStarterStaffArt.parentContainer!==this.weapon.root)this.weapon.root.add(this.mageStarterStaffArt);
  }
  const daggerA=kind==='daggers'&&gear.weapon.id===ASSASSIN_A_DAGGERS;
  const daggerTier=kind==='daggers'&&classId==='assassin'&&this.depthContext?.scene.textures.exists(ASSASSIN_TIER_KEY)?assassinTier(gear.weapon,'weapon'):0;
  const splitDagger=daggerA&&!!this.depthContext;
  this.syncDaggerHiltNodes(splitDagger);
  this.placeGearDepth(kind,direction,!!valid('shield'),archerBow,pose.warriorGreatsword&&state==='attack');
  const shieldTier=classId==='paladin'?paladinTier(gear.shield,'shield'):0;
  if(shieldTier&&pose.registeredAnchors){
   const node=this.slots.shield,edge=['e','w'].includes(direction)?.77:1;
   if(this.placePaladinTierArt('shield',shieldTier,node,h*.30,edge))node.clear();
  }
  if(classId==='paladin'&&pose.registeredAnchors&&gear.shield?.id===PALADIN_STARTER_SHIELD){
   const node=this.slots.shield,shieldH=h*.28,edge=['e','w'].includes(direction)?.82:1;
   if(!this.placePaladinStarterArt('shield',node,node.x,node.y,node.rotation,shieldH*57/82,shieldH,edge))
    plate(node,0xa5744a,0,0,w*.67,shieldH);
  }
  if(!weapon||pose.bakedCannoneer)return;if(this.reference?.replaces('weapon')){this.weapon.root.setVisible(false);return;}
  const hand=kind==='bow'&&(!pose.registeredAnchors||state==='attack'||pose.skillGesture)?a.leftHand:a.rightHand,attack=a.bank==='attack';
  primary.x=hand.x;primary.y=hand.y;secondary.x=a.leftHand.x;secondary.y=a.leftHand.y;
  // HeroRig has already projected the world direction onto the screen. Do not
  // compress its vertical component a second time when orienting a weapon.
  const aim=Number.isFinite(pose.aimAngle)?pose.aimAngle:a.angle,basic=attack?pose.basic:null;
  const arc=basic?(basic.arc-(transform.rotation||0)):0;
  primary.rotation=kind==='staff'?(attack?aim+arc:-Math.PI/2):kind==='bow'?(attack?aim+arc:Math.cos(aim)*.20):kind==='cannon'?aim+arc:attack?aim+arc:Math.PI*.35;
  secondary.rotation=attack?aim-arc:Math.PI*.65;
  if(kind==='bow'&&pose.skillGesture)primary.rotation=pose.skillGesture.angle;
  if(kind==='staff'&&classId==='mage'&&Number.isFinite(pose.mageStaffAngle))primary.rotation=pose.mageStaffAngle;
  if(basic?.move.id==='dagger-left')primary.rotation=aim+.7;
  if(basic?.move.id==='dagger-right'||basic?.move.id==='dagger-lunge')secondary.rotation=aim-.7;
  if(kind==='daggers'&&pose.daggerAngles){[primary.rotation,secondary.rotation]=pose.daggerAngles;}
  if(basic?.move.id==='shield-bash')primary.rotation=aim+.85;
  if(classId==='paladin'&&Number.isFinite(pose.paladinBladeAngle))primary.rotation=pose.paladinBladeAngle;
  const color=weapon.color,length=h*(kind==='daggers'?.24:kind==='staff'?.52:kind==='cannon'?.34:classId==='paladin'?.29:.36);
  this.refinementWeaponLength=length;
  const swordTier=classId==='paladin'&&kind==='sword'?paladinTier(gear.weapon,'weapon'):0;
  if(swordTier&&pose.registeredAnchors&&this.placePaladinTierArt('sword',swordTier,primary,length)){
   this.muzzlePoint={x:length,y:0};
  }else if(classId==='paladin'&&gear.weapon.id===PALADIN_STARTER_SWORD&&pose.registeredAnchors&&
    this.placePaladinStarterArt('sword',primary,primary.x,primary.y,primary.rotation,length/.81,length/.81*.28)){
   this.muzzlePoint={x:length,y:0};
  }else if(archerBow){
   this.drawStarterBow(primary,archerBow,aim,h,archerBowTier);
  }else if(kind==='bow'){
   const radius=h*.22,limb=radius*ARCHER_BOW_LIMB_LENGTH;
   line(primary,0x795337,Math.max(2,h*.035),[[-radius*.32,-limb],[0,-limb*.6],[radius*.1,0],[0,limb*.6],[-radius*.32,limb]]);
   const draw=pose.skillGesture?pose.skillGesture.pull*.78:basic?.archerShot?basic.archerShot.draw:basic?Math.sin(Math.PI*Math.min(1,basic.progress/basic.impact))*(basic.move.shape==='draw'?.78:.48):0;
   line(primary,0xeadcc1,1,[[-radius*.32,-limb],[-radius*(.32+draw),0],[-radius*.32,limb]]);
   line(primary,color,Math.max(2,h*.027),[[0,-radius*.2],[0,radius*.2]]);
   if(attack&&!pose.skillGesture&&(basic?.archerShot?basic.archerShot.hasArrow:!basic||basic.progress<basic.impact)){line(primary,0xe5d8b5,1.4,[[-radius*(.42+draw),0],[radius*.8,0]]);polygon(primary,0xd6e2e7,[[radius*.8,0],[radius*.6,-h*.025],[radius*.6,h*.025]]);}
   this.muzzlePoint={x:radius*(attack?.8:.1),y:0};
  }else if(daggerA||daggerTier){
   const rest=state==='idle'?restingAssassinDaggers(direction,a.rightHand,a.leftHand):null;
   if(rest)[primary.rotation,secondary.rotation]=rest;
   const nodes=[primary,secondary];
   if(!daggerTier||!this.placeAssassinTierDaggers(daggerTier,nodes,length))for(const [i,blade] of nodes.entries()){
    const hilt=this.daggerHilts?.[i];
    if(hilt){
     hilt.clear();hilt.setPosition(blade.x,blade.y).setRotation(blade.rotation);
     drawAssassinDaggerHilt(hilt,h);
    }
    drawAssassinDaggerA(blade,length,h,!hilt);
   }
   this.muzzlePoint={x:length,y:0};
  }else if(mageStaffTier&&this.placeMageTierStaff(primary,length,mageStaffTier)){
   // Existing cast angle and grip now drive the approved higher-tier art.
  }else if(mageStaffB&&this.placeMageStarterStaff(primary,length)){
   // The draw node and shot origin share the same transform as the staff.
  }else if(kind==='staff'){
   line(primary,0x785738,Math.max(3,h*.045),[[-h*.13,0],[length,0]]);
   primary.fillStyle(color,1).fillCircle(length,0,h*.065).lineStyle(1.2,0xe2f2ff,1).strokeCircle(length,0,h*.065);
   primary.fillStyle(0xe8faff,1).fillCircle(length-h*.015,-h*.015,h*.022);this.muzzlePoint={x:length,y:0};
  }else if(kind==='cannon'){
   // With the attachment at the hand center, the barrel sits slightly
   // above it and the hand encloses the stock instead of floating above it.
   polygon(primary,0x515e68,[[-h*.07,-h*.075],[length,-h*.065],[length,h*.065],[-h*.07,h*.075]]);
   primary.fillStyle(color,1).fillRect(length*.16,-h*.085,h*.055,h*.17).fillRect(length*.7,-h*.078,h*.04,h*.156);
   primary.fillStyle(0x202a31,1).fillEllipse(length,0,h*.055,h*.125);
   polygon(primary,0x785738,[[-h*.046,-h*.008],[h*.047,-h*.006],[h*.025,h*.104],[-h*.05,h*.09]]);this.muzzlePoint={x:length,y:0};
  }else{
   const blade=(g)=>{
    polygon(g,0xd3e0e8,[[h*.055,-h*.025],[length-h*.055,-h*.025],[length,0],[length-h*.055,h*.025],[h*.055,h*.025]]);
    line(g,color,Math.max(2,h*.025),[[h*.06,-h*.075],[h*.06,h*.075]]);
    line(g,0x745139,Math.max(3,h*.035),[[-h*.06,0],[h*.055,0]]);
    g.fillStyle(color,1).fillCircle(-h*.06,0,h*.025);
   };
   blade(primary);if(kind==='daggers')blade(secondary);this.muzzlePoint={x:length,y:0};
  }
 }
 drawStarterBow(primary,bow,aim,h,tier=0){
  const {scene}=this.depthContext,parent=primary.parentContainer;
  if(tier&&!this.tierBowFit)this.tierBowFit=new ArcherTierFit(scene);
  // Every standard carry, shot and recoil view shares one atlas per
  // equipped bow, so turning and switching to a target don't upload art.
  if(tier&&this.tierBowFit.activeBow!==tier){
   const anchors={leftHand:{x:0,y:0},rightHand:{x:0,y:0}};
   const poses=['e','se','s','sw','w','nw','n','ne'].flatMap(direction=>['idle','attack','hurt'].map(state=>
    starterBowPose({direction,state,anchors,registered:true,scale:1})));
   this.tierBowFit.prepareBowAtlas(tier,poses);
  }
  const projected=tier?this.tierBowFit.bowImage(tier,bow):null;
  const key=projected?.key||STARTER_BOW_KEY,frame=projected?.frame??bow.frame;
  if(!this.starterBowArt)this.starterBowArt=scene.add.image(0,0,key,frame);
  const sprite=this.starterBowArt;
  if(sprite.texture.key!==key)sprite.setTexture(key,frame);
  if(sprite.parentContainer!==parent)parent.addAt(sprite,Math.max(0,parent.getIndex(primary)));
  primary.setPosition(bow.grip.x,bow.grip.y);primary.rotation=bow.rotation;this.refinementBow=bow;
  sprite.setPosition(primary.x,primary.y).setScale(bow.scaleX??bow.scale,bow.scaleY??bow.scale).setRotation(bow.rotation).setFrame(frame).setVisible(true);
  if(bow.showString)line(primary,bow.carry?0xcfc1a6:0xdfd5b9,bow.stringWidth??1,[bow.tips[0],bow.nock,bow.tips[1]]);
  if(bow.hasArrow){
   const dx=-bow.nock[0],dy=-bow.nock[1],n=Math.hypot(dx,dy);
   if(n>1){
    const ux=dx/n,uy=dy/n,tip=[ux*5,uy*5];
    line(primary,0xe5d8b5,1.35,[bow.nock,tip]);
    polygon(primary,0xe8dfc7,[tip,[ux*1-uy*1.6,uy*1+ux*1.6],[ux*1+uy*1.6,uy*1-ux*1.6]]);
   }
  }
  // Existing game aim still determines the actual flight. This is only its
  // visual exit point, relative to the grip of the painted weapon.
  const a=aim-this.root.rotation-bow.rotation;
  this.muzzlePoint={x:Math.cos(a)*h*.176,y:Math.sin(a)*h*.176};
 }
 updateRefinementEffects(actor,elapsed){
  const gear=this.hero?.equipment;
  const weapon=gear?.weapon?.refinement?refinementVisual(gear.weapon):null;
  const shield=gear?.shield?.refinement?refinementVisual(gear.shield):null;
  const chest=gear?.chest?.refinement?refinementVisual(gear.chest):null;
  if(!weapon&&!shield&&!chest&&!this.refinementEffects)return;
  const effects=this.refinementEffects??=new RefinementEffects(this.scene);
  const a=this.anchors,h=a.height,w=a.width;
  if(chest){
   const {neck,hips}=a,shoulders=a.leftShoulder&&a.rightShoulder?Math.hypot(a.leftShoulder.x-a.rightShoulder.x,a.leftShoulder.y-a.rightShoulder.y):w*.8;
   effects.place('chest',chest,this.root,this.slots.chest,neck.x,neck.y+h*.023,hips.x,hips.y-h*.03,Math.max(w*.32,Math.min(w*.74,shoulders*.84+h*.04)),elapsed);
  }else effects.hide('chest');
  if(shield){
   const art=this.paladinStarterArt?.shield?.visible?this.paladinStarterArt.shield:
    this.paladinTierArt?.shield?.visible?this.paladinTierArt.shield:this.reference?.parts.shield?.visible?this.reference.parts.shield:null;
   const node=this.slots.shield, hand=this.refinementShieldStowed?a.chest:a.leftHand;
   const tier=paladinTier(this.hero.equipment?.shield,'shield'),shape='shield-'+tier;
   if(art){
    const dh=art.displayHeight||h*.28,dw=art.displayWidth||w*.65;
    const native=art===this.paladinStarterArt?.shield?[57,82]:tier&&art===this.paladinTierArt?.shield?[112,112]:null;
    const {bounds:[l,t,r,b]}=shieldRefinementProfile(tier);
    if(native){
     const x=((l+r)/2/native[0]-(art.originX??.5))*dw,origin=art.originY??.5;
     placeLocal(effects,'shield',shield,art,x,(t/native[1]-origin)*dh,x,(b/native[1]-origin)*dh,(r-l)/native[0]*dw,elapsed,art,shape);
    }else{
     const origin=art.originY??.5;placeLocal(effects,'shield',shield,art,0,-origin*dh*.83,0,(1-origin)*dh*.82,dw*.87,elapsed,art,shape);
    }
   }else if(node.parentContainer){
    if(node.x||node.y||node.rotation)placeLocal(effects,'shield',shield,node,0,-h*.12,0,h*.12,w*.66,elapsed,node,shape);
    else effects.place('shield',shield,node.parentContainer,node,hand.x,hand.y-h*.16,hand.x,hand.y+h*.10,w*.66,elapsed,shape);
   }else effects.hide('shield');
  }else effects.hide('shield');
  const kind=this.refinementWeaponKind,length=this.refinementWeaponLength,primary=this.weapon.primary;
  if(!weapon){effects.hide('weapon');effects.hide('offHand');return;}
  if(kind!=='daggers')effects.hide('offHand');
  const sword=actor.tierSword,refWeapon=this.reference?.weaponImage;
  if(sword?.blade?.visible){
   const blade=sword.blade;
   effects.place('weapon',weapon,blade.parentContainer,blade,blade.x,blade.y,sword.refinementTipX,sword.refinementTipY,8,elapsed);
  }else if(actor.swordsmanGreatsword&&actor.swordsmanRefinementGrip){
   const {x,y,angle,near,far}=actor.swordsmanRefinementGrip,scale=this.entry.scale*2;
   const reach=scale*(9+61.5*near+61.5*far)/2,gripX=x*scale,gripY=y*scale;
   effects.place('weapon',weapon,this.root,null,gripX,gripY,gripX+Math.cos(angle)*reach,gripY+Math.sin(angle)*reach,8,elapsed);
  }else if(refWeapon?.visible&&refWeapon.parentContainer){
   const [tipX,tipY]=this.reference.weaponTip;
   placeLocal(effects,'weapon',weapon,refWeapon,0,0,(tipX-refWeapon.displayOriginX)*refWeapon.scaleX,(tipY-refWeapon.displayOriginY)*refWeapon.scaleY,7,elapsed);
  }else if(actor.cannoneerMuzzle){
   const muzzle=actor.cannoneerMuzzle,hand=a.rightHand;
   effects.place('weapon',weapon,this.root,null,hand.x,hand.y-2,muzzle.x,muzzle.y,Math.max(7,h*.115),elapsed);
  }else if(length>0&&primary.parentContainer){
   const bow=this.refinementBow;
   if(bow){
    const p0=bow.tips[0],p1=bow.tips[1];
    const dx=p1[0]-p0[0],dy=p1[1]-p0[1],mx=(p0[0]+p1[0])/2,my=(p0[1]+p1[1])/2;
    const curve=(dy*mx-dx*my)/(Math.hypot(dx,dy)||1);
    placeLocal(effects,'weapon',weapon,primary,p0[0],p0[1],p1[0],p1[1],Math.max(5,Math.abs(curve)*2.65),elapsed,this.starterBowArt,curve>=0?'bow-positive':'bow-negative');
   }else if(kind==='bow')placeLocal(effects,'weapon',weapon,primary,-h*.07,-h*.22*ARCHER_BOW_LIMB_LENGTH,-h*.07,h*.22*ARCHER_BOW_LIMB_LENGTH,h*.12,elapsed,primary,'bow-negative');
   else{
    const art=kind==='staff'?(this.mageTierStaffArt?.visible?this.mageTierStaffArt:this.mageStarterStaffArt):kind==='daggers'?this.assassinTierArt?.['0-blade']:this.paladinTierArt?.sword?.visible?this.paladinTierArt.sword:this.paladinStarterArt?.sword;
    placeLocal(effects,'weapon',weapon,primary,kind==='staff'?-length*.34:length*.13,0,length,0,kind==='cannon'?h*.13:kind==='staff'?h*.09:Math.max(4,h*.065),elapsed,art);
    if(kind==='daggers')placeLocal(effects,'offHand',weapon,this.weapon.secondary,length*.13,0,length,0,Math.max(4,h*.065),elapsed,this.assassinTierArt?.['1-blade']);
   }
  }else{effects.hide('weapon');effects.hide('offHand');}
 }
 weaponMuzzleScreen(){
  if(this.destroyed)return null;
  const painted=this.reference?.weaponMuzzleScreen();if(painted)return painted;
  if(this.hasWeapon)return this.weapon.primary.getWorldTransformMatrix().transformPoint(this.muzzlePoint.x,this.muzzlePoint.y,{});
  const hand=this.anchors.rightHand;return this.root.getWorldTransformMatrix().transformPoint(hand.x,hand.y,{});
 }
 destroy(){if(this.destroyed)return;this.destroyed=true;this.refinementEffects?.destroy();this.reference?.destroy();this.starterBowArt?.destroy();this.tierBowFit?.destroy();this.mageStarterStaffArt?.destroy();this.mageTierStaffArt?.destroy();this.mageTierGlow?.destroy();for(const im of [...Object.values(this.paladinStarterArt||{}),...Object.values(this.paladinTierArt||{}),...Object.values(this.assassinTierArt||{})])im.destroy();this.underlay?.destroy();this.root.destroy();}
}
