import {test} from 'node:test';
import assert from 'node:assert/strict';
import {RefinementEffects,placeLocal,refinementMotion} from '../js/characters/RefinementEffects.js';
import {weaponRefinementFrame,WEAPON_REFINEMENT_DURATION,WEAPON_REFINEMENT_FRAMES} from '../js/characters/WeaponRefinementArt.js';
import {shieldRefinementProfile} from '../js/characters/ShieldRefinementArt.js';
import {refinementVisual} from '../js/equipment/refinementVisuals.js';
const color=refinement=>refinementVisual({id:'rustySword',refinement});
function makeLayer(){
 return {list:[],add(node){return this.addAt(node,this.list.length);},addAt(node,index){const old=node.parentContainer;if(old)old.list.splice(old.list.indexOf(node),1);this.list.splice(index,0,node);node.parentContainer=this;return this;},getIndex(node){return this.list.indexOf(node);}};
}
function mockScene(){
 let allocations=0;
 const named=['clear','lineStyle','beginPath','moveTo','lineTo','fillStyle','fillEllipse','strokeEllipse','fillCircle','strokePath','setName'];
 return {get allocations(){return allocations;},add:{graphics(){
  allocations++;
  const g={draws:0,commands:[]};
  for(const name of named)g[name]=(...a)=>{if(name==='clear'){g.draws++;g.commands=[];}else g.commands.push([name,...a]);return g;};
  for(const [name,keys] of [['Visible',['visible']],['Position',['x','y']],['Rotation',['rotation']],['Scale',['scaleX','scaleY']],['Alpha',['alpha']]])
   g['set'+name]=(...val)=>{keys.forEach((key,i)=>g[key]=val[i]);return g;};
  g.destroy=()=>{g.destroyed=true;};return g;
 }}};
}
test('socket rotation and depth move the same cached graphics; rank switches repaint only once',()=>{
 const scene=mockScene(),effects=new RefinementEffects(scene),rear=makeLayer(),front=makeLayer();
 const hand={x:10,y:-30,rotation:Math.PI/2};front.add(hand);
 placeLocal(effects,'weapon',color(7),hand,0,0,20,0,7,0);
 const fx=effects.nodes.weapon.node;
 assert.deepEqual(front.list,[hand,fx]);assert.equal(fx.x,10);assert.equal(fx.y,-20);
 assert.equal(fx.rotation,Math.PI/2);assert.equal(fx.draws,1);
 rear.add(hand);hand.x=18;
 for(let i=1;i<480;i++)placeLocal(effects,'weapon',color(7),hand,0,0,20,0,7,i/60);
 assert.deepEqual(rear.list,[hand,fx]);assert.equal(fx.x,18);assert.equal(fx.draws,1);assert.equal(scene.allocations,1);
 placeLocal(effects,'weapon',color(10),hand,0,0,20,0,7,8);
 assert.equal(fx.draws,2);assert.ok(fx.alpha>.85);
 const alpha=fx.alpha;
 placeLocal(effects,'weapon',color(10),hand,0,0,20,0,7,8.1);
 assert.notEqual(fx.alpha,alpha);assert.equal(fx.draws,2);
 effects.hide('weapon');assert.equal(fx.visible,false);
 effects.destroy();assert.equal(fx.destroyed,true);
});

test('fire, spark, vortex and lightning use visibly distinguishable vector commands',()=>{
 const scene=mockScene(),effects=new RefinementEffects(scene),layer=makeLayer(),commands=new Set();
 for(const rank of [1,7,8,9,10,11,12,13]){
  effects.place('weapon',color(rank),layer,null,0,0,30,0,8,0);
  commands.add(JSON.stringify(effects.nodes.weapon.node.commands));
 }
 assert.equal(commands.size,8);assert.equal(layer.list.length,1);assert.equal(scene.allocations,1);
});

