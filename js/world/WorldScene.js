import {citadelCameraWeight} from './riverhavenCitadel.js';
import {queueAssassinTierArt} from '../characters/AssassinTierProfile.js';
import {queuePaladinTierArt} from '../characters/PaladinTierProfile.js';
import {queueMageTierArt} from '../characters/MageTierProfile.js';
import {afterLoadingPaint,beginWorldLoading,hideWorldLoading,loadingRegion,revealLoadedWorld,setWorldLoadProgress,worldLoadingActive} from '../ui/WorldLoading.js';
import {queueCannoneerTierArt} from '../characters/CannoneerTierProfile.js';
import {queueArcherTierEquipment} from '../characters/ArcherTierEquipment.js';
import {queueSwordsmanTierSword,registerSwordsmanTierSword} from '../characters/SwordsmanTierSword.js';
import {CANNONEER_OUTFIT_KEY,CANNONEER_OUTFIT_URL,CANNONEER_OUTFIT_ATLAS} from '../characters/animations/cannoneerOutfitA.js';
import {CANNONEER_SKILL_KEY,CANNONEER_SKILL_DIR} from '../characters/animations/cannoneerSkillPoses.js';
import {CANNONEER_GAIT_KEY,CANNONEER_GAIT_DIR} from '../characters/animations/cannoneerGait.js';
import {queueMageWardrobe} from '../characters/MageStarterWardrobe.js';
import {MAGE_STARTER_STAFF_KEY,MAGE_STARTER_STAFF_URL} from '../characters/animations/mageStarterStaff.js';
import {MAGE_SKILL_KEY,MAGE_SKILL_DIR} from '../characters/animations/mageSkillPoses.js';
import {MAGE_COMBO_KEY,MAGE_COMBO_DIR} from '../characters/animations/mageCombo.js';
import {MAGE_GAIT_KEY,MAGE_GAIT_DIR} from '../characters/animations/mageGait.js';
import {queuePaladinLinen} from '../characters/PaladinStarterWardrobe.js';
import {PALADIN_GAIT_KEY,PALADIN_GAIT_DIR} from '../characters/animations/paladinGait.js';
import {PALADIN_SKILL_ATLASES} from '../characters/animations/paladinSkillPoses.js';
import {queueWarriorLinenGait} from '../characters/warriorLinenGaitAtlas.js';
import {WARRIOR_LINEN_KEY,WARRIOR_LINEN_URL,WARRIOR_STARTER_SWORD_TEXTURE,WARRIOR_STARTER_SWORD_URL} from '../characters/WarriorLinenWardrobe.js';
import {SWORDSMAN_GREATSWORD_TEXTURE,SWORDSMAN_GREATSWORD_DIR} from '../characters/animations/swordsmanGreatsword.js';
import {SWORDSMAN_TEXTURE,SWORDSMAN_DIR} from '../characters/animations/swordsmanGait.js';
import {SWORDSMAN_SKILL_TEXTURE,SWORDSMAN_SKILL_DIR} from '../characters/animations/swordsmanSkillPoses.js';
import {ARCHER_REFRESH_KEY,ARCHER_REFRESH_DIR} from '../characters/animations/archerRefresh.js';
import {ASSASSIN_WARDROBE_KEY,ASSASSIN_WARDROBE_DIR} from '../characters/AssassinStarterWardrobe.js';
import {ASSASSIN_ELF_COMBO_KEY,ASSASSIN_ELF_COMBO_URL,ASSASSIN_ELF_COMBO_CELL} from '../characters/animations/assassinElfCombo.js';
import {ASSASSIN_ELF_GAIT_KEY,ASSASSIN_ELF_GAIT_URL,ASSASSIN_ELF_CELL} from '../characters/animations/assassinElfGait.js';
import {STARTER_BOW_KEY,STARTER_BOW_URL,STARTER_BOW_CELL} from '../characters/animations/archerStarterBow.js';
import {heroJoystickScale,heroScreenPaceFactor,heroNominalSpeed} from '../input/heroJoystickScale.js';
import {npcDisplayName} from '../npc/npcNames.js';
import {EquipmentPanel} from '../ui/EquipmentPanel.js';
import {isMonsterStunned,cancelMonsterStun} from '../combat/monsterStun.js';
import {biomeZones} from './biomes.js';
import {EffectsHud} from '../ui/EffectsHud.js';
import {QuestTracker} from '../ui/QuestTracker.js';
import {applyShellLocale} from '../i18n/messages.js';
import {ACTOR_ART} from '../assets/actorArt.js';
import {ActorTextureCache} from '../assets/ActorTextureCache.js';
import {GroundLootSystem} from '../loot/GroundLootSystem.js';
import {DungeonExitPortal} from '../dungeons/DungeonExitPortal.js';
import {heroMovementMultiplier} from '../monsters/movementProfiles.js';
import {TargetState,isHudCombat,nearestHudThreat} from '../combat/targetState.js';
import {TargetPanel} from '../ui/TargetPanel.js';
import {InteractionController} from './InteractionController.js';
import {SavePanel} from '../ui/SavePanel.js';
import {SharedStorage} from '../systems/storage.js';
import {StoragePanel} from '../ui/StoragePanel.js';
import {NpcPanel} from '../ui/NpcPanel.js';
import {SkillsPanel} from '../ui/SkillsPanel.js';
import {CharacterPanel} from '../ui/CharacterPanel.js';
import {InventoryPanel} from '../ui/InventoryPanel.js';
import {DungeonPanel} from '../ui/DungeonPanel.js';
import {Minimap} from '../ui/Minimap.js';
import {MapPanel} from '../ui/MapPanel.js';
import {BattleHud} from '../ui/BattleHud.js';
import {AttackCycle} from '../combat/attackTiming.js';
import {Save} from '../systems/save.js';
import {HeroRig} from '../characters/HeroRig.js';
import {HERO_START} from './towns.js';
import {createCharacter} from '../characters/Character.js';
import {updateHud} from '../ui/hud.js';
import {TouchControls} from '../input/TouchControls.js';
import {itemDefinition} from '../equipment/items.js';
import {TOWNS} from './towns.js';
import {commitQuickItemAssignment,commitQuickRecovery,commitWindPotion,normalizeQuickItemSlots,quickItemKind,windRunFactor} from '../systems/quickItems.js';
import {CameraPinch,baseWorldZoom} from '../input/CameraPinch.js';
import {queueAssets} from '../assets/AssetLoader.js';
import {GAME_CONFIG} from '../config/gameConfig.js';
import {text} from '../i18n/messages.js';
import {WorldRuntime} from './WorldRuntime.js';
import {generateArenaContent} from './arena.js';
import {REGIONS} from './worldData.js';
import {projectAngle} from './projection.js';
import {dungeonContentForHero} from '../dungeons/dungeonSystem.js';
import {isCatacombVisit,restoredCatacombContent} from '../dungeons/catacombSystem.js';
import {updateQuestProgress,questTitle} from '../quests/quests.js';
import {GameChat} from '../ui/GameChat.js';
const PANEL_NAMES=['equipmentPanel','inventoryPanel','characterPanel','skillsPanel','npcPanel','storagePanel','savePanel','mapPanel','dungeonPanel','gameChat'];
export class WorldScene extends Phaser.Scene{
 constructor(){super('world');}
 init(data){this.loadingTicket=data?.worldLoadTicket??null;}
 preload(){
  const language=localStorage.getItem('auralis_language')||'ru';
  const ticket=this.loadingTicket??(this.loadingTicket=beginWorldLoading(loadingRegion(Save.load(Save.activeSlot)),language));
  const progress=value=>setWorldLoadProgress(ticket,'assets',Math.round(value*72));
  this.load.on('progress',progress);
  this.load.once('complete',()=>{this.load.off('progress',progress);setWorldLoadProgress(ticket,'land',76);});
  progress(0);queueAssets(this);const entry=ACTOR_ART[Save.load(Save.activeSlot)?.classId||'warrior'];if(entry?.baseBody&&!this.textures.exists(entry.key))this.load.atlas(entry.key,entry.url,entry.atlasURL);if(entry?.refreshCannoneer){queueCannoneerTierArt(this);if(!this.textures.exists(CANNONEER_OUTFIT_KEY))this.load.atlas(CANNONEER_OUTFIT_KEY,CANNONEER_OUTFIT_URL,CANNONEER_OUTFIT_ATLAS);if(!this.textures.exists(CANNONEER_GAIT_KEY))this.load.multiatlas(CANNONEER_GAIT_KEY,CANNONEER_GAIT_DIR+'atlas.json',CANNONEER_GAIT_DIR);if(!this.textures.exists(CANNONEER_SKILL_KEY))this.load.multiatlas(CANNONEER_SKILL_KEY,CANNONEER_SKILL_DIR+'atlas.json',CANNONEER_SKILL_DIR);}if(entry?.refreshMage){queueMageTierArt(this);queueMageWardrobe(this);if(!this.textures.exists(MAGE_STARTER_STAFF_KEY))this.load.svg(MAGE_STARTER_STAFF_KEY,MAGE_STARTER_STAFF_URL);if(!this.textures.exists(MAGE_COMBO_KEY))this.load.multiatlas(MAGE_COMBO_KEY,MAGE_COMBO_DIR+'atlas.json',MAGE_COMBO_DIR);if(!this.textures.exists(MAGE_GAIT_KEY))this.load.multiatlas(MAGE_GAIT_KEY,MAGE_GAIT_DIR+'atlas.json',MAGE_GAIT_DIR);if(!this.textures.exists(MAGE_SKILL_KEY))this.load.multiatlas(MAGE_SKILL_KEY,MAGE_SKILL_DIR+'atlas.json',MAGE_SKILL_DIR);}if(entry?.refreshPaladin){queuePaladinTierArt(this);queuePaladinLinen(this);if(!this.textures.exists(PALADIN_GAIT_KEY))this.load.multiatlas(PALADIN_GAIT_KEY,PALADIN_GAIT_DIR+'atlas.json',PALADIN_GAIT_DIR);for(const art of PALADIN_SKILL_ATLASES)if(!this.textures.exists(art.key))this.load.atlas(art.key,art.textureURL,art.atlasURL);}if(entry?.refreshWarrior&&!this.textures.exists(SWORDSMAN_TEXTURE))this.load.multiatlas(SWORDSMAN_TEXTURE,SWORDSMAN_DIR+'atlas.json',SWORDSMAN_DIR);if(entry?.refreshWarrior&&!this.textures.exists(SWORDSMAN_SKILL_TEXTURE))this.load.multiatlas(SWORDSMAN_SKILL_TEXTURE,SWORDSMAN_SKILL_DIR+'atlas.json',SWORDSMAN_SKILL_DIR);if(entry?.refreshWarrior&&!this.textures.exists(SWORDSMAN_GREATSWORD_TEXTURE))this.load.multiatlas(SWORDSMAN_GREATSWORD_TEXTURE,SWORDSMAN_GREATSWORD_DIR+'atlas.json',SWORDSMAN_GREATSWORD_DIR);if(entry?.refreshWarrior){queueSwordsmanTierSword(this);queueWarriorLinenGait(this);if(!this.textures.exists(WARRIOR_LINEN_KEY))this.load.image(WARRIOR_LINEN_KEY,WARRIOR_LINEN_URL);if(!this.textures.exists(WARRIOR_STARTER_SWORD_TEXTURE))this.load.image(WARRIOR_STARTER_SWORD_TEXTURE,WARRIOR_STARTER_SWORD_URL);}if(entry?.elfBody)queueAssassinTierArt(this);if(entry?.elfBody&&!this.textures.exists(ASSASSIN_WARDROBE_KEY))this.load.multiatlas(ASSASSIN_WARDROBE_KEY,ASSASSIN_WARDROBE_DIR+'atlas.json',ASSASSIN_WARDROBE_DIR);if(entry?.elfBody&&!this.textures.exists(ASSASSIN_ELF_COMBO_KEY))this.load.spritesheet(ASSASSIN_ELF_COMBO_KEY,ASSASSIN_ELF_COMBO_URL,ASSASSIN_ELF_COMBO_CELL);if(entry?.elfBody&&!this.textures.exists(ASSASSIN_ELF_GAIT_KEY))this.load.spritesheet(ASSASSIN_ELF_GAIT_KEY,ASSASSIN_ELF_GAIT_URL,ASSASSIN_ELF_CELL);if(entry?.refreshArcher){queueArcherTierEquipment(this);if(!this.textures.exists(ARCHER_REFRESH_KEY))this.load.multiatlas(ARCHER_REFRESH_KEY,ARCHER_REFRESH_DIR+'atlas.json',ARCHER_REFRESH_DIR);if(!this.textures.exists(STARTER_BOW_KEY))this.load.spritesheet(STARTER_BOW_KEY,STARTER_BOW_URL,STARTER_BOW_CELL);}}
 create(){
  registerSwordsmanTierSword(this);
  this.language=localStorage.getItem('auralis_language')||'ru';this.saveSlot=Save.activeSlot;this.closed=false;this.playNow=0;this.lastSave=0;this.lastHud=0;this.facing=0;this.attackFacing=0;this.basicPoseIndex=0;this.heroMovedThisFrame=false;
  SharedStorage.load();this.actorTextures=new ActorTextureCache(this);this.hero=createCharacter(Save.load(this.saveSlot)||undefined);
  this.cameras.main.setBackgroundColor('#263b39');this.shadow=this.add.ellipse(0,0,32,13,0x071d13,.4);this.body=this.add.container(0,0);this.rig=new HeroRig(this,this.body);
  this.targetState=new TargetState();this.controls=new TouchControls();this.axis=this.controls.axis;this.attackCycle=new AttackCycle();this.world=new WorldRuntime(this);this.groundLoot=new GroundLootSystem(this,this.hero);this.exitPortal=new DungeonExitPortal(this);this.cameras.main.startFollow(this.body,true,.16,.16);this.cameraPinch=new CameraPinch(this.game.canvas,this.cameras.main,{enabled:()=>!this.closed&&this.hero.hp>0&&!document.hidden&&window.innerWidth>=window.innerHeight&&!window.Auralis?.pauseInterface?.active&&!this.panelsOpen()&&!worldLoadingActive()});this.resizeViewport(this.scale.width,this.scale.height);this.scale.on('resize',this.onGameResize,this);
  this.equipmentPanel=new EquipmentPanel(this);this.inventoryPanel=new InventoryPanel(this);this.characterPanel=new CharacterPanel(this);this.skillsPanel=new SkillsPanel(this);this.npcPanel=new NpcPanel(this);this.storagePanel=new StoragePanel(this);this.dungeonPanel=new DungeonPanel(this);this.mapPanel=new MapPanel(this);this.questTracker=new QuestTracker(this);this.gameChat=new GameChat(this);
  this.canRestoreCharacter=data=>{const c=(data.region==='arena'?generateArenaContent(data):(isCatacombVisit(data.dungeonSession)?restoredCatacombContent(data):dungeonContentForHero(data)))||REGIONS[data.region];return !!c&&data.x>=0&&data.y>=0&&data.x<=c.width&&data.y<=c.height;};this.savePanel=new SavePanel(this);this.battleHud=new BattleHud(this);this.effectsHud=new EffectsHud(this);this.minimap=new Minimap(this);this.targetPanel=new TargetPanel(this);this.interactions=new InteractionController(this);this.interactions.update();
  this.onSelectPointer=pointer=>{if(this.cameraPinch.active||worldLoadingActive()||this.panelsOpen()||this.hero.hp<=0)return;const p=pointer.positionToCamera(this.cameras.main);const hit=this.monsters.monsters.filter(m=>this.monsters.canSee(m)&&m.body.getBounds?.().contains(p.x,p.y)).sort((a,b)=>(b.x+b.y)-(a.x+a.y))[0];if(hit)this.monsters.select(hit,this.playNow);};this.input.on('pointerdown',this.onSelectPointer);
  this.onPageHide=()=>this.save();this.onVisibilityChange=()=>{if(document.hidden){this.controls.reset();this.save();}};window.addEventListener('pagehide',this.onPageHide);document.addEventListener('visibilitychange',this.onVisibilityChange);
  this.events.once('shutdown',()=>{if(this.loadingTicket)hideWorldLoading(this.loadingTicket);this.loadingTicket=null;cancelMonsterStun(this.hero);this.save();this.closed=true;this.questTracker.destroy();this.input.off('pointerdown',this.onSelectPointer);this.interactions.destroy();this.groundLoot.destroy();this.exitPortal.destroy();this.targetState.clear();this.targetPanel.destroy();this.cameraPinch.destroy();this.controls.destroy();this.monsters.destroy();this.world.destroy();for(const name of PANEL_NAMES){this[name]?.destroy();this[name]=null;}this.rig.destroy();this.actorTextures.destroy();this.battleHud.destroy();this.effectsHud.destroy();this.minimap.destroy();window.removeEventListener('pagehide',this.onPageHide);document.removeEventListener('visibilitychange',this.onVisibilityChange);this.scale.off('resize',this.onGameResize,this);});this.refreshHud();this.events.once('create',()=>{
   window.Auralis?.pauseInterface?.onSceneReady(this);
   const ticket=this.loadingTicket;
   this.prepareWorldReveal(ticket).catch(error=>{this.clearWorldLoading(ticket);throw error;});
  });
 }
 panelsOpen(){return PANEL_NAMES.some(name=>this[name]?.opened);}
 closePanels(except){this.cameraPinch?.reset();for(const name of PANEL_NAMES)if(this[name]!==except)this[name]?.close();this.controls?.reset();}
 onGameResize(size){this.resizeViewport(size.width,size.height);}
 resizeViewport(width,height){const camera=this.cameras?.main;if(!camera||!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)return;const size=this.game.renderMetrics||{width,height,scaleX:1};camera.setSize(width,height);if(this.cameraPinch)this.cameraPinch.resize(size.width,size.height,size.scaleX);else camera.setZoom(baseWorldZoom(size.width,size.height)*size.scaleX);}
 update(now,delta){
  const h=this.hero;if(!h||this.closed)return;if(this.loadingTicket&&worldLoadingActive(this.loadingTicket)){this.controls.reset();return;}this.expireNotice();if(window.Auralis?.pauseInterface?.active){this.controls.reset();this.input.enabled=false;this.scene.pause();return;}const dt=Math.min(delta,40)/1000;
  if(now-this.lastSave>=GAME_CONFIG.autosaveMs){this.lastSave=now;this.save();}
  if(document.hidden||window.innerHeight>window.innerWidth){this.controls.reset();this.updateTargetPanel();return;}
  this.world.update();this.npcPanel.update();this.storagePanel.update();this.dungeonPanel.update();this.interactions.update();this.groundLoot.update();this.exitPortal.update();this.gameChat.update();
  if(this.panelsOpen()){this.controls.reset();this.updateTargetPanel();return;}
  this.playNow+=dt*1000;this.world.tickTerrain(dt);
  const oldX=h.x,oldY=h.y;
  const joystickScale=heroJoystickScale(h.classId,this.axis.x,this.axis.y);
  if(h.hp>0&&joystickScale>0)this.facing=this.world.move(this.axis,heroNominalSpeed(h.classId,h.speed)*joystickScale*heroScreenPaceFactor(h.classId,this.axis.x,this.axis.y)*heroMovementMultiplier(h,this.playNow)*windRunFactor(h,Math.hypot(this.axis.x,this.axis.y)),dt);
  const travelDistance=Math.hypot(h.x-oldX,h.y-oldY);this.heroMovedThisFrame=travelDistance>.001;
  const p=this.project(h.x,h.y);this.body.setPosition(p.x,p.y).setDepth(this.depthAt(h.x,h.y)+2);this.shadow.setPosition(p.x,p.y+7).setDepth(this.depthAt(h.x,h.y)-1);
  const view=citadelCameraWeight(this.world.content,h.x,h.y);
  this.cameras.main.setFollowOffset(43*view,99*view);
  const stunned=isMonsterStunned(h,this.playNow);if(stunned)this.attackCycle.impactDone=true;
  const cast=h.castAnimation,isCasting=cast?.until>this.playNow;
  const basicPose=swing=>({...swing,index:this.basicPoseIndex,cycleId:this.attackCycle.startedAt});
  const aimAt=m=>h.classId==='cannoneer'?this.facing:m?Math.atan2(m.y-h.y,m.x-h.x):this.facing;
  let swing=this.attackCycle.state(this.playNow);
  if(h.hp>0&&!stunned&&swing.impact){
   const target=this.monsters.basicAttackTarget(this.playNow);
   if(target){
    this.attackFacing=aimAt(target);if(h.classId==='paladin')this.basicPoseIndex=this.monsters.combo;
    // Launch from the impact pose's actual bow, staff or barrel socket, not
    // the previous animation frame (which may face the travel direction).
    if(!isCasting&&['archer','mage','cannoneer'].includes(h.classId)){
     const impactPose=basicPose(swing);
     if(h.classId==='cannoneer')impactPose.progress=swing.impactAt;
     this.rig.update(0,this.axis,impactPose,projectAngle(this.attackFacing));
    }
    this.monsters.attack(this.playNow,target);
   }
  }
  const pressed=this.controls.consumeAttack();if(h.hp>0&&!stunned&&(this.controls.attacking||pressed)&&this.attackCycle.start(this.playNow,h)){
   swing=this.attackCycle.state(this.playNow);const target=this.monsters.basicAttackTarget(this.playNow);this.attackFacing=aimAt(target);
   // Preview all three rehearsed blows in the air; with a target, use
   // the actual three-contact paladin combo so the shield animation matches.
   this.basicPoseIndex=h.classId==='paladin'&&target?this.monsters.combo:swing.index;
  }
  const pose=isCasting?{active:true,special:true,cycleId:cast.startedAt,progress:(this.playNow-cast.startedAt)/(cast.until-cast.startedAt),index:cast.index,skillId:cast.skillId}:basicPose(swing);
  const poseFacing=isCasting?(cast.facing??this.facing):swing.active&&h.classId!=='cannoneer'?this.attackFacing:this.facing;
  const travelAngle=this.heroMovedThisFrame?projectAngle(Math.atan2(h.y-oldY,h.x-oldX)):undefined;
  if(h.hp>0)this.rig.update(dt,this.axis,pose,projectAngle(poseFacing),travelDistance,travelAngle);
  this.monsters.update(this.playNow,dt);this.updateTargetPanel(true);
  if(updateQuestProgress(this))this.save();
  if(h.hp<=0){
   if(h.deathStartedAt===undefined){cancelMonsterStun(h);h.windPotionUntil=0;this.clearTarget();this.controls.reset();h.deathStartedAt=this.playNow;this.refreshHud();}
   const fall=this.rig.updateDeath(this.playNow-h.deathStartedAt,projectAngle(this.facing));
   this.shadow.setPosition(p.x+fall.x+Math.sin(fall.rotation)*20,p.y+7+Math.max(0,fall.y)*.45)
    .setScale(1+.82*Math.abs(Math.sin(fall.rotation)),1-.34*Math.abs(Math.sin(fall.rotation))).setAlpha(.4*fall.alpha);
   if(fall.elapsed>=fall.duration){
    this.withWorldLoading(HERO_START.region,()=>{delete h.deathStartedAt;this.world.respawn();this.attackCycle=new AttackCycle();this.save();});
   }
  }else if(this.shadow.scaleX!==1||this.shadow.alpha!==.4)this.shadow.setScale(1).setAlpha(.4);
  if(now-this.lastHud>100){this.lastHud=now;this.refreshHud();this.battleHud.update();this.minimap.update();}
 }
 updateTargetPanel(inPlay=false){
  const now=Date.now(),system=this.monsters,monsters=system.monsters;
  const previous=this.targetState.target,visible=m=>system.canSee(m);
  const allowCombat=inPlay&&this.hero.hp>0&&!system.safe();
  const combat=m=>allowCombat&&isHudCombat(this.hero,m,t=>system.isCombatHot(t,this.playNow));
  let next=this.targetState.update(now,{hero:this.hero,monsters,visible,combat});
  if(previous&&!next&&system.selected===previous)system.selected=null;
  if(!next&&allowCombat){
   const threat=nearestHudThreat(this.hero,monsters,combat,visible);
   if(threat&&system.select(threat,this.playNow))next=threat;
  }
  this.targetPanel?.update(next);
 }
 enterDungeon(id,difficulty){return this.world.enterDungeon(id,difficulty);}
 leaveDungeon(){return this.world.leaveDungeon();}
 onTarget(m,now){if(this.hero?.hp>0){this.targetState?.engage(m,Date.now());this.targetPanel?.update(m);}}
 onTargetLost(m){if(!m.alive&&this.targetState?.clear(m))this.targetPanel?.update(null);}
 clearTarget(){this.targetState?.clear();if(this.monsters)this.monsters.selected=null;this.targetPanel?.update(null);}
 onMonsterKilled(m,xp){this.gameChat?.event(xp===0&&this.hero.level>=GAME_CONFIG.maxLevel?'xpCap':'xp',xp,m.kind?.names||m.name||m.type);this.world?.onKill(m);}
 onHeroDamage(amount,source){this.gameChat?.event('damage',amount,source?.kind?.names||source?.names||source?.name||source?.type);}
 onQuestAward(quest,xp){this.gameChat?.event('xp',xp,Object.fromEntries(['ru','en','es'].map(lang=>[lang,questTitle(quest,lang)])));}
 onDungeonAward(content,xp){this.gameChat?.event('xp',xp,content.names||content.name);}
 refreshSkillSlots(){this.battleHud?.update();}
 refreshPotions(){this.battleHud?.update();}
 setLanguage(language){
  if(!['ru','en','es'].includes(language)||!this.hero||this.closed)return;
  const named=(entry,lang)=>entry?.names?.[lang]||entry?.names?.ru||entry?.name||entry?.id,content=this.regionContent;
  const labels=new Map([...content.npcs||[],...content.portals||[],...content.dungeons||[],...content.receivers||[],content.exit,...biomeZones(content)].filter(Boolean).map(entry=>[named(entry,this.language),named(entry,language)]));
  const npcLabels=new Map((content.npcs||[]).map(npc=>[npc.id,npcDisplayName(npc,language)]));
  const translate=node=>{
   if(node.type==='Text'){
    if(node.catacombPortalNames)node.setText(node.catacombPortalNames[language]||node.catacombPortalNames.ru);
    else if(node.npcLabelId&&npcLabels.has(node.npcLabelId))node.setText(npcLabels.get(node.npcLabelId));
    else if(labels.has(node.text))node.setText(labels.get(node.text));
   }
   if(Array.isArray(node.list))for(const child of node.list)translate(child);
  };
  for(const chunk of this.world.chunkWorld.chunks.values())for(const object of chunk.objects)translate(object);
  this.closePanels();this.language=language;applyShellLocale(language);
  // Rebuild only locale-cached UI. Actors, timers, world and hero are retained.
  for(const [name,Type]of [['npcPanel',NpcPanel],['storagePanel',StoragePanel],['savePanel',SavePanel],['dungeonPanel',DungeonPanel],['mapPanel',MapPanel]]){this[name]?.destroy();this[name]=new Type(this);}
  this.minimap?.destroy();this.minimap=new Minimap(this);this.targetPanel?.destroy();this.targetPanel=new TargetPanel(this);this.npcPanel.update();this.gameChat?.resetLayout();
  for(const [resource,button]of Object.entries(this.battleHud.buttons))button.setAttribute('aria-label',text(resource+'Potion',language));
  this.battleHud.update();this.refreshHud();
 }
 clearWorldLoading(ticket){
  if(!ticket||this.loadingTicket!==ticket)return;
  hideWorldLoading(ticket);
  this.loadingTicket=null;
 }
 async prepareWorldReveal(ticket){
  if(!ticket||!worldLoadingActive(ticket))return;
  const live=()=>!this.closed&&this.loadingTicket===ticket&&worldLoadingActive(ticket);
  setWorldLoadProgress(ticket,'land',78);
  // Let Phaser render the destination camera once behind the opaque cover,
  // then build every chunk intersecting that measured viewport.
  await afterLoadingPaint();
  if(!live())return;
  this.world.update(true);
  this.monsters?.stream?.update();
  setWorldLoadProgress(ticket,'hero',88);
  const camera=this.cameras.main,view=camera.worldView,near=(x,y)=>x>=view.left-75&&x<=view.right+75&&y>=view.top-40&&y<=view.bottom+120;
  const pending=[];
  if(this.rig.painted?.ready)pending.push(this.rig.painted.ready);
  for(const chunk of this.world.chunkWorld.chunks.values()){
   for(const record of chunk.npcRecords||[])if(record.actor?.ready&&near(record.body.x,record.body.y))pending.push(record.actor.ready);
  }
  for(const monster of this.monsters?.monsters||[]){
   if(monster.painted?.ready&&near(monster.body.x,monster.body.y))pending.push(monster.painted.ready);
  }
  // An unavailable optional NPC atlas has procedural fallback art, and
  // must not hold the loaded map hostage to a stalled external request.
  let wait;
  await Promise.race([Promise.allSettled(pending),new Promise(resolve=>{wait=setTimeout(resolve,4500);})]);
  clearTimeout(wait);
  if(!live())return;
  this.rig.update(0,{x:0,y:0},{active:false},projectAngle(this.facing),0);
  this.refreshHud();
  this.minimap?.update();this.questTracker?.update(true);
  setWorldLoadProgress(ticket,'hero',96);
  await afterLoadingPaint();
  if(!live())return;
  await revealLoadedWorld(ticket);
  if(this.loadingTicket===ticket)this.loadingTicket=null;
 }
 assignQuickItem(slot,id){
  if(this.closed)return {ok:false,reason:'invalid'};
  const result=commitQuickItemAssignment(this.hero,slot,id,()=>this.save());
  if(result.ok)this.battleHud?.update();
  return result;
 }
 async useQuickSlot(slot){
  if(!Number.isInteger(slot)||slot<0||slot>=2)return {ok:false,reason:'invalid'};
  if(!this.sys.isActive()||this.panelsOpen()||window.Auralis?.pauseInterface?.active)return {ok:false,reason:'busy'};
  return this.useQuickItem(normalizeQuickItemSlots(this.hero)[slot]);
 }
 async useQuickItem(id){
  const hero=this.hero,kind=quickItemKind(id);
  if(this.closed||!hero)return {ok:false,reason:'invalid'};
  if(!(hero.hp>0))return {ok:false,reason:'dead'};
  if(worldLoadingActive())return {ok:false,reason:'busy'};
  if(!kind)return {ok:false,reason:id===null?'empty':'invalid'};
  let result;
  if(kind==='return'){
   const townId=itemDefinition({id})?.returnTownId;
   const town=TOWNS[townId];
   if(!town)return {ok:false,reason:'invalid'};
   if(!hero.inventory?.some(item=>item?.id===id))return {ok:false,reason:'empty'};
   result=await this.withWorldLoading(town.region,()=>{
    if(this.closed||this.hero!==hero)return {ok:false,reason:'invalid'};
    const index=hero.inventory.findIndex(item=>item?.id===id);
    return index<0?{ok:false,reason:'empty'}:this.world.useReturnScroll(index);
   });
  }else if(kind==='wind'){
   result=commitWindPotion(hero,()=>this.save());
  }else{
   result=commitQuickRecovery(hero,kind,this.playNow,this.battleHud?.potionState,()=>this.save());
  }
  if(result?.ok){this.refreshHud();this.battleHud?.update();}
  return result;
 }
 async withWorldLoading(region,transition){
  if(worldLoadingActive())return {ok:false,reason:'busy'};
  const ticket=beginWorldLoading(Object.hasOwn(REGIONS,region)?region:loadingRegion(this.hero),this.language,'land');
  this.loadingTicket=ticket;this.gameChat?.close();this.cameraPinch?.reset();this.controls?.reset();
  await afterLoadingPaint();
  if(this.closed||!worldLoadingActive(ticket))return {ok:false,reason:'transition'};
  setWorldLoadProgress(ticket,'land',36);
  try{
   const result=transition();
   if(result===false||result?.ok===false){this.clearWorldLoading(ticket);return result;}
   // Return synchronous transaction results to the UI (including closing
   // pause after using a scroll), without exposing an unpainted world.
   this.prepareWorldReveal(ticket).catch(error=>{this.clearWorldLoading(ticket);throw error;});
   return result;
  }catch(error){this.clearWorldLoading(ticket);throw error;}
 }
 async requestReload(){
  const ticket=beginWorldLoading(loadingRegion(this.hero),this.language);
  await afterLoadingPaint();
  if(!this.closed&&worldLoadingActive(ticket))this.scene.restart({worldLoadTicket:ticket});
 }
 notify(message){const notice=document.getElementById('notice');notice.textContent=message;this.noticeUntil=Date.now()+3000;}
 save(){if(!this.hero||this.closed)return false;if(this.monsters?.hero===this.hero)this.monsters.persistCooldowns(this.playNow);const ok=Save.write(this.hero,this.saveSlot);if(!ok)this.notify(text('saveFailed',this.language));return ok;}
 expireNotice(){if(this.noticeUntil&&Date.now()>=this.noticeUntil){document.getElementById('notice').textContent='';this.noticeUntil=0;}}
 refreshHud(){if(this.hero)updateHud(this.hero,this.language,this.regionContent);this.effectsHud?.update();this.inventoryPanel?.refreshGold?.();this.expireNotice();}
}
