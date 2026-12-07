import {test} from 'node:test';
import assert from 'node:assert/strict';
import {extractPortalEmission,paintPortalPulseTarget,paintSpritePortalMotion} from '../js/world/render/PortalMotion.js';

function imageData(width,height,color){
 const data=Uint8ClampedArray.from({length:width*height*4},(_,i)=>color[i%4]);
 return {data,width,height};
}
function pixel(image,x,y,color){
 const index=(y*image.width+x)*4;
 if(color)image.data.set(color,index);
 return [...image.data.slice(index,index+4)];
}
test('emission is constrained to lit pixels of the original mouth, not neutral stone or outlying lights',()=>{
 const image=imageData(100,100,[159,147,134,255]);
 pixel(image,50,59,[43,169,244,255]);
 pixel(image,50,75,[65,189,251,255]);
 pixel(image,49,61,[43,169,244,0]);
 pixel(image,24,71,[43,169,244,255]);
 assert.equal(extractPortalEmission(image,'portal-stone-gray','cyan'),2);
 for(const y of [59,75]){
  const [r,g,b,a]=pixel(image,50,y);
  assert.ok(a>220&&r>95&&b>244&&b>g,'keeps source blue, but brighter');
 }
 for(const [x,y] of [[49,61],[24,71],[50,64]])assert.equal(pixel(image,x,y)[3],0,'transparent or unlit original pixel is untouched');
});

function setup(){
 const textures=new Set(['portal-stone-redrock']),tweens=[];
 function node(x,y){
  return {x,y,list:[],data:{},setOrigin(x,y){this.origin=[x,y];return this;},
   setDisplaySize(w,h){this.size=[w,h];return this;},setData(k,v){this.data[k]=v;return this;},
   add(a){this.list.push(...[a].flat());return this;},once(name,cb){this[name]=cb;return this;}};
 }
 const ctx={drawImage(){},getImageData(_x,_y,w,h){return imageData(w,h,[255,125,36,255]);},putImageData(){}};
 const scene={
  textures:{exists:key=>textures.has(key),get:()=>({getSourceImage:()=>({width:421,height:605})}),
   createCanvas(key){textures.add(key);return {context:ctx,refresh(){}};}},
  add:{image:(x,y,texture)=>Object.assign(node(x,y),{texture})},
  tweens:{add(spec){const tween={spec,removed:false,remove(){this.removed=true;}};tweens.push(tween);return tween;}}
 };
 return {scene,textures,tweens,node};
}

test('the only animation is the registered emission opacity, with a cached texture and clean removal',()=>{
 const {scene,textures,tweens,node}=setup();
 const owner=node(22,33),stone={x:5,y:-1,displayWidth:120,displayHeight:140,angle:0};
 owner.add(stone);
 const e=paintSpritePortalMotion(scene,owner,stone,'portal-stone-redrock');
 const twin=paintSpritePortalMotion(scene,node(500,660),stone,'portal-stone-redrock');
 assert.equal(owner.list[0],stone);
 assert.deepEqual(e.size,[120,140]);assert.deepEqual(e.origin,[.5,.94]);assert.deepEqual([e.x,e.y],[5,-1]);
 assert.equal(e.data.portalMotion,true);assert.equal(e.data.portalTone,'ember');assert.equal(e.list.length,0);
 assert.deepEqual([...textures],['portal-stone-redrock','auralis-portal-emission-portal-stone-redrock']);
 assert.equal(tweens[0].spec.targets,e);assert.equal(tweens[1].spec.targets,twin);
 const {targets,alpha,duration,yoyo,repeat,ease,...unanimated}=tweens[0].spec;
 assert.deepEqual(unanimated,{});assert.ok(alpha>e.alpha&&yoyo&&repeat===-1&&duration>1000);
 e.destroy();assert.equal(tweens[0].removed,true);assert.equal(tweens[1].removed,false);
});

test('static reduced-motion displays the original light without creating a tween',()=>{
 const {scene,tweens,node}=setup(),original=globalThis.matchMedia;
 try{
  globalThis.matchMedia=query=>({matches:query.includes('prefers-reduced-motion')});
  const owner=node(22,33),light=node(0,0),sprite={displayWidth:120,displayHeight:140};
  const art=paintSpritePortalMotion(scene,owner,sprite,'portal-stone-redrock');
  assert.equal(art.alpha,.20);
  assert.equal(paintPortalPulseTarget(scene,light,light,{tone:'mint'}).alpha,1);
  assert.deepEqual(tweens,[]);
  assert.equal(paintSpritePortalMotion(scene,owner,sprite,'unrelated-icon'),null);
 }finally{if(original)globalThis.matchMedia=original;else delete globalThis.matchMedia;}
});
