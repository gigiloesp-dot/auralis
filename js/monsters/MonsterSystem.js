import {tripleGalaLoot} from '../dungeons/galaSanctum.js';
import {rollGalaJewelryDrop} from '../loot/galaJewelryDrops.js';
import {viperLoot} from '../dungeons/viperKeep.js';
import {heroAttackRange,skillDamageTick,rollAttack} from '../combat/heroAttackRange.js';
import {CANNONBALL_IRON,CANNONBALL_VISUAL_SCALE,drawIronCannonball} from '../characters/CannonballArt.js';
import {CANNONEER_CAST_DURATIONS,CANNONEER_SKILL_RANGES} from '../skills/cannoneerExpansion.js';
import {castCannoneerSkill,cannoneerSelfEffects,cannoneerAimedWithoutTarget,cannoneerEvades,cannoneerDamageTaken,cannoneerEnemySpeed,cannoneerMissChance,clearCannoneerEffects} from '../combat/cannoneerSkillEffects.js';
import {MAGE_CAST_DURATIONS,MAGE_SKILL_RANGES} from '../skills/mageExpansion.js';
import {castMageExpansion,mageAimedWithoutTarget,mageSelfEffects,mageDamageTaken,mageDamageDealt,clearMageEffects} from '../combat/mageSkillEffects.js';
import {PALADIN_CAST_DURATIONS,PALADIN_SKILL_RANGES} from '../skills/paladinExpansion.js';
import {castPaladinExpansion,paladinAimedWithoutTarget,paladinSelfEffects,paladinDamageTaken,paladinDamageDealt,paladinShieldSwing,paladinHealing,clearPaladinEffects} from '../combat/paladinSkillEffects.js';
import {WARRIOR_CAST_DURATIONS,WARRIOR_SKILL_RANGES} from '../skills/warriorExpansion.js';
import {castWarriorExpansion,warriorAimedWithoutTarget,warriorSelfEffects,warriorDamageTaken,warriorDamageDealt,warriorThirdHit} from '../combat/warriorSkillEffects.js';
import {assassinPassiveRank,ASSASSIN_SKILL_RANGES} from '../skills/assassinExpansion.js';
import {castAssassinExpansion,assassinSelfEffects,assassinSealDamage,assassinSmokeDamage,assassinCriticalBonus} from '../combat/assassinSkillEffects.js';
import {archerPassiveRank} from '../skills/archerExpansion.js';
import {castArcherExpansion,archerMarkedDamage,archerVeilDamage} from '../combat/archerSkillEffects.js';
import {patrolCampRadius,patrolPointAllowed,patrolSegmentAllowed} from './patrolTerritory.js';
import {updateAur203Tactics,aur203IncomingDamage,alertAur203Pack,cancelAur203Tactics} from './aur203Tactics.js';
import {tickStoneGiantEncounter,cancelStoneGiantEncounter,STONE_GIANT_RULES} from './stoneGiantEncounter.js';
import {drawStoneGiantWarning} from './stoneGiantVisuals.js';
import {ensureDungeonVisit,dungeonMonsterState,recordDungeonMinionKill,DUNGEON_VISIT_DEAD_UNTIL} from '../dungeons/dungeonSession.js';
import {markMonsterThreat,monsterIntent,steeringWaypoint,leashRadius} from './monsterBehavior.js';
import {movementProfile,blockingObstacles,tickMonsterAbility,cancelMonsterAbility,applyHeroAffliction,tickHeroAfflictions} from './movementProfiles.js';
import {PaintedActor} from '../characters/PaintedActor.js';
import {monsterArt} from '../assets/monsterArt.js';
import {projectAngle} from '../world/projection.js';
import {recoverLivingMonster,restoredLivingHp,MONSTER_RECOVERY_DELAY} from './health.js';
import {placeTrap,tickClassEffects,guardBlock,guardResponse,clearClassEffects} from '../combat/classEffects.js';
import {derivedAttributes} from '../systems/attributes.js';
import {rollGalaKeyPartDrop} from '../loot/galaKeyDrops.js';
import {rollRefinementScrollDrop} from '../loot/refinementDrops.js';
import {rollCraftingMaterialDrop} from '../loot/craftingDrops.js';
import {finalizeEncounterLoot,rollEncounterLoot} from './encounterLoot.js';
import {rollAur203GroundConsumables} from '../loot/groundConsumables.js';
import {rollFarmCatacombPotions} from './loot.js';
import {isMonsterStunned} from '../combat/monsterStun.js';
import {equipmentStats} from '../equipment/items.js';
import {MONSTER_TYPES,MONSTER_CAMPS,MONSTER_ACTIVATION_RADIUS,ORDINARY_RESPAWN_MS,MINI_BOSS_RESPAWN_MS,monsterKind,encounterHpFactor,applyEncounterBalance} from './monsters.js';
import {MonsterStream} from './MonsterStream.js';
import {drawMonster,animateMonsterParts} from './monsterVisuals.js';
import {createMonsterAnimation,markMonsterAnimationAttack,resetMonsterAnimation,monsterDeathDuration,paintMonsterAnimation} from './monsterAnimation.js';
import {calculateDamage,equipmentLifeSteal} from '../combat/combat.js';
import {isOrdinaryPveEnemy,ordinaryEnemyAttack,ordinaryForestAttackMultiplier,ordinaryForestHealthMultiplier,isOrdinaryForestEnemy,armorCurveForLevel} from '../combat/pveEnemyTuning.js';
import {pveLevelMiss,pveScaledHit,pveReturningIsProtected,pveMitigatedDamage} from '../combat/pveLevelBalance.js';
import {grantXp} from '../systems/progression.js';
import {nearestTarget} from '../combat/targeting.js';
import {clearDashPosition,lineClear,moveWithCollision,segmentDistanceSquared} from '../combat/geometry.js';
import {combatSpec,prepareSkill,commitSkill} from '../combat/skillRuntime.js';
import {projectileSpec} from '../combat/projectiles.js';
import {TOWNS} from '../world/towns.js';
import {recordKill} from '../quests/quests.js';
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const spawnPoints=MONSTER_CAMPS.flatMap(c=>c.points.map(([x,y],i)=>({id:`legacy-${c.type}-${i}`,x,y,type:c.type})));
export class MonsterSystem{
 constructor(scene,hero,onChange,content=null){
  Object.assign(this,{scene,hero,onChange,content,monsters:[],projectiles:[],hostileProjectiles:[],buffs:{},lastCombat:scene.playNow||0,lastRegen:scene.playNow||0,combo:0,pendingEffects:[]});
  this.cooldowns=new Map(Object.entries(hero.combatCooldowns||{}).map(([id,at])=>[id,(scene.playNow||0)+Math.max(0,at-Date.now())]));
  hero.worldState??={monsters:{}};hero.worldState.monsters??={};
  if(content){if(content.dungeon&&!content.farmCatacomb)ensureDungeonVisit(hero,content);this.stream=new MonsterStream(content,hero,d=>this.spawn(d),m=>this.removeMonster(m),{viewport:()=>scene.cameras?.main?.worldView,project:(x,y)=>this.view(x,y),hot:m=>this.isCombatHot(m)});this.stream.update();}
  else for(let i=0;i<spawnPoints.length;i++)this.spawn({...spawnPoints[i],i});
 }
 view(x,y){return this.scene.project?this.scene.project(x,y):{x,y};}
 depth(x,y){return this.scene.depthAt?this.scene.depthAt(x,y):this.scene.project?x+y:y;}
 sight(a,b,radius=0){const kind=a.kind||a.source?.kind||b.kind,obstacles=kind?blockingObstacles(this.obstacles,kind):this.obstacles;if(!lineClear(a,b,obstacles,radius))return false;if(this.content?.dungeon&&this.scene.world?.isWalkable){const length=distance(a,b),steps=Math.max(1,Math.ceil(length/8));for(let i=0;i<=steps;i++)if(!this.scene.world.isWalkable(a.x+(b.x-a.x)*i/steps,a.y+(b.y-a.y)*i/steps,radius))return false;}return true;}
 nearest(range){return nearestTarget(this.hero,this.monsters.filter(m=>this.canFight(m)),range);}
 canFight(m){return m.alive&&m.active!==false&&this.sight(this.hero,m);}
 canSee(m){return this.canFight(m)&&!this.scene.world?.occludes?.(m);}
 select(m,now=this.now||this.scene.playNow||0){if(!m?.alive||!this.monsters.includes(m)||!this.canSee(m))return false;this.selected=m;this.scene.onTarget?.(m,now);return true;}
 preferred(range){const m=this.selected;if(m?.alive&&this.monsters.includes(m)&&distance(this.hero,m)<=range&&this.canFight(m))return m;return this.nearest(range);}
 isCombatHot(m,now=this.now??this.scene.playNow??0){
  if(!m.alive||this.hero.hp<=0)return false;
  const closeToTerritory=distance(this.hero,{x:m.homeX,y:m.homeY})<=leashRadius(m)+140;
  return closeToTerritory&&((m.aggroUntil>now&&!m.returning)||!!m.windup||!!m.specialState||!!m.giantEncounter?.attack||this.projectiles.some(p=>p.target===m)||this.hostileProjectiles.some(p=>p.source===m));
 }
 isActive(m){return (m.alive&&(m.returning||m.behaviorState==='chase'))||(this.stream?.shouldActivate?.(m)??distance(m,this.hero)<=MONSTER_ACTIVATION_RADIUS);}
 persistHealth(m,now=this.now??this.scene.playNow??0){
  const wallNow=Date.now();if(!m.alive||this.hero.worldState.monsters[m.key]?.deadUntil>wallNow)return;
  const threat=this.isCombatHot(m,now)&&m.aggroUntil>now;
  const moved=distance(m,{x:m.homeX,y:m.homeY})>1;
  if(m.hp>=m.maxHp&&!moved&&!threat&&!m.returning){delete this.hero.worldState.monsters[m.key];return;}
  this.hero.worldState.monsters[m.key]={hp:m.hp,maxHp:m.maxHp,healthAt:wallNow,recoverAfter:wallNow+Math.max(0,MONSTER_RECOVERY_DELAY-(now-(m.lastEngagedAt??now))),x:m.x,y:m.y,aggroUntil:threat?wallNow+m.aggroUntil-now:0,lastSeenAt:Number.isFinite(m.lastSeenAt)?Math.max(0,wallNow-(now-m.lastSeenAt)):0,targetX:m.targetX,targetY:m.targetY,returning:m.returning===true,behaviorSeed:m.behaviorSeed,...(m.retaliationOnly?{retaliationOnly:true}:{}),...(m.catacombRangedPursuit?{catacombRangedPursuit:true}:{})};
 }
 syncAnnotations(m){const visible=this.canSee(m)&&m.hp<m.maxHp; m.hpBar.setVisible(visible);}
 get obstacles(){return this.scene.obstacles||[];}
 get diagnostics(){return this.stream?.diagnostics||{totalDescriptors:spawnPoints.length,loadedMonsters:this.monsters.length};}
 stateKey(d){return `${this.content?.id||'legacy'}:${d.id}`;}
 spawn(d){
  const {x,y,type}=d,kind=this.content?monsterKind(d,this.content.region||d.region):applyEncounterBalance(MONSTER_TYPES[type]),key=this.stateKey(d);
  let saved=this.content?.dungeon&&!this.content.farmCatacomb?dungeonMonsterState(this.hero,this.content,d):this.hero.worldState.monsters[key];
  // Old eleven-second deaths remain the same encounter, but obey the new
  // thirty-second interval when restored. World boss timestamps are untouched.
  if(!this.content?.dungeon&&!kind.boss&&Number.isFinite(saved?.killedAt)&&saved.killedAt>0&&saved.deadUntil>0){
   const deadUntil=Math.max(saved.deadUntil,saved.killedAt+ORDINARY_RESPAWN_MS);if(deadUntil!==saved.deadUntil){saved={...saved,deadUntil};this.hero.worldState.monsters[key]=saved;}
  }
  // Existing saves keep their actual kill time, not the obsolete forty-minute
  // deadline. This also applies if the miniboss was killed before this patch.
  if(!this.content?.dungeon&&!kind.farmCatacomb&&kind.bossType==='mini'&&saved?.deadUntil>0&&Number.isFinite(saved?.killedAt)&&saved.killedAt>=0){
   const deadUntil=saved.killedAt+MINI_BOSS_RESPAWN_MS;
   if(deadUntil!==saved.deadUntil)this.hero.worldState.monsters[key]=saved={...saved,deadUntil};
  }
  // Keep the original death moment on both new and pre-update saves.
  if(kind.farmCatacomb&&saved?.deadUntil>0&&Number.isFinite(saved?.killedAt)&&saved.killedAt>=0){
   const deadUntil=saved.killedAt+kind.respawnMs;
   if(saved.deadUntil!==deadUntil)this.hero.worldState.monsters[key]=saved={...saved,deadUntil};
  }
  const point=this.view(x,y),depth=this.depth(x,y);
  const shadow=this.scene.add.ellipse(point.x,point.y+5,38,13,0x0b1d12,.35).setDepth(depth-1),body=this.scene.add.container(point.x,point.y).setDepth(depth);
  drawMonster(this.scene,body,type,kind.boss,kind.bodyTint);
  // The target HUD is the only enemy name display, including bosses.
  const hpBar=this.scene.add.rectangle(point.x,point.y-48,36,5,0xc94c42).setDepth(depth+1);
  // An elapsed ordinary death still needs a safe respawn position. Keep it
  // hidden until update() checks the hero, neighbours and current obstacles.
  const pendingOrdinaryRespawn=(!this.content?.dungeon||kind.farmCatacomb)&&!kind.boss&&saved?.deadUntil>0;
  const alive=!(saved?.visitKilled||saved?.deadUntil>Date.now()||pendingOrdinaryRespawn);
  const retaliationOnly=isOrdinaryForestEnemy(kind,this.content),hpScale=ordinaryForestHealthMultiplier(kind,this.content),maxHp=hpScale===1?kind.hp:Math.max(1,Math.round(kind.hp*hpScale));
  const legacyMaxHp=kind.hp/encounterHpFactor(kind.boss,kind.level);
  const m={...d,key,kind:hpScale===1?kind:{...kind,hp:maxHp},retaliationOnly,nameLabel:null,active:false,x,y,homeX:x,homeY:y,hp:alive?restoredLivingHp(saved,maxHp,Date.now(),legacyMaxHp):0,maxHp,lastEngagedAt:(this.scene.playNow||0)-MONSTER_RECOVERY_DELAY+Math.max(0,(saved?.recoverAfter||0)-Date.now()),attack:kind.attack,alive,body,shadow,hpBar,lastHit:0,respawnAt:alive?0:saved.deadUntil,phase:(d.i||0)*.7};
  m.animation=createMonsterAnimation(m,d,movementProfile(kind));
  const clock=this.scene.playNow||0,wallNow=Date.now();
  m.visitKilled=saved?.visitKilled===true;
  // Old records cannot distinguish proximity and pack alerts from retaliation.
  const savedAggro=!retaliationOnly||saved?.retaliationOnly===true?saved?.aggroUntil||0:0;
  m.aggroUntil=retaliationOnly&&savedAggro<=wallNow?0:clock+Math.max(0,savedAggro-wallNow);
  m.lastSeenAt=clock-Math.max(0,wallNow-(saved?.lastSeenAt||wallNow));
  m.targetX=Number.isFinite(saved?.targetX)?saved.targetX:undefined;m.targetY=Number.isFinite(saved?.targetY)?saved.targetY:undefined;
  m.catacombRangedPursuit=kind.farmCatacomb&&!kind.boss&&saved?.catacombRangedPursuit===true;
  m.returning=saved?.returning===true;m.behaviorSeed=saved?.behaviorSeed;m.nextPatrolAt=clock+500+(Math.abs(d.x*13+d.y*7)%1200);
  if(alive&&Number.isFinite(saved?.x)&&Number.isFinite(saved?.y)&&distance(saved,{x,y})<=leashRadius(m)&&this.canOccupy(m,saved.x,saved.y)){m.x=saved.x;m.y=saved.y;}
  // An expired remembered attacker must send a restored chaser home first.
  // Zero means an ordinary saved patrol, which keeps its existing behaviour.
  if(alive&&saved?.aggroUntil>0&&savedAggro<=wallNow&&distance(m,{x,y})>18)m.returning=true;
  const paintedEntry=monsterArt(type,kind,d);if(paintedEntry&&this.scene.actorTextures){const fallback=[...body.list];m.painted=new PaintedActor(this.scene,body,paintedEntry);m.painted.ready.then(loaded=>{if(!loaded)return;for(const child of fallback)child.destroy();body.motionParts=null;m.paintedActive=true;body.scaleX=Math.abs(body.scaleX);m.annotationHeight=(paintedEntry.annotationHeight||paintedEntry.scale*170)*(kind.visualScale||1);});}
  this.monsters.push(m);this.setMonsterVisible(m,this.isActive(m));return m;
 }
 removeMonster(m){cancelAur203Tactics(m);this.cancelGiant(m);m.painted?.destroy();cancelMonsterAbility(m);this.persistHealth(m);if(this.selected===m){this.selected=null;this.scene.onTargetLost?.(m);}this.cancelWindup(m);for(const key of ['body','shadow','hpBar'])m[key]?.destroy();this.monsters=this.monsters.filter(item=>item!==m);for(const p of [...this.projectiles])if(p.target===m)this.removeProjectile(p);}
 setMonsterVisible(m,active){if(!active)cancelAur203Tactics(m);m.active=active;for(const key of ['body','shadow'])m[key]?.setVisible(active&&(m.alive||m.dyingUntil>(this.now||0)));this.syncAnnotations(m);}
 cancelWindup(m){m.warning?.destroy();m.warning=null;m.windup=null;}
 schedule(at,run){this.pendingEffects.push({at,run});}
 tickEffects(now){const ready=this.pendingEffects.filter(e=>e.at<=now);this.pendingEffects=this.pendingEffects.filter(e=>e.at>now);if(this.hero.hp<=0){this.pendingEffects=[];return;}for(const effect of ready)effect.run();}
 blast(x,y,radius,multiplier,now,after=()=>{}){for(const m of this.monsters.filter(m=>m.alive&&m.active!==false&&distance(m,{x,y})<=radius&&this.sight({x,y},m)))this.strike(m,now,multiplier,false,false,after,undefined,undefined,{skill:true});const screen=this.view(x,y),ring=this.scene.add.circle(screen.x,screen.y,radius,combatSpec(this.hero.classId).color,.2).setDepth(this.depth(x,y));if(this.scene.project)ring.setScale?.(1,.5);this.scene.tweens.add({targets:ring,alpha:0,duration:400,onComplete:()=>ring.destroy()});}
 hurtHero(attack,now,magic=false,source=null,periodic=false){
  if(this.hero.hp<=0||this.safe())return;
  if(source){source.lastEngagedAt=now;if(!this.selected?.alive||!this.canSee(this.selected)||this.selected===source)this.select(source,now);}this.lastCombat=now;const cannonEvade=cannoneerEvades(this,source,now),evade=cannonEvade||(this.buffs.evade>now&&Math.random()<.65),spec=combatSpec(this.hero.classId);
  const level=source?.kind?.level;
  const miss=pveLevelMiss(level,this.hero.level);
  if(miss>0&&Math.random()<miss){this.label(this.hero.x,this.hero.y,'·','#ff8e82');return false;}
  const trainedDefense=archerPassiveRank(this.hero,'guard')+assassinPassiveRank(this.hero,'guard');
  const gearDefense=equipmentStats(this.hero).defense;
  // Only ordinary outdoor enemies use the new attack/armor curve. Preserve
  // boss and dungeon durability with the previous effective gear armor.
  const ordinary=isOrdinaryPveEnemy(source?.kind)&&!this.content?.dungeon&&this.content?.id!=='arena';
  let damage=0;
  if(!evade){
   if(ordinary){
    const base=source.kind.attack||attack;
    const adjusted=attack*(ordinaryEnemyAttack(source.kind,base)/base)*ordinaryForestAttackMultiplier(source.kind,this.content);
    const defense=trainedDefense+(magic?gearDefense*.35+(this.hero.stats.intelligence||5)*.4+spec.magicDefense:gearDefense+derivedAttributes(this.hero).defense);
    damage=pveMitigatedDamage(adjusted,defense,armorCurveForLevel(level),level,this.hero.level);
   }else{
    const oldGear=gearDefense/3;
    const defense=trainedDefense+(magic?Math.round(oldGear*.35+(this.hero.stats.intelligence||5)*.4+spec.magicDefense):oldGear+derivedAttributes(this.hero).defense+spec.defense);
    damage=pveScaledHit(calculateDamage({attack,defense}),level,this.hero.level);
   }
  }
  if(this.buffs.guard>now)damage=Math.ceil(damage*(this.hero.classId==='paladin'?.35:this.hero.classId==='cannoneer'?.65:.55));
  if(this.buffs.aura>now)damage=Math.ceil(damage*.55);
  if(this.buffs.iceWard>0&&this.buffs.guard>now){const absorbed=Math.min(damage,this.buffs.iceWard);damage-=absorbed;this.buffs.iceWard-=absorbed;for(const m of this.monsters)if(distance(m,this.hero)<100)m.slowUntil=now+1500;}
  damage=archerVeilDamage(this.buffs,damage,now);damage=assassinSmokeDamage(this.hero,this.buffs,damage,now);damage=guardBlock(this,damage,now);damage=warriorDamageTaken(this.hero,this.buffs,damage,now,magic,source);damage=paladinDamageTaken(this.hero,this.buffs,damage,now,magic);damage=mageDamageTaken(this.hero,this.buffs,damage,now,magic);damage=cannoneerDamageTaken(this.hero,this.buffs,damage,now,periodic);const beforeDamage=this.hero.hp;this.hero.hp=Math.max(0,beforeDamage-damage);if(this.hero.hp<beforeDamage)this.scene.onHeroDamage?.(beforeDamage-this.hero.hp,source);guardResponse(this,now);if(this.hero.hp<=0){clearPaladinEffects(this.buffs);clearMageEffects(this);clearCannoneerEffects(this);delete this.hero.warriorRhythm;delete this.buffs.warriorIntercept;delete this.buffs.warriorExactAnswer;delete this.buffs.warriorLastStand;for(const m of this.monsters)cancelAur203Tactics(m);}if(damage>0){this.hero.hurtUntil=now+220;this.hero.lastHitAt=now;}this.label(this.hero.x,this.hero.y,damage?'-'+damage:'·','#ff8e82');this.onChange();return !cannonEvade;
 }
 applyEnemyAffliction(status,now,source){
  // Poison ticks no longer have an attacker object. Carry the local reduction
  // in the applied status once so ticks cannot scale it a second time.
  const scale=ordinaryForestAttackMultiplier(source?.kind,this.content);
  const applied=status?.type==='poison'&&scale!==1?{...status,damage:(status.damage||1)*scale}:status;
  applyHeroAffliction(this.hero,applied,now);
 }
 safe(){return (this.content?.towns||Object.values(TOWNS)).some(t=>t.region===this.hero.region&&distance(this.hero,t.spawn||t)<t.safeRadius)||(this.content?.portals||[]).some(p=>p.safeRadius&&distance(this.hero,p)<p.safeRadius);}
 label(x,y,text,color='#fff1a0',{size=14,offsetX=0}={}){
  const point=this.view(x,y);
  const label=this.scene.add.text(point.x+offsetX,point.y-60,text,{fontFamily:'Arial',fontSize:size+'px',fontStyle:'bold',color,stroke:'#332317',strokeThickness:3}).setOrigin(.5).setDepth(this.depth(x,y)+4);
  this.scene.tweens.add({targets:label,y:label.y-35,alpha:0,duration:600,onComplete:()=>label.destroy()});
 }
 canOccupy(m,x,y,radius=movementProfile(m.kind).collisionRadius){if(m.kind.farmCatacomb&&distance({x,y},{x:m.homeX,y:m.homeY})>leashRadius(m)+.01)return false;const world=this.scene.world,flight=!m.kind.farmCatacomb&&movementProfile(m.kind).movement==='flight',check=flight?(world?.isFlightWalkable||world?.isWalkable):world?.isWalkable;return !check||check.call(world,x,y,radius);}
 move(m,x,y,amount){
  const old={x:m.x,y:m.y},radius=movementProfile(m.kind).collisionRadius,home={x:m.homeX,y:m.homeY},limit=Math.max(leashRadius(m),distance(old,home)),camp={x:m.campX??m.homeX,y:m.campY??m.homeY},patrolling=['idle','patrol'].includes(m.behaviorState),campLimit=Math.max(m.expandedPatrol?patrolCampRadius(m):m.campRadius||90,distance(old,camp));
  const allowed=(x,y)=>this.canOccupy(m,x,y,radius)&&distance({x,y},home)<=limit+.01&&(!patrolling||(distance({x,y},camp)<=campLimit&&patrolPointAllowed(this.content,m,x,y,radius,old)));
  moveWithCollision(m,x,y,amount,blockingObstacles(this.obstacles,m.kind),radius,allowed);if(!this.canOccupy(m,m.x,m.y,radius))Object.assign(m,old);
 }
 respawnPoint(m,now){
  const home={x:m.homeX,y:m.homeY};if(m.kind.boss)return home;
  if(now<(m.nextRespawnCheck||0))return null;m.nextRespawnCheck=now+500;
  const radius=movementProfile(m.kind).collisionRadius,camp={x:m.campX??m.homeX,y:m.campY??m.homeY},campRadius=m.outdoorReinforcement?patrolCampRadius(m):m.campRadius||110;
  const free=p=>distance(p,this.hero)>=radius+44&&(p===home&&m.kind.farmCatacomb||distance(p,camp)<=campRadius)&&this.canOccupy(m,p.x,p.y,radius)&&(!m.outdoorReinforcement||p===home||patrolPointAllowed(this.content,m,p.x,p.y,radius,p))&&this.monsters.every(other=>other===m||!other.alive||distance(other,p)>=radius+movementProfile(other.kind).collisionRadius+4);
  if(free(home))return home;
  for(const spread of (m.kind.farmCatacomb?[16,26,38]:[32,56,80,104]))for(let i=0;i<12;i++){const angle=i*Math.PI/6+(m.phase||0),p={x:home.x+Math.cos(angle)*spread,y:home.y+Math.sin(angle)*spread};if(free(p))return p;}
  return null;
 }
 warnAbility(config){if(config.kind?.startsWith('stoneGiant-'))return drawStoneGiantWarning(this.scene,config);const point=this.view(config.x,config.y),colors={venom:0x91c965,frost:0x88cfff,roots:0xa6bf66,blink:0xb891ed,'aur203-guard':0x76cbe4,stun:0xffc35e},marker=this.scene.add.circle(point.x,point.y,config.radius,colors[config.kind]||0xea7750,.24).setDepth(this.depth(config.x,config.y));if(this.scene.project)marker.setScale?.(1,.5);return marker;}
 abilityEffect(config){if(config.kind?.startsWith('stoneGiant-')){drawStoneGiantWarning(this.scene,config,{impact:true});if(/quake|hammer|charge/i.test(config.kind))this.scene.cameras?.main?.shake?.(160,.003);return;}const point=this.view(config.x,config.y),ring=this.scene.add.circle(point.x,point.y,config.radius,config.kind==='blink'?0xb891ed:0xe0b17b,.25).setDepth(this.depth(config.x,config.y)+1);if(this.scene.project)ring.setScale?.(1,.5);this.scene.tweens.add({targets:ring,alpha:0,duration:350,onComplete:()=>ring.destroy()});if(config.kind==='stomp')this.scene.cameras?.main?.shake?.(130,.003);}
 shootHostile(m,shot){const angle=Math.atan2(shot.targetY-shot.y,shot.targetX-shot.x)+(shot.angleOffset||0),p={...shot,vx:Math.cos(angle)*shot.speed,vy:Math.sin(angle)*shot.speed,remaining:shot.range||600,source:m};const screen=this.view(p.x,p.y);p.renderHeight=m.kind.projectileOriginHeight||18;p.stoneBoulder=shot.visual==='stoneBoulder';p.throwDistance=Math.max(1,Math.hypot(shot.targetX-shot.x,shot.targetY-shot.y));p.originHeight=p.renderHeight;p.traveled=0;p.needle=m.kind.projectile==='needle';p.body=(p.stoneBoulder&&this.scene.textures?.exists?.('paintedEnvironment')?this.scene.add.image(screen.x,screen.y-p.renderHeight,'paintedEnvironment','rock').setOrigin(.5).setScale(.065):p.needle?this.scene.add.rectangle(screen.x,screen.y-p.renderHeight,13,2,0xe6d8a7).setRotation(projectAngle(angle)):this.scene.add.circle(screen.x,screen.y-p.renderHeight,shot.magic?6:4,shot.status?.type==='poison'?0x9ac76b:shot.magic?0xb49aeb:0xd5b98a)).setDepth(this.depth(p.x,p.y)+5);this.hostileProjectiles.push(p);return p;}
 removeHostileProjectile(p){if(!this.hostileProjectiles.includes(p))return;p.body.destroy();this.hostileProjectiles=this.hostileProjectiles.filter(q=>q!==p);}
 giantContext(m,now=this.now||0,dt=0,engaged=false){return {monster:m,hero:this.hero,participants:[this.hero],now,dt,engaged,safe:this.safe(),leashRadius:leashRadius(m),collisionRadius:movementProfile(m.kind).collisionRadius,canSee:(a,b)=>this.sight(a,b),canOccupy:(x,y,r)=>this.canOccupy(m,x,y,r),move:(x,y,amount)=>this.move(m,x,y,amount),damage:(attack,magic,status)=>{if(this.hurtHero(attack,now,magic,m)!==false)this.applyEnemyAffliction(status,now,m);},shoot:shot=>this.shootHostile(m,shot),warn:config=>this.warnAbility(config),effect:config=>this.abilityEffect(config),clearProjectile:(p,id)=>{if(p?.source===m&&p.encounterId===id)this.removeHostileProjectile(p);},clearProjectiles:(source,id)=>{for(const p of [...this.hostileProjectiles])if(p.source===source&&p.encounterId===id)this.removeHostileProjectile(p);},onPhase:p=>{m.giantPhase=p.phase;this.label(m.x,m.y,p.names[this.scene.language]||p.names.ru,'#ffd48c');}};}
 cancelGiant(m){if(m.giantEncounter)cancelStoneGiantEncounter(m,this.giantContext(m));}
 tickAbility(m,now,dt,engaged){if(m.kind.encounter==='stoneGiant')return tickStoneGiantEncounter(this.giantContext(m,now,dt,engaged));return tickMonsterAbility({monster:m,hero:this.hero,now,dt,engaged,safe:this.safe(),canSee:(a,b)=>this.sight(a,b),canOccupy:(x,y,r)=>this.canOccupy(m,x,y,r),move:(x,y,amount)=>this.move(m,x,y,amount),damage:(attack,magic,status)=>{if(this.hurtHero(attack,now,magic,m)!==false)this.applyEnemyAffliction(status,now,m);},shoot:shot=>this.shootHostile(m,shot),warn:config=>this.warnAbility(config.kind==='stomp'&&m.kind.abilityConfig?.stunOnStomp>0?{...config,kind:'stun'}:config),effect:config=>this.abilityEffect(config)});}

