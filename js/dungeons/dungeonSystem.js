import {GALA_SANCTUM,GALA_MODES,galaKeyCount,useGalaPass} from './galaSanctum.js';
import {VIPER_KEEP,VIPER_MODES,consumeViperRun,viperRunsLeft} from './viperKeep.js';
import {DUNGEONS,DIFFICULTIES,dungeonDefinition,createDungeonContent} from './dungeonData.js';
import {grantXp} from '../systems/progression.js';
import {beginDungeonVisit,clearDungeonMinionStates,newDungeonVisit,dungeonBossReadyAt,recordDungeonVisitBossKill,restoredDungeonContent} from './dungeonSession.js';
export {ensureDungeonVisit,dungeonMonsterState,recordDungeonMinionKill,dungeonExitPortalState,DUNGEON_VISIT_DEAD_UNTIL} from './dungeonSession.js';
export {DUNGEONS,DIFFICULTIES,dungeonDefinition,createDungeonContent};
export const DUNGEON_RESPAWN_MS=3600000;
const outsideEntrance=d=>d.returnLocation?{...d.returnLocation}:{region:d.region,x:d.x,y:d.y+80};
export function canEnterDungeon(hero,id,difficulty='easy',now=Date.now()){
 const d=dungeonDefinition(id);if(!d||!Object.hasOwn(DIFFICULTIES,difficulty))return {ok:false,reason:'invalid'};
 if(!hero||hero.hp<=0)return {ok:false,reason:'dead'};
 if(hero.dungeonSession)return {ok:false,reason:'inside'};
 const daily=d===VIPER_KEEP,pass=d===GALA_SANCTUM,requiredLevel=pass?1:daily?VIPER_MODES[difficulty].level:d.level;
 if(hero.level<requiredLevel)return {ok:false,reason:'level',requiredLevel};
 if(hero.region!==d.region||Math.hypot(hero.x-d.x,hero.y-d.y)>(d.radius||160))return {ok:false,reason:'distance'};
 if(pass&&!galaKeyCount(hero,GALA_MODES[difficulty].key))return {ok:false,reason:'key'};
 if(daily&&!viperRunsLeft(hero,now))return {ok:false,reason:'daily'};
 return {ok:true};
}
export function enterDungeon(hero,id,difficulty='easy',now=Date.now(),persist){
 const checked=canEnterDungeon(hero,id,difficulty,now);if(!checked.ok)return checked;
 const d=dungeonDefinition(id),content=createDungeonContent(id,difficulty),returnLocation=outsideEntrance(d);
 if(d===GALA_SANCTUM){
  const next=useGalaPass(hero,GALA_MODES[difficulty].key);
  if(!next)return {ok:false,reason:'key'};
  const previous={inventory:hero.inventory,dungeonSession:hero.dungeonSession,returnLocation:hero.returnLocation,x:hero.x,y:hero.y,region:hero.region};
  const records=hero.worldState?.monsters,removed=new Map();
  if(records)for(const m of [...content.camps.flatMap(c=>c.spawns),...content.bosses]){
   const key=content.id+':'+m.id;if(Object.hasOwn(records,key)){removed.set(key,records[key]);delete records[key];}
  }
  const destination={region:content.id,...content.entry};
  hero.inventory=next;
  hero.dungeonSession=newDungeonVisit(content,returnLocation);hero.returnLocation={...returnLocation};
  if(typeof persist==='function'){
   Object.assign(hero,destination);
   let committed=false;try{committed=persist()===true;}catch{}
   if(!committed){Object.assign(hero,previous);for(const [key,value]of removed)records[key]=value;return {ok:false,reason:'storage'};}
  }
  return {ok:true,content,destination};
 }
 if(d===VIPER_KEEP){
  if(!consumeViperRun(hero,now))return {ok:false,reason:'daily'};
  clearDungeonMinionStates(hero,content);
  for(const boss of content.bosses)delete hero.worldState?.monsters?.[content.id+':'+boss.id];
  hero.dungeonSession=newDungeonVisit(content,returnLocation);
 }else hero.dungeonSession=beginDungeonVisit(hero,content,returnLocation,now);
 hero.returnLocation={...returnLocation};
 return {ok:true,content,destination:{region:content.id,...content.entry}};
}
export function leaveDungeon(hero){
 const session=hero?.dungeonSession,d=dungeonDefinition(session?.dungeonId);if(!d)return {ok:false,reason:'outside'};
 // Old saves may still contain the former roadside return point. Resolve
 // the exit by stable dungeon ID, just like a newly opened visit.
 const destination=outsideEntrance(d);
 hero.dungeonSession=null;hero.returnLocation=null;return {ok:true,destination};
}
export function recordDungeonBossKill(hero,id,difficulty,bossId,now=Date.now(),{deathRecordedAt}={}){
 const d=dungeonDefinition(id);if(!d||!Object.hasOwn(DIFFICULTIES,difficulty)||!Number.isFinite(now)||now<0)return {ok:false,reason:'invalid'};
 const content=createDungeonContent(id,difficulty);if(!content.bosses.some(b=>b.id===bossId))return {ok:false,reason:'boss'};
 if(d===VIPER_KEEP||d===GALA_SANCTUM){
  if(hero.region!==content.id||hero.dungeonSession?.dungeonId!==id||hero.dungeonSession?.difficulty!==difficulty)return {ok:false,reason:'outside'};
  const previous=hero.dungeonSession.completed;
  if(previous)return {ok:false,reason:'duplicate'};
  const session=recordDungeonVisitBossKill(hero,content,bossId);
  if(!session?.completed)return {ok:false,reason:'invalid'};
  let xpAwarded=0;
  grantXp(hero,d===GALA_SANCTUM?GALA_MODES[difficulty].xp*13*3:VIPER_MODES[difficulty].xp*15,{onAward:amount=>{xpAwarded=amount;}});
  return {ok:true,completed:true,visitCompleted:true,rewarded:true,xpAwarded};
 }
 const key=id+':'+difficulty;hero.dungeonProgress??={};const old=hero.dungeonProgress[key];
 const validIds=new Set(content.bosses.map(b=>b.id)),oldKilled=Array.isArray(old?.killed)?[...new Set(old.killed.filter(id=>validIds.has(id)))]:[];
 if(dungeonBossReadyAt(hero,content,bossId,{deathRecordedAt:deathRecordedAt===now?deathRecordedAt:undefined})>now)return {ok:false,reason:'cooldown'};
 const inCycle=old&&Number.isFinite(old.readyAt)&&old.readyAt>now,completeBefore=content.bosses.every(b=>oldKilled.includes(b.id)),progress=inCycle?{killed:oldKilled,readyAt:old.readyAt,completed:completeBefore,rewarded:old.rewarded===true&&completeBefore}:{killed:[],readyAt:now+DUNGEON_RESPAWN_MS,completed:false,rewarded:false};
 if(progress.killed.includes(bossId))return {ok:false,reason:'duplicate'};
 // Preserve every boss's exact hour timer, including when an earlier boss's
 // shared cycle timestamp expires. Re-entry never clears these records.
 progress.bossReadyAt=Object.fromEntries(content.bosses.map(b=>[b.id,dungeonBossReadyAt(hero,content,b.id)]));
 progress.bossReadyAt[bossId]=now+DUNGEON_RESPAWN_MS;
 progress.killed.push(bossId);progress.completed=content.bosses.every(b=>progress.killed.includes(b.id));
 hero.worldState??={monsters:{}};hero.worldState.monsters??={};hero.worldState.monsters[content.id+':'+bossId]={deadUntil:now+DUNGEON_RESPAWN_MS,killedAt:now,hp:0};
 let rewarded=false,xpAwarded=0;
 if(progress.completed&&!progress.rewarded){const multiplier=DIFFICULTIES[difficulty].multiplier;hero.gold=(hero.gold||0)+Math.round((80+d.level*12)*multiplier);grantXp(hero,Math.round((120+d.level*22)*multiplier),{onAward:amount=>{xpAwarded=amount;}});progress.rewarded=true;progress.completedAt=now;rewarded=true;}
 hero.dungeonProgress[key]=progress;const session=recordDungeonVisitBossKill(hero,content,bossId,{completionBosses:progress.completed?progress.killed:undefined});return {ok:true,completed:progress.completed,visitCompleted:session?.completed===true,rewarded,xpAwarded,readyAt:progress.readyAt};
}
export function dungeonContentForHero(hero){
 return restoredDungeonContent(hero);
}
