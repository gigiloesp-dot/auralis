import test from 'node:test';
import assert from 'node:assert/strict';
import {monsterMotionProfile,createMonsterAnimation,markMonsterAnimationAttack,resetMonsterAnimation,paintMonsterAnimation,sampleMonsterMotion,monsterDeathDuration} from '../js/monsters/monsterAnimation.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {createDungeonContent,DUNGEONS} from '../js/dungeons/dungeonData.js';
import {monsterKind} from '../js/monsters/monsters.js';
import {movementProfile} from '../js/monsters/movementProfiles.js';

const profiles=[
 {family:'wolf',movementProfile:'predator'},
 {family:'snake',movementProfile:'serpent'},
 {family:'golem',movementProfile:'heavy'},
 {family:'bat',movementProfile:'bat'},
 {family:'ghost',movementProfile:'ghost'},
].map(k=>monsterMotionProfile(k,{},movementProfile(k)));
const offset=p=>[p.dx,p.dy,p.sx,p.sy,p.angle,p.alpha];

test('every shipped monster identity resolves its own consistent family timing and attack/hurt/death motions',()=>{
 const identities=new Map();
 const worlds=['forest','north','ancient','desert'].map(getRegionContent);
 const dungeons=DUNGEONS.map(d=>createDungeonContent(d.id,'easy'));
 for(const world of [...worlds,...dungeons]){
  for(const d of [...world.camps.flatMap(c=>c.spawns),...world.bosses]){
   const k=monsterKind(d);
   const p=monsterMotionProfile(k,d,movementProfile(k));
   if(identities.has(p.identity))continue;
   identities.set(p.identity,p.variant);
   for(const state of ['idle','run','windup','attack','hurt','death']){
    const pose=sampleMonsterMotion(p,state,.5,.75,0,'cleave',{hurt:true,death:true});
    assert.ok(offset(pose).every(Number.isFinite),[p.identity,state]);
    const end=sampleMonsterMotion(p,'death',1,0,0,'cleave',{hurt:true,death:true});
    assert.equal(end.alpha,0);
   }
  }
 }
 assert.ok(identities.size>=370,identities.size);
 assert.equal(identities.size,new Set(identities.values()).size);
 assert.equal(new Set(profiles.map(p=>JSON.stringify(offset(sampleMonsterMotion(p,'death',.46,.75,0,'bite',{hurt:true,death:true}))))).size,profiles.length);
 const wolf=profiles[0];
 assert.notDeepEqual(offset(sampleMonsterMotion(wolf,'attack',.5,0,0,'charge',{})),offset(sampleMonsterMotion(wolf,'attack',.5,0,0,'shot',{})));
});

const display=()=>({setPosition(x,y){this.x=x;this.y=y;return this;},setDepth(depth){this.depth=depth;return this;}});
function actor(banks=['hurt','death'],isFlight=false){
 const kind=isFlight?{family:'bat',movementProfile:'bat'}:{family:'wolf',movementProfile:'predator'};
 let frames=0,origins=0;
 const sprite={frame:{name:'idle/s'},setFrame(name){frames++;this.frame.name=name;},setOrigin(){origins++;},setTint(){},clearTint(){}};
 const m={kind,facing:0,x:23,y:24,alive:true,body:display(),shadow:display(),painted:{sprite,entry:{poseBanks:banks}}};
 m.animation=createMonsterAnimation(m,{id:'fixture',type:kind.family},movementProfile(kind));
 return {m,sprite,counts:()=>[frames,origins]};
}

test('animation reads the clock and live ability transitions without changing position, timers or texture',()=>{
 const {m,sprite,counts}=actor();
 const p={x:100,y:100};
 const tick=(now,travel)=>paintMonsterAnimation(m,now,p,10,travel);
 const scratch=tick(20,0);
 assert.equal(m.animation.state,'idle');
 const delivered=counts();tick(21,0);assert.deepEqual(counts(),delivered,'no duplicate frame/registration update');
 tick(40,11);assert.equal(m.animation.state,'run');assert.match(sprite.frame.name,/^run-[ab]\//);
 m.lastAbilityAt=100;m.specialState={ability:'pounce',releaseAt:500,target:{x:130,y:60}};
 tick(430,0);assert.equal(m.animation.state,'windup');assert.match(sprite.frame.name,/^attack\//);
 assert.equal(m.specialState.releaseAt,500);
 m.specialState=null;markMonsterAnimationAttack(m,500,'pounce',0);
 assert.strictEqual(tick(505,0),scratch,'no per-frame output object');
 assert.equal(m.animation.state,'attack');
 m.hurtUntil=720;tick(580,0);assert.equal(m.animation.state,'hurt');assert.match(sprite.frame.name,/^hurt\//);
 m.alive=false;m.dyingUntil=900+monsterDeathDuration(m);
 tick(900,0);assert.equal(m.animation.state,'death');
 tick(1200,0);assert.match(sprite.frame.name,/^death\//);assert.equal(m.body.alpha,1);
 tick(m.dyingUntil,0);assert.equal(m.body.alpha,0);assert.equal(m.shadow.alpha,0);
 assert.deepEqual({x:m.x,y:m.y}, {x:23,y:24});
 resetMonsterAnimation(m);m.alive=true;tick(3000,0);
 assert.match(sprite.frame.name,/^idle\//);assert.equal(m.body.alpha,1);
});

test('same elapsed time and travelled distance produce the same pose independent of display FPS',()=>{
 for(const banks of [['hurt','death'],[]]){
  const m30=actor(banks,true).m,m120=actor(banks,true).m,p={x:60,y:70},d=5;
  for(let i=1;i<=30;i++)paintMonsterAnimation(m30,i/30*1000,p,d,72/30);
  for(let i=1;i<=120;i++)paintMonsterAnimation(m120,i/120*1000,p,d,72/120);
  assert.ok(Math.abs(m30.animation.phase-m120.animation.phase)<1e-10);
  assert.ok(offset(m30.animation.pose).every((n,i)=>Math.abs(n-offset(m120.animation.pose)[i])<1e-10));
  m30.alive=false;m30.dyingUntil=2000+monsterDeathDuration(m30);
  const mid=paintMonsterAnimation(m30,2000+monsterDeathDuration(m30)*.57,p,d,0);
  assert.equal(mid.bank,banks.length?'death':'idle');assert.ok(m30.body.y<=p.y+1e-10,'fall stops at the ground');
 }
});
