import test from 'node:test';import assert from 'node:assert/strict';
import {TargetState,TARGET_LINGER_MS,isHudCombat,nearestHudThreat} from '../js/combat/targetState.js';
import {targetPanelBounds,targetPoisonLabel} from '../js/ui/TargetPanel.js';
const monster=(id,hp=100)=>({id,key:'forest:'+id,alive:true,active:true,hp,maxHp:100,level:4,kind:{names:{en:'Forest wolf'}}});
const hero={hp:100};
test('selected target tracks real damage and recovery, replacement removes the old target',()=>{
 const state=new TargetState(),a=monster('a'),b=monster('b');assert.ok(state.engage(a,100));assert.equal(state.update(200,{hero,monsters:[a,b]}),a);a.hp=65;assert.equal(state.update(300,{hero,monsters:[a,b]}).hp,65);a.hp=80;assert.equal(state.update(400,{hero,monsters:[a,b]}).hp,80);state.engage(b,500);a.hp=0;a.alive=false;assert.equal(state.clear(a),false);assert.equal(state.update(600,{hero,monsters:[a,b]}),b);
});
test('dead target and dead hero disappear immediately, with no linger delay',()=>{
 const state=new TargetState(),a=monster('a');state.engage(a,100);a.hp=0;assert.equal(state.update(101,{hero,monsters:[a]}),null);assert.equal(state.target,null);a.hp=100;state.engage(a,200);assert.equal(state.update(201,{hero:{hp:0},monsters:[a]}),null);assert.equal(state.target,null);
});
test('visible nearest target cannot refresh the four-second combat expiry',()=>{
 const state=new TargetState(),a=monster('a');state.engage(a,100);assert.equal(state.update(4099,{hero,monsters:[a]}),a);assert.equal(state.update(4100,{hero,monsters:[a]}),null);state.engage(a,5000);state.engage(a,7000);assert.equal(state.update(10999,{hero,monsters:[a]}),a);assert.equal(state.update(11000,{hero,monsters:[a]}),null);assert.equal(TARGET_LINGER_MS,4000);
});
test('lost and occluded targets retain last observed HP only until combat expiry',()=>{
 const state=new TargetState(),a=monster('a');state.engage(a,100);a.hp=80;state.update(200,{hero,monsters:[a]});a.hp=25;assert.equal(state.update(500,{hero,monsters:[a],visible:()=>false}).hp,80,'hidden damage must not leak through scenery');assert.equal(state.update(600,{hero,monsters:[]}).hp,80);assert.equal(state.update(4100,{hero,monsters:[]}),null);
});
test('world reset clears old references and invalid engagements cannot revive stale HUD',()=>{
 const state=new TargetState(),a=monster('a');state.engage(a,100);assert.equal(state.clear(),true);assert.equal(state.update(200,{hero,monsters:[a]}),null);assert.equal(state.engage({...a,hp:0},300),false);assert.equal(state.engage(a,NaN),false);assert.equal(state.target,null);state.engage(a,400);assert.equal(state.update(0,{hero,monsters:[a]}),null,'restarted simulation clock clears previous region target');
});
test('target panel fits between hero bars and minimap at the highest clear position at mobile landscape sizes',()=>{
 for(const [width,height,hudRight,mapLeft]of [[640,360,267,444],[740,320,267,568],[844,390,267,648],[915,412,267,719]]){
  const b=targetPanelBounds(width,{hudRight,minimapLeft:mapLeft,toolbarBottom:49,pauseBottom:50});assert.ok(b.left>=hudRight+10);assert.ok(b.left+b.width<=mapLeft-10);assert.equal(b.top,5);assert.ok(b.top+43<height-180,'panel must stay above combat controls');assert.equal(b.width,Math.round(Math.min(240,mapLeft-hudRight-20)*2/3));
 }
});

test('target panel leaves room for upper controls and honor safe top inset',()=>{
 const b=targetPanelBounds(640,{hudRight:210,minimapLeft:480,toolbarLeft:300,toolbarBottom:49,pauseBottom:50,safeTop:16});
 assert.equal(b.top,58);assert.equal(b.width,160);
 assert.equal(targetPanelBounds(844,{safeTop:16}).top,16);
});

