import {activeGroundPassages} from './mapPresentation.js';
import {cancelMonsterStun} from '../combat/monsterStun.js';
import {TerrainEffects} from './terrainEffects.js';
import {regionRoads,worldWalkable} from './chunkGeometry.js';
import {recoverPosition} from './recoverPosition.js';
import {getRegionContent} from './regionContent.js';
import {REGIONS} from './worldData.js';
import {ChunkWorld} from './ChunkWorld.js';
import {screenDirection} from './projection.js';
import {moveHeroWithObstacleSlide} from './heroTreeSlide.js';
import {projectSurface,unprojectSurface,surfaceDepth} from './surface.js';
import {MonsterSystem} from '../monsters/MonsterSystem.js';
import {respawnAtTown} from './towns.js';
import {GALA_SANCTUM} from '../dungeons/galaSanctum.js';
import {VIPER_KEEP} from '../dungeons/viperKeep.js';
import {DUNGEONS,dungeonContentForHero,enterDungeon,leaveDungeon,recordDungeonBossKill} from '../dungeons/dungeonSystem.js';
import {CATACOMB_ENTRANCES,catacombDefinition,enterCatacomb,isCatacombVisit,leaveCatacomb,openCatacombQuickExit,restoredCatacombContent,useCatacombAction} from '../dungeons/catacombSystem.js';
import {generateArenaContent} from './arena.js';
import {recordEvent} from '../quests/quests.js';
import {commitNpcTravel} from './npcTravel.js';
import {commitReturnScroll} from './returnScrollTravel.js';
import {GatheringSystem} from './GatheringSystem.js';
const validReturn=p=>p&&Object.hasOwn(REGIONS,p.region)&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=20&&p.y>=20&&p.x<=REGIONS[p.region].width-20&&p.y<=REGIONS[p.region].height-20;
const names={ru:{travel:'Перейти',exit:'Выход'},en:{travel:'Travel',exit:'Exit'},es:{travel:'Viajar',exit:'Salir'}};
export class WorldRuntime{
 constructor(scene){this.scene=scene;this.terrainEffects=new TerrainEffects(scene);this.button=document.createElement('button');this.button.className='world-travel';this.button.hidden=true;this.button.onclick=()=>scene.withWorldLoading(this.portal?.toRegion,()=>this.travel());document.body.append(this.button);this.load();this.gathering=new GatheringSystem(scene,this);}
 load(destination,provided){
  const s=this.scene,h=s.hero;cancelMonsterStun(h);this.gathering?.clear();s.clearTarget?.();s.groundLoot?.clearVisuals();s.exitPortal?.clear();if(destination)Object.assign(h,destination);
  if(s.monsters?.hero===h)s.monsters.persistCooldowns?.(s.playNow);this.chunkWorld?.destroy();s.monsters?.destroy();s.closePanels?.();
  const inside=provided||(h.region==='arena'?generateArenaContent(h):(isCatacombVisit(h.dungeonSession)?restoredCatacombContent(h):dungeonContentForHero(h)));if(!inside&&h.dungeonSession){h.dungeonSession=null;h.returnLocation=null;}if(!inside&&!Object.hasOwn(REGIONS,h.region)){h.region='forest';h.x=1030;h.y=1140;h.dungeonSession=null;}
  this.terrainEffects.reset();this.content=inside?{...inside}: {...getRegionContent(h.region),dungeons:[...DUNGEONS,VIPER_KEEP,GALA_SANCTUM].filter(d=>d.region===h.region),catacombEntrances:CATACOMB_ENTRANCES.filter(d=>d.region===h.region)};
  if(this.content.arena){h.dungeonSession=null;const back=validReturn(h.returnLocation)?h.returnLocation:{region:'forest',x:2280,y:1220};this.content.portals=[{id:'arena-exit',...this.content.exit,toRegion:back.region,toX:back.x,toY:back.y,names:{ru:'Выход с арены',en:'Leave arena',es:'Salir de la arena'}}];}
  else if(h.region==='forest')this.content.portals=[...this.content.portals,{id:'arena-entry',x:2280,y:1140,toRegion:'arena',toX:250,toY:600,names:{ru:'Круг испытаний',en:'Circle of trials',es:'Círculo de pruebas'}}];
  if(this.content.farmCatacomb){
   const f=this.content.floor,title=this.content.names;
   this.content.names={ru:title.ru+' · Этаж '+f,en:title.en+' · Floor '+f,es:title.es+' · Piso '+f};
  }
  if(this.content.exit)this.content.exit={...this.content.exit,id:'exit',names:{ru:'Выход',en:'Exit',es:'Salida'}};
  this.content.portals=this.content.portals.map(p=>p.names?p:{...p,names:Object.fromEntries(['ru','en','es'].map(lang=>[lang,REGIONS[p.toRegion]?.names?.[lang]||p.toRegion]))});s.regionContent=this.content;
  const c=this.content;c.terrainRoads=regionRoads(c);s.project=(x,y)=>projectSurface(x,y,c);s.unproject=(x,y)=>unprojectSurface(x,y,c);s.depthAt=(x,y)=>surfaceDepth(c,x,y);
  h.x=Math.max(20,Math.min(c.width-20,h.x));h.y=Math.max(20,Math.min(c.height-20,h.y));
  this.chunkWorld=new ChunkWorld(s,c);
  this.chunkWorld.update(h,undefined,true);
  if(!this.isWalkable(h.x,h.y)){
   const spawn=c.entry||c.spawn||{x:1030,y:1140},origin={x:h.x,y:h.y};
   const recovered=recoverPosition(origin,(x,y)=>Math.hypot(x-origin.x,y-origin.y)<=420?this.isWalkable(x,y):worldWalkable(c,x,y),spawn);
   h.x=recovered.x;h.y=recovered.y;
  }
  const p=s.project(h.x,h.y);s.body.setPosition(p.x,p.y);s.cameras.main.setBounds(0,0,(c.width+c.height)*Math.SQRT1_2,(c.width+c.height)*Math.SQRT1_2/2);s.cameras.main.centerOn(p.x,p.y);
  this.chunkWorld.update(h,undefined,true);s.obstacles=this.chunkWorld.obstacles;
  h.discoveredRegions??=[];if(!h.discoveredRegions.includes(h.region))h.discoveredRegions.push(h.region);
  s.monsters=new MonsterSystem(s,h,()=>{s.refreshHud();s.save();},c);
  s.attackCycle&&(s.attackCycle.startedAt=-Infinity);s.controls?.reset();s.refreshHud();s.battleHud?.update();s.mapPanel?.close();s.save();
 }
 tickTerrain(dt){this.terrainEffects.update(dt,this.content.terrainRoads);}
 update(flush=false){const s=this.scene;this.chunkWorld.update(s.hero,s.cameras.main,flush);s.obstacles=this.chunkWorld.obstacles;this.gathering?.update();this.portal=activeGroundPassages(this.content).find(p=>Math.hypot(p.x-s.hero.x,p.y-s.hero.y)<140);this.button.hidden=!this.portal||s.panelsOpen();if(this.portal){const t=names[s.language]||names.ru;this.button.textContent=t.travel+' · '+(this.portal.names?.[s.language]||REGIONS[this.portal.toRegion]?.names?.[s.language]||this.portal.toRegion);}}
 npcResidents(){return this.chunkWorld.npcResidents();}
 occludes(target){return this.chunkWorld.occludes(target);}
 isFlightWalkable(x,y,r=12){return this.chunkWorld.isFlightWalkable(x,y,r);}
 isWalkable(x,y,r=12){return this.chunkWorld.isWalkable(x,y,r);}
 move(axis,speed,dt){const dir=screenDirection(axis.x,axis.y),h=this.scene.hero,dx=dir.x*speed*dt,dy=dir.y*speed*dt;moveHeroWithObstacleSlide(h,dx,dy,(x,y,r)=>this.isWalkable(x,y,r),this.chunkWorld.obstacles);return Math.atan2(dir.y,dir.x);}
 travel(){const p=activeGroundPassages(this.content).find(p=>p.id===this.portal?.id);if(!p||this.scene.panelsOpen()||this.scene.hero.hp<=0||Math.hypot(p.x-this.scene.hero.x,p.y-this.scene.hero.y)>=140)return false;if(p.toRegion==='arena')this.scene.hero.returnLocation={region:this.scene.hero.region,x:p.x,y:p.y+80};else if(this.content.arena)this.scene.hero.returnLocation=null;this.load({region:p.toRegion,x:p.toX,y:p.toY});return true;}
 travelFromNpc(npcId,receiverId){
  const s=this.scene,h=s.hero;s.monsters?.persistCooldowns?.(s.playNow);
  const stagedLoad=()=>{const save=s.save;s.save=()=>true;try{this.load();}finally{s.save=save;}};
  const occupied=r=>r.region===h.region&&(s.monsters?.monsters||[]).some(m=>m.alive&&m.hp>0&&Math.hypot(m.x-r.x,m.y-r.y)<54);
  const result=commitNpcTravel(h,npcId,receiverId,()=>s.save(),{occupied,transition:stagedLoad,rollbackTransition:stagedLoad});
  if(!result.ok){s.controls?.reset();s.questTracker?.update(true);}
  return result;
 }
 useReturnScroll(index){
  const s=this.scene,h=s.hero,now=s.playNow;
  const inCombat=Number.isFinite(h.lastHitAt)&&now-h.lastHitAt>=0&&now-h.lastHitAt<4000
    ||(s.monsters?.monsters||[]).some(m=>m.active!==false&&s.monsters.isCombatHot(m,now));
  const stagedLoad=()=>{const save=s.save;s.save=()=>true;try{this.load();}finally{s.save=save;}};
  const occupied=p=>p.region===h.region&&(s.monsters?.monsters||[]).some(m=>m.alive&&m.hp>0&&Math.hypot(m.x-p.x,m.y-p.y)<44);
  s.monsters?.persistCooldowns?.(now);
  const result=commitReturnScroll(h,index,()=>s.save(),{inCombat,occupied,transition:stagedLoad,rollbackTransition:stagedLoad});
  if(!result.ok){s.controls?.reset();s.questTracker?.update(true);}
  return result;
 }
 enterDungeon(id,difficulty){const result=catacombDefinition(id)?enterCatacomb(this.scene.hero,id):enterDungeon(this.scene.hero,id,difficulty,Date.now(),id===GALA_SANCTUM.id?()=>this.scene.save():undefined);if(result.ok)this.load(result.destination,result.content);return result;}
 useCatacombAction(direction){const result=useCatacombAction(this.scene.hero,this.content,direction);if(result.ok)this.load(result.destination,result.content);return result;}
 leaveDungeon(){const h=this.scene.hero,result=isCatacombVisit(h.dungeonSession)?leaveCatacomb(h):leaveDungeon(h);if(result.ok)this.load(result.destination);return result;}
 onKill(m){const h=this.scene.hero,session=h.dungeonSession;if(!session||!m.kind?.boss)return;if(this.content.farmCatacomb){openCatacombQuickExit(h,this.content,m);return;}const at=m.deathAt??Date.now(),result=recordDungeonBossKill(h,session.dungeonId,session.difficulty,m.id,at,{deathRecordedAt:at});if(result.completed)recordEvent(h,'dungeon',{id:session.dungeonId,region:this.content.region,difficulty:session.difficulty});if(result.xpAwarded)this.scene.onDungeonAward?.(this.content,result.xpAwarded);}
 respawn(){const h=this.scene.hero;cancelMonsterStun(h);if(this.content.arena){const back=validReturn(h.returnLocation)?h.returnLocation:{region:'forest',x:2280,y:1220};Object.assign(h,back);h.returnLocation=null;respawnAtTown(h);this.load();}else if(h.dungeonSession){this.leaveDungeon();h.hp=Math.round(h.maxHp*.4);h.mp=Math.round(h.maxMp*.4);}else{respawnAtTown(h);this.load();}this.scene.controls?.reset();}
 get diagnostics(){return {...this.chunkWorld.diagnostics,...this.scene.monsters?.diagnostics,region:this.content.id};}
 destroy(){this.gathering?.destroy();this.chunkWorld.destroy();this.button.remove();}
}
