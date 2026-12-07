import {test} from 'node:test';
import assert from 'node:assert/strict';
import {paintPortalMotion,paintSpritePortalMotion} from '../js/world/render/PortalMotion.js';

function setup(){
 const textures=new Set(),tweens=[];
 const deps={};
 function node(x,y){
  return {x,y,list:[],data:{},setScale(x,y=x){this.scaleX=x;this.scaleY=y;return this;},
   setData(k,v){this.data[k]=v;return this;},add(a){this.list.push(...[a].flat());return this;},once(name,cb){this[name]=cb;return this;}};
 }
 const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(target,key)=>target[key]||(()=>{})});
 const scene={
  textures:{exists:key=>textures.has(key),createCanvas(key){textures.add(key);return {context:ctx,refresh(){}};}},
  add:{container:node,image:(x,y,texture)=>Object.assign(node(x,y),{texture})},
  tweens:{add(spec){const tween={spec,removed:false,remove(){this.removed=true;}};tweens.push(tween);return tween;}}
 };
 return {scene,textures,tweens,node};
}

test('light is constrained to its opening, shares a baked texture and is cleaned up with the owner',()=>{
 const {scene,textures,tweens,node}=setup(),owner=node(400,500),stone=node(0,0);
 owner.add(stone);
 const a=paintPortalMotion(scene,owner,{x:2,y:-36,rx:11,ry:27,tone:'ember'});
 const b=paintPortalMotion(scene,node(500,660),{rx:18,ry:26,tone:'ember',reverse:true});
 assert.equal(owner.list[0],stone);
 assert.deepEqual([a.x,a.y,a.scaleX,a.scaleY],[2,-36,11/56,27/56]);
 assert.equal(a.data.portalMotion,true);assert.equal(a.data.portalTone,'ember');
 assert.equal(a.list.length,2);
 assert.deepEqual([...textures],['auralis-portal-vortex-ember']);
 assert.equal(tweens[0].spec.targets,a.list[1]);assert.equal(tweens[1].spec.targets,b.list[1]);
 assert.equal(tweens[0].spec.angle-tweens[0].spec.targets.angle,360);
 assert.equal(tweens[1].spec.angle-tweens[1].spec.targets.angle,-360);
 a.destroy();assert.equal(tweens[0].removed,true);
 assert.equal(tweens[1].removed,false);
});

test('portal sprite opening tracks the sprite dimensions; reduced motion leaves it static',()=>{
 const {scene,tweens,node}=setup(),original=globalThis.matchMedia;
 try{
  globalThis.matchMedia=query=>({matches:query.includes('prefers-reduced-motion')});
  const owner=node(22,33),sprite={displayWidth:120,displayHeight:140};
  const art=paintSpritePortalMotion(scene,owner,sprite,'portal-stone-redrock');
  assert.equal(art.data.portalTone,'ember');
  assert.ok(Math.abs(art.x+3.6)<1e-8&&Math.abs(art.y+46.2)<1e-8);
  assert.deepEqual(tweens,[]);
  assert.equal(paintSpritePortalMotion(scene,owner,sprite,'unrelated-icon'),null);
 }finally{if(original)globalThis.matchMedia=original;else delete globalThis.matchMedia;}
});