const mini=()=>({...monster('mini'),x:190,y:80,kind:{boss:true,names:{en:'Miniboss'}}});
test('mini-boss facing, windup and pursuit outlast the four-second attack timer, without disclosing obscured HP',()=>{
 const state=new TargetState(),b=mini(),h={x:100,y:80,hp:100};
 const updates=(now,hot=true,seen=true)=>state.update(now,{hero:h,monsters:[b],visible:()=>seen,combat:m=>isHudCombat(h,m,()=>hot)});
 state.engage(b,200);assert.equal(updates(4199),b);assert.equal(updates(8200),b);
 b.hp=60;assert.equal(updates(8900).hp,60);b.hp=40;
 assert.equal(updates(10100,true,false).hp,60,'last seen values only');
 assert.equal(updates(10600).hp,40,'HP updates immediately when seen again');
 b.returning=true;assert.equal(updates(14599),b);assert.equal(updates(14600),null);
});
test('a passive, distant, unloaded or paused boss cannot renew the timer; dead bosses vanish immediately',()=>{
 const b=mini(),h={x:100,y:80,hp:100};
 assert.equal(isHudCombat(h,b,()=>false),false);
 assert.equal(isHudCombat({...h,x:1000},b,()=>true),false);
 assert.equal(isHudCombat(h,{...b,active:false},()=>true),false);
 assert.equal(isHudCombat(h,{...b,returning:true},()=>true),false);
 const s=new TargetState();s.engage(b,100);
 assert.equal(s.update(5000,{hero:h,monsters:[],combat:()=>true}),null);
 s.engage(b,6000);assert.equal(s.update(10100,{hero:h,monsters:[b]}),null);
 s.engage(b,11000);assert.equal(s.update(16000,{hero:h,monsters:[b],combat:()=>true}),b);
 b.hp=0;assert.equal(s.update(16001,{hero:h,monsters:[b],combat:()=>true}),null);
});

test('ordinary ranged chase keeps the chosen target from flickering during a gap between attacks',()=>{
 const h={x:100,y:100,hp:100},bat={...monster('crescent-bat'),x:190,y:145};
 const s=new TargetState();s.engage(bat,200);
 const update=(now,hot=true,seen=true)=>s.update(now,{hero:h,monsters:[bat],combat:m=>isHudCombat(h,m,()=>hot),visible:()=>seen});
 assert.equal(update(4400),bat);
 bat.hp=80;assert.equal(update(8600).hp,80);
 bat.hp=40;assert.equal(update(9100,true,false).hp,80);
 bat.returning=true;
 assert.equal(update(12599,false).hp,40);
 assert.equal(update(12600,false),null);
});
test('auto acquisition ignores idle, unseen, out-of-range and returning mobs',()=>{
 const h={x:0,y:0,hp:100},bat=(name,x,fields)=>({...monster(name),x,y:0,...fields});
 const passive=bat('idle',2),hidden=bat('hidden',4,{chase:true}),far=bat('far',600,{chase:true}),returning=bat('returning',5,{chase:true,returning:true}),near=bat('near',20,{chase:true}),other=bat('other',50,{chase:true});
 const combat=m=>isHudCombat(h,m,m=>m.chase),visible=m=>m!==hidden;
 assert.equal(nearestHudThreat(h,[passive,hidden,returning,far,other,near],combat,visible),near);
 assert.equal(nearestHudThreat(h,[passive,hidden,returning,far],combat,visible),null);
});

test('living mobs and bosses show the exact remaining poison time in the active locale',()=>{
 for(const boss of [false,true]){
  const m=monster('poisoned');m.kind.boss=boss;m.poison={damage:11,next:2000,until:6100,ticks:5};
  assert.equal(targetPoisonLabel(m,1100),'Яд · 5 с');
  assert.equal(targetPoisonLabel(m,2100,'en'),'Poison · 4 s');
  assert.equal(targetPoisonLabel(m,6099,'es'),'Veneno · 1 s');
  assert.equal(targetPoisonLabel(m,6100),'');
  assert.equal(targetPoisonLabel({...m,alive:false},1100),'');
  assert.equal(targetPoisonLabel({...m,hp:0},1100),'');
  assert.equal(targetPoisonLabel({...m,poison:{...m.poison,magic:true}},1100),'','mage burn shares the slot but is not poison');
  assert.equal(targetPoisonLabel({...m,poison:{...m.poison,ticks:0}},1100),'');
  assert.equal(targetPoisonLabel({...m,poison:null},1100),'','consumption or a reset hides it without waiting for the original expiry');
 }
});
test('target replacement discards old poison and obscured targets cannot leak hidden reapplications',()=>{
 const state=new TargetState(),a=monster('a'),b=monster('b');
 a.poison={until:2500,ticks:2};state.engage(a,1000);
 state.update(1200,{hero,monsters:[a,b]});
 a.poison.until=9900;a.poison.ticks=7;
 const hidden=now=>state.update(now,{hero,monsters:[a,b],visible:()=>false});
 assert.equal(targetPoisonLabel(hidden(1300),1300),'Яд · 2 с');
 assert.equal(targetPoisonLabel(hidden(2500),2500),'');
 assert.equal(targetPoisonLabel(state.update(2600,{hero,monsters:[a,b]}),2600),'Яд · 8 с');
 state.engage(b,2700);
 assert.equal(targetPoisonLabel(state.update(2800,{hero,monsters:[a,b]}),2800),'');
});
