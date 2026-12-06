import {test} from 'node:test';
import assert from 'node:assert/strict';
import {RefinementEffects,placeLocal} from '../js/characters/RefinementEffects.js';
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
