import test from 'node:test';import assert from 'node:assert/strict';
import {tickStoneGiantEncounter,cancelStoneGiantEncounter,resetStoneGiantEncounter,stoneGiantPhase,stoneGiantEncounterDiagnostics,STONE_GIANT_RULES,STONE_GIANT_BALANCE_TARGET} from '../js/monsters/stoneGiantEncounter.js';
function fixture(options={}){
 const m={id:'desert-world-stone-giant',alive:true,x:1000,y:1000,homeX:1000,homeY:1000,hp:9000,maxHp:9000,attack:100,kind:{encounter:'stoneGiant'}},hero={id:'solo',classId:'warrior',x:1130,y:1000,hp:10000},events={warnings:[],hits:[],shots:[],effects:[],phases:[],clears:[],leases:[]};
 const ctx={monster:m,hero,now:0,engaged:true,safe:false,canSee:()=>true,canOccupy:()=>true,
 warn(config){const marker={...config,destroyed:false,destroy(){this.destroyed=true;}};events.warnings.push(marker);return marker;},
 damage(attack,magic,status,target){target.hp-=attack;events.hits.push({attack,magic,status,id:target.id});},
 shoot(shot){events.shots.push({...shot});const lease={destroyed:false,destroy(){this.destroyed=true;}};events.leases.push(lease);return lease;},
 clearProjectiles(monster,id){events.clears.push({monster:monster.id,id});},
 move(x,y,length){const dx=x-m.x,dy=y-m.y,d=Math.hypot(dx,dy);if(d){const n=Math.min(length,d);m.x+=dx/d*n;m.y+=dy/d*n;}},effect(config){events.effects.push(config);},onPhase(config){events.phases.push(config);},...options};return {ctx,m,hero,events};
}
function start(f){tickStoneGiantEncounter(f.ctx);f.ctx.now+=STONE_GIANT_RULES.introMs;return tickStoneGiantEncounter(f.ctx);}
function release(f){const state=f.m.giantEncounter,attack=state?.attack;assert.ok(attack,'expected active telegraph');const first=attack.events.find(e=>!e.fired);f.ctx.now=first.at;return tickStoneGiantEncounter(f.ctx);}
function nextAttack(f){const end=f.m.giantEncounter.nextAt;f.ctx.now=end;return tickStoneGiantEncounter(f.ctx);}
function finish(f){while(f.m.giantEncounter?.attack)release(f);}
test('three HP phases are monotonic during a visit,announce localized names and grant transition recovery;30min remains an unverified balance goal',()=>{
 const f=fixture();assert.equal(stoneGiantPhase(f.m),1);assert.equal(start(f).ability,'hammer');const marker=f.events.warnings[0];f.m.hp=6000;assert.equal(stoneGiantPhase(f.m),2);f.ctx.now+=100;const phase=tickStoneGiantEncounter(f.ctx);assert.equal(phase.phase,2);assert.equal(marker.destroyed,true);assert.equal(f.events.hits.length,0);assert.equal(f.m.giantEncounter.attack,null);assert.equal(f.m.giantEncounter.nextAt,f.ctx.now+STONE_GIANT_RULES.phaseTransitionMs);f.m.hp=3000;f.ctx.now+=100;assert.equal(tickStoneGiantEncounter(f.ctx).phase,3);f.m.hp=8000;f.ctx.now+=100;assert.equal(tickStoneGiantEncounter(f.ctx).phase,3);assert.deepEqual(f.events.phases.map(p=>p.phase),[1,2,3]);for(const phase of f.events.phases)for(const lang of ['ru','en','es'])assert.ok(phase.names[lang]);assert.equal(STONE_GIANT_BALANCE_TARGET.soloDurationMs,1800000);assert.equal(STONE_GIANT_BALANCE_TARGET.verified,false);
});
test('hammer is locked to a visible world position,actually damages a stationary target and is avoidable by every class',()=>{
 for(const classId of ['warrior','mage','archer','paladin','assassin','cannoneer']){const f=fixture();f.hero.classId=classId;assert.equal(start(f).ability,'hammer');const warning=f.events.warnings[0];assert.equal(warning.shape,'circle');assert.equal(warning.radius,100);assert.ok(warning.duration>=1500);f.hero.y+=115;release(f);assert.equal(f.events.hits.length,0,classId+' can walk out');assert.equal(warning.destroyed,true);}
 const f=fixture();start(f);release(f);assert.equal(f.events.hits.length,1);assert.equal(f.events.hits[0].attack,165);assert.equal(f.hero.hp,9835);const count=f.events.hits.length;tickStoneGiantEncounter(f.ctx);tickStoneGiantEncounter(f.ctx);assert.equal(f.events.hits.length,count,'same release can never hit twice');
});
test('boulders use locked aim and bounded physical projectiles;their disposable leases expire and cancel removes externally owned shots',()=>{
 const f=fixture();start(f);finish(f);assert.equal(nextAttack(f).ability,'boulders');const aim={x:f.hero.x,y:f.hero.y};f.hero.y+=100;release(f);assert.equal(f.events.shots.length,3);assert.ok(f.events.shots.every(p=>p.targetX===aim.x&&p.targetY===aim.y&&p.magic===false&&p.radius===12&&p.encounterId&&p.visual==='stoneBoulder'));assert.equal(new Set(f.events.shots.map(p=>p.angleOffset)).size,3);assert.equal(stoneGiantEncounterDiagnostics(f.m).projectileLeases,3);f.ctx.now+=3500;tickStoneGiantEncounter(f.ctx);assert.ok(f.events.leases.every(p=>p.destroyed));assert.equal(stoneGiantEncounterDiagnostics(f.m).projectileLeases,0);cancelStoneGiantEncounter(f.m,f.ctx);assert.equal(f.events.clears.at(-1).monster,f.m.id);assert.equal(stoneGiantEncounterDiagnostics(f.m),null);
});
test('cone and ring telegraphs have different safe areas and never damage through a changed wall',()=>{
 const f=fixture();start(f);finish(f);nextAttack(f);finish(f);assert.equal(nextAttack(f).ability,'sweep');assert.equal(f.events.warnings.at(-1).shape,'cone');const hits=f.events.hits.length;f.hero.x=f.m.x-130;release(f);assert.equal(f.events.hits.length,hits,'behind the locked cone is safe');f.hero.x=f.m.x+170;assert.equal(nextAttack(f).ability,'quake');assert.equal(f.events.warnings.at(-1).shape,'ring');f.hero.x=f.m.x+60;release(f);assert.equal(f.events.hits.length,hits,'inner ring is safe for melee');
 const wall=fixture();start(wall);wall.ctx.canSee=()=>false;release(wall);assert.equal(wall.events.hits.length,0);assert.equal(wall.m.giantEncounter,undefined,'losing all visible participants cancels the warning');
});
test('phase2 faults and charge follow bounded geometry,swept occupancy and the home leash',()=>{
 const f=fixture();f.m.hp=5000;assert.equal(start(f).ability,'faultLines');assert.equal(f.events.warnings.length,3);assert.ok(f.events.warnings.every(p=>p.shape==='line'&&p.width===58));finish(f);assert.equal(f.events.hits.length,1,'intersecting fault lines cannot triple-hit one player');f.hero.x=1260;assert.equal(nextAttack(f).ability,'charge');f.ctx.canOccupy=x=>x<1100;release(f);assert.ok(f.m.x>1000&&f.m.x<1100,'movement stops before blocked space');assert.equal(f.events.hits.length,1,'a target beyond the wall is not trampled');assert.ok(Math.hypot(f.m.x-f.m.homeX,f.m.y-f.m.homeY)<=300);
 const leash=fixture();leash.m.hp=5000;start(leash);finish(leash);leash.m.x=1290;leash.hero.x=1490;nextAttack(leash);release(leash);assert.ok(leash.m.x<=1300,'charge cannot extend the boss home leash');
});
test('phase3 double quake has two independently telegraphed dodgeable waves,and rockfall does not stack overlapping hits',()=>{
 const f=fixture();f.m.hp=2000;f.hero.x=1130;assert.equal(start(f).ability,'doubleQuake');assert.equal(f.events.warnings.length,2);assert.deepEqual(f.events.warnings.map(w=>[w.shape,w.innerRadius,w.radius]),[['ring',95,165],['ring',220,295]]);release(f);assert.equal(f.events.hits.length,1);f.hero.x=1200;release(f);assert.equal(f.events.hits.length,1,'safe gap between the rings');assert.equal(nextAttack(f).ability,'rockfall');assert.equal(f.events.warnings.slice(-3).every(w=>w.shape==='circle'),true);finish(f);assert.equal(f.events.hits.length,2,'rockfall is one hit per participant,even if markers overlap');
});
test('participant IDs allow deterministic group targeting,individual safe/dead filters,and cap simultaneous targets without class checks',()=>{
 const f=fixture(),people=Array.from({length:25},(_,i)=>({id:'p'+String(i).padStart(2,'0'),classId:'mage',x:1100+i,y:1000,hp:10000}));people[0].safe=true;people[1].hp=0;people.push({...people[2]});f.ctx.participants=people.reverse();const first=start(f);assert.equal(first.targetId,'p02');finish(f);const second=nextAttack(f);assert.equal(second.targetId,'p03');finish(f);assert.equal(f.events.hits.some(h=>h.id==='p00'||h.id==='p01'),false);assert.ok(f.events.phases.length===1);
 const same=fixture();same.ctx.participants=[...people].reverse();assert.equal(start(same).targetId,first.targetId,'input order cannot change deterministic targeting');
});
test('pause freezes releases even with an advancing caller clock;stalled clocks cancel old attacks rather than burst,and roots interrupt',()=>{
 const f=fixture();start(f);const at=f.m.giantEncounter.attack.events[0].at;f.ctx.now+=100;f.ctx.paused=true;tickStoneGiantEncounter(f.ctx);f.ctx.now+=60000;tickStoneGiantEncounter(f.ctx);assert.equal(f.events.hits.length,0);f.ctx.paused=false;tickStoneGiantEncounter(f.ctx);assert.equal(f.m.giantEncounter.attack.events[0].at,at+60000);assert.equal(f.events.hits.length,0);release(f);assert.equal(f.events.hits.length,1);
 const stalled=fixture();start(stalled);stalled.ctx.now+=10000;assert.equal(tickStoneGiantEncounter(stalled.ctx).reason,'stalled');assert.equal(stalled.events.hits.length,0);assert.ok(stalled.events.warnings.every(w=>w.destroyed));
 const root=fixture();start(root);root.m.rootUntil=root.ctx.now+1000;assert.equal(tickStoneGiantEncounter(root.ctx).reason,'controlled');assert.equal(root.m.giantEncounter.attack,null);assert.ok(root.events.warnings.every(w=>w.destroyed));
});
test('death,safe zone,disengagement,leash and clock reset clear warnings and projectile leases without mutating boss HP or drops',()=>{
 for(const mode of ['death','safe','disengaged','leash','returning','position','clock']){const f=fixture();start(f);const hp=f.m.hp;if(mode==='death')f.m.alive=false;if(mode==='safe')f.ctx.safe=true;if(mode==='disengaged')f.ctx.engaged=false;if(mode==='leash')f.m.x=1400;if(mode==='returning')f.m.returning=true;if(mode==='position')f.m.x=NaN;if(mode==='clock')f.ctx.now=NaN;const r=tickStoneGiantEncounter(f.ctx);assert.equal(r.busy,false);assert.equal(f.m.giantEncounter,undefined);assert.ok(f.events.warnings.every(w=>w.destroyed));assert.equal(f.m.hp,hp);assert.equal(f.events.hits.length,0);}
 const reset=fixture();start(reset);const id=reset.m.giantEncounter.id;reset.ctx.now=0;tickStoneGiantEncounter(reset.ctx);assert.notEqual(reset.m.giantEncounter.id,id);assert.equal(reset.m.giantEncounter.attack,null);resetStoneGiantEncounter(reset.m,reset.ctx);assert.equal(reset.m.giantEncounter,undefined);
});
test('a long deterministic three-phase timeline keeps markers and projectile ownership bounded,cleans all leases and produces no duplicate event releases',()=>{
 const f=fixture(),seen=new Set(),counts=new Map();for(let now=0;now<180000;now+=100){f.ctx.now=now;f.m.hp=now<60000?9000:now<120000?5000:2000;f.hero.hp=100000;f.hero.x=f.m.x+130;f.hero.y=f.m.y;const result=tickStoneGiantEncounter(f.ctx),d=stoneGiantEncounterDiagnostics(f.m);if(d){assert.ok(d.markers<=3);assert.ok(d.projectileLeases<=8);assert.ok(d.pendingEvents<=3);}if(result.fired){const key=f.events.effects.at(-1).encounterId+':'+f.m.giantEncounter.sequence+':'+f.events.effects.at(-1).kind+':'+now;assert.ok(!seen.has(key));seen.add(key);counts.set(result.phase,(counts.get(result.phase)||0)+1);}}
 assert.deepEqual([...counts.keys()],[1,2,3]);assert.ok([...counts.values()].every(n=>n>=5));cancelStoneGiantEncounter(f.m,f.ctx);assert.ok(f.events.warnings.every(w=>w.destroyed));assert.ok(f.events.leases.every(l=>l.destroyed));assert.equal(f.m.giantEncounter,undefined);
});
test('a successful control interrupt leaves later giant telegraphs briefly resistant to chained control',()=>{
 const f=fixture();start(f);
 const first=f.m.giantEncounter.attack.events[0].marker;
 f.m.stunUntil=f.ctx.now+700;
 assert.equal(tickStoneGiantEncounter(f.ctx).reason,'controlled');
 assert.ok(first.destroyed);
 nextAttack(f);
 const second=f.m.giantEncounter.attack.events[0].marker;
 f.m.stunUntil=f.ctx.now+700;
 assert.ok(tickStoneGiantEncounter(f.ctx).busy);
 assert.equal(!!second.destroyed,false);
 f.ctx.now=f.m.giantEncounter.attack.events[0].at;
 assert.equal(tickStoneGiantEncounter(f.ctx).fired,'boulders');
 assert.equal(f.events.shots.length,3);
});
