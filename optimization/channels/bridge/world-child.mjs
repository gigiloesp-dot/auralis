import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
if(process.env.AURALIS_HANDOFF_LAB!=='1'||!process.send) throw Error('This child requires isolated lab IPC');
const root=pathToFileURL(resolve(process.argv[2])+'/');
const load=f=>import(new URL(f,root));
const [{createFieldCombat},{createPresence},{createFieldClock},{makeFieldReward},{applyFieldProgress},{monsterKillXp}]=await Promise.all([
 load('server/fieldCombat.mjs'),load('server/presence.mjs'),load('server/fieldClock.mjs'),load('server/fieldRewards.mjs'),load('game/js/systems/fieldProgress.js'),load('game/js/systems/progression.js'),
]);
const actors=new Map(), byIdentity=new Map();
const world=createPresence({authority:true});
const entries=[];
function append(actor,r){
 if(!actor||!actor.active)return;
 if(entries.length>=512)throw Error('World receipt backlog');
 // Pause time and actor state are derived from the same authoritative receipts.
 applyFieldProgress(actor.hero,[r]);
 entries.push({actor:actor.key,epoch:actor.epoch,receipt:r});
}
const field=createFieldCombat({
 enableAbilities:true,authoredBasics:true,
 events:{
  receipt(p,r){const a=byIdentity.get(p.account);if(a&&(r.damage>0||r.deltaHp<0))a.lastDamage=Date.now();append(a,r);},
  kill(p,kill,hero){
   const r=makeFieldReward({id:kill.receipt,at:kill.at,kill,area:kill.area,hero});
   append(byIdentity.get(p.account),{...r,xp:monsterKillXp(r.xp,r.pkMonsterLevel,hero.level,0)});
  },
  relocate(p,point){world.applySkillPose(p.account,p.slot,p.visit,null,point);},
 },
});
const clock=createFieldClock({
 visits:()=>world.simulationVisits(),frame:p=>byIdentity.get(p.account)?.hero,
 eligible:p=>byIdentity.get(p.account)?.active===true,failed:()=>false,onError:e=>{throw e;},
 prepare(p,h){
  field.tickAfflictions(p.account,p.slot,h,r=>append(byIdentity.get(p.account),r));
  field.updateSimulationActor(p,h);
  world.applyPvpState(p.account,p.slot,p.visit,h.hp,h.pkRating,h.pkOrangeUntil);
  return {...p,hp:h.hp,combatant:h,content:field.simulationArea(h,p.account,p.slot)};
 },
 tickSkills(area,time,players){field.advanceSkills(area,time,players);},
 tickMonsters(area,players){field.advanceMonsters(area,players.map(p=>({...p,hp:p.combatant.hp})),true);},
});
clock.start();

const fail=reason=>({ok:false,reason});
const receiptList=a=>entries.filter(r=>r.actor===a.key&&r.epoch===a.epoch).map(r=>r.receipt);
const identity=a=>({key:a.key,epoch:a.epoch,slot:a.slot});
function route(m){
 switch(m.type){
  case 'activate':{
   const previous=actors.get(m.key);
   if(previous)return previous.epoch===m.epoch&&previous.slot===m.slot?{ok:true,replayed:true}:fail('alreadyBound');
   const a={key:m.key,epoch:m.epoch,account:{username:m.key},slot:m.slot,hero:m.hero,active:true,visit:null,lastDamage:-Infinity};
   actors.set(a.key,a);byIdentity.set(a.account,a);return {ok:true};
  }
  case 'drain':{
   const output=new Map();
   for(const event of entries){
    const actor=actors.get(event.actor);
    if(!actor||!actor.active||actor.epoch!==event.epoch)continue;
    let group=output.get(actor.key);
    if(!group){group={...identity(actor),receipts:[]};output.set(actor.key,group);}
    group.receipts.push(event.receipt);
   }
   return {ok:true,groups:[...output.values()]};
  }
  case 'stat':return {ok:true,active:[...actors.values()].filter(a=>a.active).length,pid:process.pid};
 }
 const a=actors.get(m.key);
 if(!a&&m.type==='detach')return {ok:true,replayed:true};
 if(!a||a.epoch!==m.epoch)return fail('staleBinding');
 if(m.type==='ack'){
  const ids=new Set(m.ids);
  for(let i=entries.length-1;i>=0;i--)if(entries[i].actor===a.key&&entries[i].epoch===a.epoch&&ids.has(entries[i].receipt.id))entries.splice(i,1);
  return {ok:true};
 }
 if(m.type==='freeze'){
  if(field.inCombat(a.account,a.slot)||Date.now()-a.lastDamage<4000)return fail('combat');
  const pose=world.pose(a.account,a.slot,a.visit);
  a.active=false;
  return {ok:true,receipts:receiptList(a),pose:pose?{x:pose.x,y:pose.y,area:pose.area,visit:pose.visit}:null};
 }
 if(m.type==='thaw'){a.active=true;return {ok:true};}
 if(m.type==='detach'){
  if(a.active||receiptList(a).length)return fail('unsettled');
  world.leave(a.account);field.leave(a.account);byIdentity.delete(a.account);actors.delete(a.key);return {ok:true};
 }
 if(m.type!=='presence'||!a.active)return fail('staleBinding');
 const cmd=m.command,h=a.hero;
 // This scope is intentionally one open map. Do not fork global economic handlers.
 if(cmd.area!=='forest'||h.region!=='forest'||(a.visit&&cmd.visit!==a.visit))return fail('unsupported');
 a.visit=cmd.visit;
 const view=world.input(a.account,a.slot,h,h.equipment,cmd,field.movement(a.account,a.slot,h));
 const pose=world.pose(a.account,a.slot,a.visit);
 if(!pose)return fail('presence');
 const skill=field.skill(a.account,a.slot,h,pose,cmd.skill??null,{autonomous:true});
 const combat=cmd.strike?field.basic(a.account,a.slot,h,pose,cmd.strike):null;
 if(combat?.kill)throw Error('Unexpected non-authored kill in restricted lab');
 return {ok:true,identity:identity(a),players:view.players.map(p=>p.name),
  combat,skill,field:field.autonomousView(h,pose,a.account,a.slot,true),receipts:receiptList(a)};
}
process.on('message',m=>{
 try{process.send({id:m.id,result:route(m)},e=>{if(e)process.exit(1);});}
 catch(e){process.send({id:m.id,error:e.message},()=>{});}
});
process.once('disconnect',()=>process.exit(0));
process.send({ready:true});