test('shield is edge-lit, while turning the bowed profile mirrors the same cached electric glow',()=>{
 const scene=mockScene(),effects=new RefinementEffects(scene),layer=makeLayer(),visual=color(12);
 effects.place('weapon',visual,layer,null,0,0,30,0,8,2,'bow-positive');
 const w=effects.nodes.weapon.node;
 const initial=w.scaleY,moves=w.draws;
 effects.place('weapon',visual,layer,null,0,0,30,0,8,2,'bow-negative');
 assert.equal(w.scaleY,-initial);assert.equal(w.draws,moves);
 effects.place('shield',refinementVisual({id:'shield_11',refinement:12}),layer,null,0,0,30,0,8,2);
 const shield=effects.nodes.shield.node;
 assert.notDeepEqual(w.commands,shield.commands);
 assert.ok(shield.commands.some(([cmd,x,y])=>cmd==='moveTo'&&x===-15&&y===-1));
 assert.ok(!shield.commands.some(([cmd])=>cmd==='strokeEllipse'));
});

test('low white glow has contrast plus a luminous core; lightning adds brighter rays without altering palette',()=>{
 const scene=mockScene(),effects=new RefinementEffects(scene),layer=makeLayer(),low=color(1),high=color(11);
 effects.place('weapon',low,layer,null,0,0,30,0,8,1.4);
 const node=effects.nodes.weapon.node;
 assert.ok(node.alpha>=.77);
 assert.ok(node.commands.some(([cmd,width,col,alpha])=>cmd==='lineStyle'&&width>7&&col===low.color&&alpha>0));
 assert.ok(node.commands.some(([cmd,width,col,alpha])=>cmd==='lineStyle'&&width<2&&col===low.accent&&alpha>=.9));
 const lowSize=node.commands.length;
 effects.place('weapon',high,layer,null,0,0,30,0,8,1.4);
 assert.ok(node.commands.length>lowSize+20);
 assert.ok(node.commands.some(([cmd,width,col,alpha])=>cmd==='lineStyle'&&width>=4&&col===high.color&&alpha>=.8));
});


test('chest glow is softer in the shared world/preview motion without changing shield or weapon opacity',()=>{
 const scene=mockScene(),effects=new RefinementEffects(scene),layer=makeLayer();
 for(const rank of [1,8,9,13]){
  const visual=refinementVisual({id:'shield_11',refinement:rank});
  const oldPhase=2.27,c=refinementMotion(rank,visual.kind,'rim',1,'chest',oldPhase-2,{}),s=refinementMotion(rank,visual.kind,'rim',1,'shield',oldPhase,{}),w=refinementMotion(rank,visual.kind,'spine',1,'weapon',oldPhase,{});
  assert.equal(w.alpha,s.alpha);
  assert.ok(c.alpha>=.25&&c.alpha<=.34);
  assert.equal(c.alpha,s.alpha*.33);
  assert.deepEqual({...c,alpha:s.alpha},s,'shape, phase and scale remain the same');
  effects.place('chest',visual,layer,null,0,0,30,0,8,oldPhase-2);
  assert.equal(effects.nodes.chest.node.alpha,c.alpha);
 }
 const plusOne=refinementMotion(1,'glow','spine',1,'weapon',0,{});
 const plusThirteen=refinementMotion(13,'lightning','rim',1,'shield',0,{});
 assert.equal(plusOne.alpha,.87);
 assert.equal(plusThirteen.alpha,.96);
});

test('atlas progression wraps smoothly and the opposite dagger does not run in sync',()=>{
 const pick=t=>weaponRefinementFrame(t,'weapon');
 const length=WEAPON_REFINEMENT_DURATION;
 assert.equal(pick(0),0);
 assert.equal(pick(length),0);
 assert.equal(pick(length-1e-6),WEAPON_REFINEMENT_FRAMES-1);
 assert.equal(new Set(Array.from({length:64},(_,i)=>pick(i*length/64))).size,WEAPON_REFINEMENT_FRAMES);
 assert.notEqual(pick(0),weaponRefinementFrame(0,'offHand'));
});

test('shield glow follows each real silhouette, including round, kite and hexagonal profiles',()=>{
 const profiles=Array.from({length:12},(_,i)=>shieldRefinementProfile(i));
 assert.equal(new Set(profiles.map(profile=>JSON.stringify(profile.edge))).size,12);
 for(const {edge,bounds:[l,t,r,b]} of profiles){
  assert.equal(edge.length,21);
  assert.ok(l>=0&&r>l&&r<=112&&t>=0&&b>t&&b<=112);
  assert.ok(edge.every(([a,b])=>Number.isFinite(a+b)&&a<=b&&a>=-10&&b<=10));
 }
});