 // Opt-in tactics receive the same physical movement/LOS constraints as the
 // normal AI. Existing kinds return their exact original intent unchanged.
 tacticalIntent(m,now,intent){
  if(!m.kind.behaviorConfig)return intent;
  if(m.specialState||m.windup||m.giantEncounter?.attack||now<(m.rootUntil||0)||now<(m.stunUntil||0)){cancelAur203Tactics(m);return intent;}
  const radius=movementProfile(m.kind).collisionRadius;
  return updateAur203Tactics({monster:m,hero:this.hero,now,intent,safe:this.safe(),canOccupy:(x,y)=>this.canOccupy(m,x,y,radius),canTraverse:(a,b)=>this.sight(a,b,radius),warn:config=>this.warnAbility(config)});
 }
 alertPack(m,now){
  if(m.retaliationOnly||!m.kind.behaviorConfig?.pack||m.kind.behaviorConfig.pack.enabled===false)return [];
  // Only already-streamed actors are examined, never world descriptors. The
  // tactic has its own <=64 candidate / <=6 ally bounds and same-camp guard.
  const nearby=this.monsters.filter(other=>distance(m,other)<=260).sort((a,b)=>distance(m,a)-distance(m,b)).slice(0,64);
  return alertAur203Pack({monster:m,attacker:this.hero,now,nearby,safe:this.safe(),canSee:(a,b)=>this.sight(a,b)});
 }

 beginBossAttack(m,now){
  const basic=m.patterns?.length?m.patterns:['slam'],patterns=m.bossType==='world'&&m.hp/m.maxHp<.5?[...new Set([...basic,'slam','charge','volley'])]:basic,effect=patterns[(m.attackSequence||0)%patterns.length];m.attackSequence=(m.attackSequence||0)+1;
  m.lastSlam=now;m.windup={effect,x:this.hero.x,y:this.hero.y,at:now+(effect==='charge'?850:1200)};
  const point=this.view(m.windup.x,m.windup.y);
  m.warning=this.scene.add.circle(point.x,point.y,effect==='volley'?65:m.bossType==='world'?140:100,0xea5144,.3).setDepth(this.depth(m.x,m.y)+3);if(this.scene.project)m.warning.setScale?.(1,.5);
 }
 finishBossAttack(m,now){
  const center=m.windup;this.cancelWindup(m);
  markMonsterAnimationAttack(m,now,center.effect,Math.atan2(center.y-m.y,center.x-m.x));
  if(center.effect==='charge'){this.move(m,center.x,center.y,Math.min(270,distance(m,center)));if(distance(this.hero,m)<65)this.hurtHero(m.attack*1.7,now,false,m);}
  else if(center.effect==='volley'){
   const aim=Math.atan2(center.y-m.y,center.x-m.x);
   for(const offset of (m.bossType==='world'&&m.hp/m.maxHp<.5?[-.4,-.2,0,.2,.4]:[-.22,0,.22])){const angle=aim+offset,p={x:m.x,y:m.y,vx:Math.cos(angle)*230,vy:Math.sin(angle)*230,damage:m.attack,remaining:700,magic:m.kind.magic,source:m};const screen=this.view(p.x,p.y);p.body=this.scene.add.circle(screen.x,screen.y-18,7,0xf28c61).setDepth(this.depth(p.x,p.y)+5);this.hostileProjectiles.push(p);}
  }else if(distance(this.hero,center)<=(m.bossType==='world'?140:100))this.hurtHero(m.attack*2,now,false,m);
 }
 update(now,dt){
  this.now=now;this.stream?.update();this.tickEffects(now);tickHeroAfflictions(this.hero,now,(attack,magic)=>this.hurtHero(attack,now,magic,null,true));if(this.hero.hp>0)tickClassEffects(this,now);
  for(const m of this.monsters){
   const active=this.isActive(m);if(active!==m.active)this.setMonsterVisible(m,active);
   if(!active){cancelAur203Tactics(m);this.cancelWindup(m);cancelMonsterAbility(m);continue;}
   if(!m.alive){
    // Death deadlines are absolute wall timestamps in every content mode.
    // Scene clocks can pause, reset or already be advanced on reconstruction.
    const due=!m.visitKilled&&Date.now()>=m.respawnAt;
    const spawn=due?this.respawnPoint(m,now):null;
    if(!spawn){
     if(m.dyingUntil>now){
      const pose=paintMonsterAnimation(m,now,this.view(m.x,m.y),this.depth(m.x,m.y));
      animateMonsterParts(m,now,false,m.animation.profile,pose);
     }else if(m.body.visible){m.body.setVisible(false);m.shadow.setVisible(false);}
     continue;
    }
    resetMonsterAnimation(m);m.dyingUntil=0;m.hurtUntil=0;m.alive=true;m.hp=m.maxHp;m.x=spawn.x;m.y=spawn.y;m.poison=null;m.archerMark=null;m.assassinSeal=null;m.returning=false;m.catacombRangedPursuit=false;m.aggroUntil=0;m.patrolTarget=null;m.nextPatrolAt=now+1000;delete this.hero.worldState.monsters[m.key];this.setMonsterVisible(m,true);
   }
   if(this.hero.hp>0&&m.poison&&now>=m.poison.next){
    const poison=m.poison;
    if(Number.isInteger(poison.ticks)){
     if(poison.ticks>0){poison.ticks--;poison.next+=1000;this.hit(m,poison.damage,now,false,poison.magic);}
     if(poison.ticks<=0)m.poison=null;
    }else if(now<poison.until){poison.next=now+1000;this.hit(m,poison.damage,now,false,poison.magic);}
    if(!m.alive)continue;
   }
   const wasReturning=m.returning;
   const profile=movementProfile(m.kind),dist=distance(m,this.hero),visible=this.sight(m,this.hero),baseIntent=monsterIntent(m,this.hero,now,{visible,safe:this.safe(),detection:m.kind.farmCatacomb&&!m.kind.boss?Math.min(105,leashRadius(m)):Math.max(190,profile.range||0),canOccupy:(x,y)=>this.canOccupy(m,x,y)&&(!m.kind.farmCatacomb||this.sight(m,{x,y},profile.collisionRadius))&&patrolSegmentAllowed(this.content,m,x,y,profile.collisionRadius)}),intent=this.tacticalIntent(m,now,baseIntent);
   if(!wasReturning&&m.returning&&pveReturningIsProtected(this.hero.level,m.kind.level)){m.hp=m.maxHp;m.poison=null;this.persistHealth(m,now);}
   let {x:tx,y:ty,speed}=intent;const engaged=intent.engaged;
   if(engaged){this.lastCombat=now;m.lastEngagedAt=now;if(!intent.aur203Tactic&&visible&&profile.preferredDistance){if(dist<profile.preferredDistance*.65){tx=m.x+(m.x-this.hero.x);ty=m.y+(m.y-this.hero.y);speed*=.65;}else if(dist<profile.preferredDistance){tx=m.x;ty=m.y;}}}
   const controlled=now<(m.rootUntil||0)||now<(m.stunUntil||0);if(controlled){cancelMonsterAbility(m);m.abilityBlockedUntil=Math.max(m.rootUntil||0,m.stunUntil||0)+250;}
   const aimBefore=m.specialState?.target||m.giantEncounter?.attack?.aim,ax=m.x,ay=m.y;
   const ability=this.tickAbility(m,now,dt,engaged&&visible&&!intent.aur203Tactic&&(m.kind.encounter==='stoneGiant'||!controlled));
   if(ability.busy)speed=0;
   if(ability.fired){m.lastHit=now;markMonsterAnimationAttack(m,now,ability.fired,aimBefore?Math.atan2(aimBefore.y-ay,aimBefore.x-ax):null);}
   if(now<(m.rootUntil||0)||now<(m.stunUntil||0))speed=0;else if(now<(m.slowUntil||0))speed*=.45;speed=cannoneerEnemySpeed(this,m,speed,now);
   if(m.windup){if(m.returning||this.safe()||this.hero.hp<=0)this.cancelWindup(m);else if(now>=m.windup.at)this.finishBossAttack(m,now);speed=0;}
   const interval=m.hp/m.maxHp<.5?4200:6000;
   if(m.kind.boss&&m.kind.encounter!=='stoneGiant'&&!m.specialState&&!ability.fired&&!m.windup&&!m.returning&&!this.safe()&&dist<260&&now-(m.lastSlam||0)>interval&&this.hero.hp>0&&this.sight(m,this.hero)){this.beginBossAttack(m,now);speed=0;}
   const previous={x:m.x,y:m.y};
   if(speed>0&&Math.hypot(tx-m.x,ty-m.y)>(intent.patrol?8:18)){
    let target={x:tx,y:ty};
    if(engaged||m.returning)target=steeringWaypoint(m,target,now,(a,b)=>this.sight({...a,kind:m.kind},b,profile.collisionRadius),(x,y)=>this.canOccupy(m,x,y));
    m.facing=Math.atan2(target.y-m.y,target.x-m.x);this.move(m,target.x,target.y,speed*dt);
   }
   if(dt>0)for(const other of this.monsters){
    if(other===m||!other.alive||other.active===false)continue;
    const d=distance(m,other),clearance=profile.collisionRadius+movementProfile(other.kind).collisionRadius+3;
    if(d<clearance){const sign=String(m.id)<String(other.id)?1:-1,dx=d?(m.x-other.x)/d:sign,dy=d?(m.y-other.y)/d:0;this.move(m,m.x+dx*4,m.y+dy*4,Math.min(3,clearance-d));}
   }
   const travel=distance(previous,m),walking=travel>.01;
   if(profile.faceTarget&&engaged&&visible&&!walking)m.facing=Math.atan2(this.hero.y-m.y,this.hero.x-m.x);
   if(recoverLivingMonster(m,now,dt,engaged))this.persistHealth(m,now);
   if((!m.retaliationOnly||engaged)&&!intent.aur203Tactic&&!ability.busy&&!m.windup&&!controlled&&!m.returning&&!this.safe()&&dist<42&&now-m.lastHit>1500&&this.hero.hp>0&&this.sight(m,this.hero)){
    m.lastHit=now;markMonsterAnimationAttack(m,now,profile.locomotion==='quadruped'?'bite':profile.locomotion==='winged'?'dive':profile.locomotion==='heavy'?'stomp':'cleave',Math.atan2(this.hero.y-m.y,this.hero.x-m.x));this.hurtHero(m.kind.encounter==='stoneGiant'?m.attack*STONE_GIANT_RULES.contactDamageMultiplier:m.attack,now,m.kind.magic,m);
   }
   const point=this.view(m.x,m.y),depth=this.depth(m.x,m.y),elevation=profile.elevation||0;
   const pose=paintMonsterAnimation(m,now,point,depth,travel,intent.aur203Tactic);
   animateMonsterParts(m,now,m.animation.state==='run',profile,pose);
   if(m.kind.encounter==='stoneGiant'&&depth>this.depth(this.hero.x,this.hero.y)){
    const h=this.view(this.hero.x,this.hero.y);
    if(m.body.getBounds?.().contains(h.x,h.y-25))m.body.alpha=Math.min(m.body.alpha,.72);
   }
   m.hpBar.setPosition(point.x,point.y-elevation-(m.annotationHeight??(m.kind.boss?(m.kind.visualScale||1.45)*93:48))).setDepth(depth+1).setScale((m.kind.boss?2.5:1)*m.hp/m.maxHp,1);this.syncAnnotations(m);
  }
  for(const p of [...this.projectiles]){
   if(!p.target.alive||!this.monsters.includes(p.target)||this.hero.hp<=0){this.removeProjectile(p);continue;}
   const d=distance(p,p.target),step=Math.min(d,p.speed*dt),next={x:p.x+(p.target.x-p.x)/Math.max(1,d)*step,y:p.y+(p.target.y-p.y)/Math.max(1,d)*step};
   if(!this.sight(p,next,p.radius)){this.removeProjectile(p);continue;}
   if(d<=step+12){p.impact(p.target);this.removeProjectile(p);}else{Object.assign(p,next);const screen=this.view(p.x,p.y),fade=p.initialDistance?Math.min(1,Math.max(0,d-step)/p.initialDistance):0;p.body.setPosition(screen.x+(p.visualOffset?.x||0)*fade,screen.y-18+(p.visualOffset?.y||0)*fade).setDepth(this.depth(p.x,p.y)+5);}
  }
  for(const p of [...this.hostileProjectiles]){
   const next={x:p.x+p.vx*dt,y:p.y+p.vy*dt};p.remaining-=Math.hypot(p.vx*dt,p.vy*dt);
   const blocked=!this.sight(p,next,7),hit=!this.safe()&&segmentDistanceSquared(p,next,this.hero)<21**2;
   if(blocked||hit||p.remaining<=0||this.hero.hp<=0){if(hit&&!blocked){if(this.hurtHero(p.damage,now,p.magic,p.source)!==false)this.applyEnemyAffliction(p.status,now,p.source);}this.removeHostileProjectile(p);}else{Object.assign(p,next);p.traveled=(p.traveled||0)+Math.hypot(p.vx*dt,p.vy*dt);if(p.stoneBoulder){const t=Math.min(1,p.traveled/p.throwDistance);p.renderHeight=18+(p.originHeight-18)*(1-t)+Math.sin(t*Math.PI)*35;p.body.rotation=(p.body.rotation||0)+dt*3;}const screen=this.view(p.x,p.y);p.body.setPosition(screen.x,screen.y-(p.renderHeight||18)).setDepth(this.depth(p.x,p.y)+5);}
  }
  if(now-this.lastCombat>=10000&&this.hero.hp>0&&now-this.lastRegen>=1000){this.lastRegen=now;const h=this.hero,old=h.hp+h.mp;h.hp=Math.min(h.maxHp,h.hp+Math.max(1,Math.round(h.maxHp*.07)));h.mp=Math.min(h.maxMp,h.mp+Math.max(1,Math.round(h.maxMp*.04)));if(h.hp+h.mp!==old)this.onChange();}
 }
 removeProjectile(p){p.body.destroy();this.projectiles=this.projectiles.filter(x=>x!==p);}
 launch(target,impact,visualColor){
  const spec=combatSpec(this.hero.classId),pSpec=projectileSpec(spec.projectile),angle=Math.atan2(target.y-this.hero.y,target.x-this.hero.x),p={x:this.hero.x+Math.cos(angle)*25,y:this.hero.y+Math.sin(angle)*25,target,impact,speed:pSpec.speed,radius:pSpec.radius};
  if(!this.sight(this.hero,p,p.radius))return false;
  const screen=this.view(p.x,p.y),muzzle=this.scene.rig?.weaponMuzzleScreen?.();p.initialDistance=distance(p,target);p.visualOffset=muzzle?{x:muzzle.x-screen.x,y:muzzle.y-(screen.y-18)}:{x:0,y:0};const art=this.scene.add,px=screen.x+p.visualOffset.x,py=screen.y-18+p.visualOffset.y;
  const iron=spec.projectile==='cannonball';
  p.body=(iron&&art.graphics?drawIronCannonball(art.graphics(),pSpec.radius).setPosition(px,py):art.circle(px,py,pSpec.radius*(iron?CANNONBALL_VISUAL_SCALE:1),iron?CANNONBALL_IRON:(visualColor??spec.color))).setDepth(this.depth(p.x,p.y)+5);
  this.projectiles.push(p);return true;
 }
 damage(multiplier=1,guaranteed=false,now=0,magicOverride,skill=false){
  const attrs=derivedAttributes(this.hero),gear=equipmentStats(this.hero),magic=magicOverride??this.hero.classId==='mage',spec=combatSpec(this.hero.classId);
  // A held stick against a wall is not movement. Older/dev scene adapters
  // without a displacement sample retain their input-based interpretation.
  const moving=this.scene.heroMovedThisFrame??(Math.hypot(this.scene.axis?.x||0,this.scene.axis?.y||0)>.08);
  const critical=guaranteed||Math.random()<(attrs.criticalChance+(gear.criticalChance||0)+assassinCriticalBonus(this.hero,this.buffs,now,magic)+(this.buffs.focus>now?20:0)+(moving?0:archerPassiveRank(this.hero,'style')))/100;
  const usesMagicAttack=skill?this.hero.classId==='mage':magic;
  let attack=rollAttack(heroAttackRange(this.hero,usesMagicAttack,attrs,gear,spec));
  if(moving)attack*=1-(spec.movingPenalty||0);if(this.buffs.rage>now)attack*=1.35;
  return {magic,damage:calculateDamage({attack:attack*multiplier,critical,criticalDamageBonus:gear.criticalDamageBonus||0})+(critical?Math.round((usesMagicAttack?this.hero.stats.intelligence:this.hero.stats.strength)*.3):0),critical};
 }
 hit(m,amount,now,critical=false,magic=false){
  if(!m.alive||!Number.isFinite(amount)||amount<=0||m.returning&&pveReturningIsProtected(this.hero.level,m.kind.level))return false;amount=paladinDamageDealt(this.hero,this.buffs,amount,now,magic);amount=mageDamageDealt(this.hero,this.buffs,m,amount,now,magic);amount=warriorDamageDealt(this.hero,this.buffs,m,amount,now);amount=aur203IncomingDamage(m,assassinSealDamage(this.hero,m,archerMarkedDamage(this.hero,m,amount,now),now),now);amount=pveScaledHit(amount,this.hero.level,m.kind.level);this.alertPack(m,now);this.lastCombat=now;m.lastEngagedAt=now;markMonsterThreat(m,this.hero,now,{directHit:true});if(!this.selected?.alive||this.selected===m)this.select(m,now);const priorHp=m.hp;m.hp=Math.max(0,priorHp-amount);const absorbed=equipmentLifeSteal(this.hero,priorHp-m.hp,equipmentStats(this.hero).lifeSteal);if(absorbed>0){const recovered=new Intl.NumberFormat(this.scene.language||'ru',{maximumFractionDigits:2}).format(absorbed);this.label(this.hero.x,this.hero.y,'+'+recovered,'#88f39f',{size:11,offsetX:14});if(m.hp>0)this.onChange();}m.hurtUntil=now+180;this.label(m.x,m.y,'-'+amount+(critical?'!':''),critical?'#ffb45c':'#fff1a0');
  this.persistHealth(m,now);this.syncAnnotations(m);
  if(m.hp===0){
   const deathAt=m.deathAt=Date.now(),minion=this.content?.dungeon&&!this.content.farmCatacomb&&!m.kind.boss,respawnMs=m.kind.boss?(m.kind.respawnMs||30000):Math.max(ORDINARY_RESPAWN_MS,m.kind.respawnMs||ORDINARY_RESPAWN_MS);
   m.alive=false;m.visitKilled=!!minion;if(this.selected===m)this.selected=null;this.scene.onTargetLost?.(m);m.dyingUntil=now+monsterDeathDuration(m);
   const deadUntil=minion?DUNGEON_VISIT_DEAD_UNTIL:deathAt+respawnMs;m.respawnAt=deadUntil;
   this.hero.worldState.monsters[m.key]={deadUntil,killedAt:deathAt,hp:0};if(minion)recordDungeonMinionKill(this.hero,this.content,m.id,deathAt);
   cancelAur203Tactics(m);this.cancelWindup(m);this.cancelGiant(m);cancelMonsterAbility(m);this.setMonsterVisible(m,m.active);let xpAwarded=0;grantXp(this.hero,m.kind.xp*(this.content?.galaSanctum?3:1),{onAward:amount=>{xpAwarded=amount;}});recordKill(this.hero,m.type,{id:m.id,campId:m.campId,speciesId:m.kind.speciesId,region:this.hero.region,boss:m.kind.boss,bossType:m.bossType});this.hero.gold=(this.hero.gold||0)+m.kind.gold*(this.content?.viperKeep||this.content?.galaSanctum?3:1);
   const drops=rollEncounterLoot(this.hero,m.kind);drops.push(...(m.kind.farmCatacomb?rollFarmCatacombPotions(m,deathAt):rollAur203GroundConsumables(m,deathAt)),...rollRefinementScrollDrop(m,deathAt),...rollGalaKeyPartDrop(m,deathAt,this.content),...rollCraftingMaterialDrop(m,deathAt,this.content?.arena?null:(this.content?.region||this.content?.id||this.hero.region)));this.scene.onMonsterKilled?.(m,xpAwarded);const rewards=this.content?.viperKeep?viperLoot(drops,m.kind.boss):this.content?.galaSanctum?[...tripleGalaLoot(drops),...(m.kind.boss?rollGalaJewelryDrop(m,deathAt,this.content.galaTier):[])]:drops;this.scene.groundLoot?.dropMonster(m,finalizeEncounterLoot(this.hero,this.content,m,deathAt,rewards),deathAt);this.onChange();
  }
  return true;
 }
 strike(m,now,multiplier=1,critical=false,projectile=true,after=()=>{},magicOverride,visualColor,{basic=false,skill=false}={}){
  const rollAt=typeof multiplier==='function'?null:this.damage(multiplier,critical,now,magicOverride,skill),impact=target=>{if(!target.alive||!this.sight(this.hero,target)&&!projectile||target.returning&&pveReturningIsProtected(this.hero.level,target.kind.level))return;const at=this.now??now,miss=pveLevelMiss(this.hero.level,target.kind.level);if(miss>0&&Math.random()<miss){this.alertPack(target,at);this.label(target.x,target.y,'·');return;}const roll=rollAt??this.damage(multiplier(target),critical,at,magicOverride,skill);if(this.hit(target,Math.max(1,roll.damage-Math.round((target.kind[roll.magic?'magicDefense':'defense']||0)*(target.armorBreakUntil>at&&!roll.magic?.5:1)*.45)),at,roll.critical,roll.magic)===false)return;if(basic&&this.hero.classId==='cannoneer'&&this.buffs.powder>(this.now??now))for(const other of this.monsters)if(other!==target&&other.alive&&other.active!==false&&!other.returning&&distance(other,target)<55&&this.sight(target,other))this.hit(other,Math.max(1,Math.round(roll.damage*.25)),this.now??now);after(target);};
  if(projectile&&combatSpec(this.hero.classId).projectile)this.launch(m,impact,visualColor);else impact(m);
 }
 basicAttackTarget(now){const spec=combatSpec(this.hero.classId);return this.preferred(spec.range+(this.buffs.focus>now?70:0));}
 attack(now,target){
  if(isMonsterStunned(this.hero,now)||this.hero.hp<=0)return false;
  const spec=combatSpec(this.hero.classId),m=target===undefined?this.basicAttackTarget(now):target;if(!m)return false;
  const cannon=this.hero.classId==='cannoneer';
  this.select(m,now);
  // The cannoneer keeps the last player-directed facing on basic attacks.
  if(!cannon)this.scene.facing=Math.atan2(m.y-this.hero.y,m.x-this.hero.x);
  this.combo=(this.combo+1)%3;
  const moving=this.scene.heroMovedThisFrame??(Math.hypot(this.scene.axis?.x||0,this.scene.axis?.y||0)>.08);
  const handlingMiss=this.hero.level!==m.kind.level?0:cannon?cannoneerMissChance(this.hero,spec.missChance??.05,moving):spec.missChance??.05;
  if(handlingMiss>0&&Math.random()<handlingMiss&&!(this.buffs.focus>now)){this.label(m.x,m.y,'·');return true;}
  if(cannon){
   this.hero.lastComboAttack=this.scene.lastComboAttack='strike';
   const extra=Math.random()<derivedAttributes(this.hero).doubleHitChance/100;
   this.strike(m,now,1,false,true,target=>{if(extra&&target.alive)this.strike(target,this.now??now,.5,false,false);},undefined,undefined,{basic:true});
   return true;
  }
  const shield=this.hero.classId==='paladin'&&this.combo===0;this.scene.lastComboAttack=shield?'shield':this.combo===0?'finisher':'strike';this.hero.lastComboAttack=this.scene.lastComboAttack;
  this.strike(m,now,shield?paladinShieldSwing(this.hero):warriorThirdHit(this.hero,this.combo===0),false,true,t=>{if(shield&&t.alive){t.stunUntil=(this.now??now)+900;this.label(t.x,t.y,'◇','#e6edff');}});
  if(Math.random()<derivedAttributes(this.hero).doubleHitChance/100)this.strike(m,now,.5);return true;
 }
 persistCooldowns(now=this.scene.playNow||0){for(const m of this.monsters)this.persistHealth(m,now);this.hero.combatCooldowns=Object.fromEntries([...this.cooldowns].map(([id,ready])=>[id,Date.now()+Math.max(0,ready-now)]));}
 skillRemaining(id,now){return Math.max(0,((this.cooldowns.get(id)||0)-now)/1000);}
 useSkill(id,now){
  if(isMonsterStunned(this.hero,now))return {ok:false,reason:'stun'};
  const cast=prepareSkill(this.hero,id,now,this.cooldowns);if(!cast.ok)return cast;
  const {effect,multiplier,duration}=cast,warrior=this.hero.classId==='warrior',paladin=this.hero.classId==='paladin',mage=this.hero.classId==='mage',cannon=this.hero.classId==='cannoneer',range=(cannon?CANNONEER_SKILL_RANGES[effect]:undefined)??MAGE_SKILL_RANGES[effect]??PALADIN_SKILL_RANGES[effect]??WARRIOR_SKILL_RANGES[effect]??ASSASSIN_SKILL_RANGES[effect]??(effect==='dash'?240:Math.max(combatSpec(this.hero.classId).range,140)),noTarget=['guard','rage','focus','heal','aura','evade','veil'].includes(effect)||assassinSelfEffects.has(effect)||warriorSelfEffects.has(effect)||paladinSelfEffects.has(effect)||mageSelfEffects.has(effect)||(cannon&&cannoneerSelfEffects.has(effect)),preferred=noTarget?null:this.preferred(range);
  const target=preferred?.returning&&(cannon||['assassin','warrior','paladin','mage'].includes(cast.skill.expansionFamily))?nearestTarget(this.hero,this.monsters.filter(m=>!m.returning&&this.canFight(m)),range):preferred;
  if(!noTarget&&!target&&!warriorAimedWithoutTarget.has(effect)&&!paladinAimedWithoutTarget.has(effect)&&!mageAimedWithoutTarget.has(effect)&&!(cannon&&cannoneerAimedWithoutTarget.has(effect)))return {ok:false,reason:'target'};if((effect==='heal'&&this.hero.hp>=this.hero.maxHp)||(['warriorSecondWind','paladinBeacon','mageRenewal'].includes(effect)&&this.hero.mp>=this.hero.maxMp))return {ok:false,reason:'full'};
  if(target&&!noTarget)this.select(target,now);commitSkill(this.hero,cast,now,this.cooldowns);this.hero.castAnimation={startedAt:now,until:now+(warrior?(WARRIOR_CAST_DURATIONS[id]??780):paladin?(PALADIN_CAST_DURATIONS[id]??780):mage?(MAGE_CAST_DURATIONS[id]??(cast.skill.expansion?780:650)):cannon?(CANNONEER_CAST_DURATIONS[id]??780):650),index:cast.skill.index%3};if(['archer','assassin','warrior','paladin','mage','cannoneer'].includes(this.hero.classId)){this.hero.castAnimation.skillId=id;this.hero.castAnimation.facing=target&&!noTarget?Math.atan2(target.y-this.hero.y,target.x-this.hero.x):this.scene.facing;}
  if(['archer','warrior','paladin','mage','cannoneer'].includes(this.hero.classId)){
   const pending=this.hero.castAnimation;
   this.scene.rig?.update?.(0,this.scene.axis||{x:0,y:0},{active:true,special:true,progress:0,index:pending.index,skillId:id,cycleId:now},projectAngle(pending.facing||0),0);
  }this.hero.combatCooldowns??={};this.hero.combatCooldowns[id]=Date.now()+cast.skill.cooldown*1000;this.lastCombat=now;
  const classId=this.hero.classId;
  if(cannon){
   const facing=this.hero.castAnimation.facing??0;
   if(target)this.scene.facing=facing;
   castCannoneerSkill(this,cast,target,now,facing);this.onChange();return {ok:true};
  }
  if(cast.skill.expansion){
   if(mage){
    const facing=this.hero.castAnimation.facing??0;
    if(target)this.scene.facing=facing;
    castMageExpansion(this,cast,target,now,facing);this.onChange();return {ok:true};
   }
   if(paladin){
    const facing=this.hero.castAnimation.facing??0;
    if(target)this.scene.facing=facing;
    castPaladinExpansion(this,cast,target,now,facing);this.onChange();return {ok:true};
   }
   if(warrior){
    const facing=this.hero.castAnimation.facing??0;
    if(target)this.scene.facing=facing;
    castWarriorExpansion(this,cast,target,now,facing);this.onChange();return {ok:true};
   }
   const retreat=amount=>{
    const angle=this.scene.facing+Math.PI,h=this.hero;
    const valid=(x,y)=>!this.scene.world?.isWalkable||this.scene.world.isWalkable(x,y,12);
    moveWithCollision(h,h.x+Math.cos(angle)*amount,h.y+Math.sin(angle)*amount,amount,this.obstacles,12,valid);
   };
   if(classId==='assassin')castAssassinExpansion(this,cast,target,now,retreat);else castArcherExpansion(this,cast,target,now,range,retreat);
   this.onChange();return {ok:true};
  }
  if(effect==='root'&&classId==='archer'){placeTrap(this,cast,target,now);this.onChange();return {ok:true};}
  if(effect==='backstab'){const facing=target.facing??Math.atan2(this.hero.y-target.y,this.hero.x-target.x),point={x:target.x-Math.cos(facing)*35,y:target.y-Math.sin(facing)*35};moveWithCollision(this.hero,point.x,point.y,distance(this.hero,point),this.obstacles,12,(x,y)=>!this.scene.world?.isWalkable||this.scene.world.isWalkable(x,y,12));}
  if(effect==='meteor'){
   const point={x:target.x,y:target.y},radius=145,screen=this.view(point.x,point.y),warning=this.scene.add.circle(screen.x,screen.y,radius,combatSpec(classId).color,.12).setDepth(this.depth(point.x,point.y));if(this.scene.project)warning.setScale?.(1,.5);
   this.scene.tweens.add({targets:warning,alpha:0,duration:900,onComplete:()=>warning.destroy()});this.schedule(now+900,()=>this.blast(point.x,point.y,radius,multiplier,this.now,m=>{if(classId==='mage')m.poison={damage:skillDamageTick(this.hero,multiplier*.12),magic:true,next:this.now+1000,until:this.now+3000};else m.stunUntil=this.now+800;}));this.onChange();return {ok:true};
  }
  if(effect==='area'&&classId==='archer'){
   const point={x:target.x,y:target.y};for(let i=0;i<4;i++)this.schedule(now+i*350,()=>this.blast(point.x,point.y,120,multiplier*.35,this.now));this.onChange();return {ok:true};
  }
  if(effect==='area'&&classId==='warrior'){
   for(let i=0;i<3;i++)this.schedule(now+i*250,()=>this.blast(this.hero.x,this.hero.y,125,multiplier*.45,this.now));this.onChange();return {ok:true};
  }
  if(noTarget){if(effect==='heal'){const before=this.hero.hp;this.hero.hp=Math.min(this.hero.maxHp,this.hero.hp+paladinHealing(this.hero,this.hero.maxHp*(.2+cast.rank*.04)));this.label(this.hero.x,this.hero.y,'+'+(this.hero.hp-before),'#9ff1ad');}else{this.buffs[effect]=now+duration;if(effect==='guard'){this.buffs.guardRank=cast.rank;this.buffs.guardPower=multiplier;this.buffs.guardCharges=1+Math.floor(cast.rank/2);}if(effect==='aura'){this.buffs.auraRank=cast.rank;this.buffs.auraPower=multiplier;this.lastAuraAt=now;}if(effect==='guard'&&classId==='mage')this.buffs.iceWard=Math.round(this.hero.maxHp*(.2+cast.rank*.05));this.label(this.hero.x,this.hero.y,cast.skill.name,'#9fcfff');}}
  else{
   this.scene.facing=Math.atan2(target.y-this.hero.y,target.x-this.hero.x);if(effect==='dash'){const destination=clearDashPosition(this.hero,target,this.obstacles);moveWithCollision(this.hero,destination.x,destination.y,distance(this.hero,destination),this.obstacles,12,(x,y)=>!this.scene.world?.isWalkable||this.scene.world.isWalkable(x,y,12));}
   const area=['area','meteor','cone','judgment'].includes(effect),visible=this.monsters.filter(m=>m.alive&&m.active!==false&&this.sight(this.hero,m)),targets=effect==='cone'?visible.filter(m=>distance(m,this.hero)<=range&&Math.abs(Math.atan2(Math.sin(Math.atan2(m.y-this.hero.y,m.x-this.hero.x)-this.scene.facing),Math.cos(Math.atan2(m.y-this.hero.y,m.x-this.hero.x)-this.scene.facing)))<.6):area?visible.filter(m=>distance(m,target)<(effect==='meteor'?150:110)):effect==='volley'?visible.filter(m=>distance(m,this.hero)<=range).slice(0,3):[target];
   for(const m of targets)this.strike(m,now,multiplier*(effect==='execute'&&m.hp/m.maxHp<.35?2:1),['precise','backstab','execute'].includes(effect),true,t=>{if(effect==='strike'&&classId==='warrior')t.armorBreakUntil=(this.now??now)+duration;if(effect==='execute'&&classId==='assassin'&&t.poison){const bonus=(t.poison.ticks??Math.ceil(Math.max(0,t.poison.until-(this.now??now))/1000))*t.poison.damage;t.poison=null;if(bonus)this.hit(t,bonus,this.now??now,true);}if(effect==='root')t.rootUntil=now+duration;if(effect==='slow')t.slowUntil=now+duration;if(effect==='poison'||effect==='burn')t.poison={damage:skillDamageTick(this.hero,multiplier*.12),magic:effect==='burn',next:(this.now??now)+1000,until:(this.now??now)+duration};if(effect==='judgment'){this.hero.hp=Math.min(this.hero.maxHp,this.hero.hp+cast.rank*8);this.onChange();}if(effect==='holy'){this.hero.hp=Math.min(this.hero.maxHp,this.hero.hp+cast.rank*4);this.onChange();}},classId==='paladin'&&['holy','judgment'].includes(effect)?true:undefined,undefined,{skill:true});
   if(area){const screen=this.view(target.x,target.y),ring=this.scene.add.circle(screen.x,screen.y,100,combatSpec(this.hero.classId).color,.18).setDepth(this.depth(target.x,target.y));if(this.scene.project)ring.setScale?.(1,.5);this.scene.tweens.add({targets:ring,alpha:0,scaleX:1.5,scaleY:this.scene.project?.75:1.5,duration:400,onComplete:()=>ring.destroy()});}
  }
  this.onChange();return {ok:true};
 }
 destroy(){delete this.hero.warriorRhythm;clearMageEffects(this);clearCannoneerEffects(this);clearClassEffects(this);this.pendingEffects=[];if(this.stream)this.stream.destroy();else for(const m of [...this.monsters])this.removeMonster(m);for(const p of [...this.projectiles])this.removeProjectile(p);for(const p of this.hostileProjectiles)p.body.destroy();this.hostileProjectiles=[];}
}
