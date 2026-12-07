import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DUNGEON_PORTAL_SPRITES} from '../js/world/render/ApprovedDungeonPortalArt.js';
import {paintDungeonEntrance} from '../js/world/render/DungeonEntranceArt.js';
import {paintCatacombPortal} from '../js/dungeons/catacombPortals.js';

function fakeScene({assets=true}={}){
 const images=[],canvases=[],pulses=[];
 function object(extra={}){
  return {...extra,list:[],data:{},setScale(x){this.scale=x;return this;},setOrigin(x,y){this.origin=[x,y];return this;},setDisplaySize(w,h){this.size=[w,h];return this;},setData(k,v){this.data[k]=v;return this;},add(x){this.list.push(...[x].flat());return this;},once(name,cb){this[name]=cb;return this;},setAlpha(a){this.alpha=a;return this;}};
 }
 const ctx=new Proxy({},{
  get(_t,p){
   if(p==='createRadialGradient'||p==='createLinearGradient')return ()=>({addColorStop(){}});
   if(p==='getImageData')return (_x,_y,width,height)=>({width,height,data:Uint8ClampedArray.from({length:width*height*4},(_,i)=>[147,49,250,255][i%4])});
   return ()=>{};
  }
 });
 return {images,canvases,pulses,textures:{
  exists:k=>canvases.includes(k)||assets&&k.startsWith('portal-stone-'),
  get:()=>({getSourceImage:()=>({width:421,height:605})}),
  createCanvas:(key)=>{canvases.push(key);return {context:ctx,refresh(){}};}
 },add:{
  image(x,y,key){const im=object({x,y,key,displayWidth:421,displayHeight:605});images.push(im);return im;},
  ellipse(x,y,width,height,color,alpha){return object({x,y,width,height,color,alpha});},
  container:()=>object(),
  graphics:()=>{const o=object();for(const t of ['fillStyle','lineStyle','beginPath','moveTo','lineTo','closePath','fillPath','strokePath','fillEllipse','fillCircle'])o[t]=()=>o;return o;}
 },tweens:{add(spec){const p={spec,removed:false,remove(){this.removed=true;}};pulses.push(p);return p;}}};
}

test('overworld dungeon art uses the approved biome sprites at the existing entrance anchor',()=>{
 const scene=fakeScene();
 for(const [region,key] of [['forest','portal-stone-gray'],['north','portal-stone-snow'],['desert','portal-stone-redrock']]){
  const art=paintDungeonEntrance(scene,region);
  assert.deepEqual([art.x,art.y], [0,0]);assert.deepEqual(art.origin,[.5,.94]);
  assert.equal(art.key,key);
  const spec=DUNGEON_PORTAL_SPRITES[region];
  assert.ok(art.scale*421<=spec.maxWidth+.0001&&art.scale*605<=spec.maxHeight+.0001);
  assert.equal(art.data.dungeonPortalSprite,key);
 }
 assert.equal(scene.canvases.length,0);
 assert.equal(paintDungeonEntrance(scene,'ancient').key,'auralis-dungeon-cave-ancient');
 assert.equal(paintDungeonEntrance(scene,'forest',{arena:true}).key,'portal-stone-violet');
 assert.equal(paintDungeonEntrance(fakeScene({assets:false}),'forest',{arena:true}).key,'auralis-dungeon-cave-forest');
 assert.equal(paintDungeonEntrance(fakeScene({assets:false}),'north').key,'auralis-dungeon-cave-north');
});

test('catacomb screens reuse only the overworld art and clean up their pulse on unload',()=>{
 const scene=fakeScene();
 for(const region of ['north','ancient','desert']){
  const b=paintCatacombPortal(scene,region);
  assert.equal(b.data.catacombPortalArt,region);
  assert.equal(b.data.portalDirection,'enter');
  const [,image,motion]=b.list;
  assert.equal(image.key,'portal-stone-violet');
  assert.ok(image.scale*605<=106.0001);
  const pulse=scene.pulses.at(-1);
  assert.equal(motion.data.portalMotion,true);
  assert.equal(pulse.spec.targets,motion);
  motion.destroy();assert.equal(pulse.removed,true);
 }
 const count=scene.images.length;
 const floor=paintCatacombPortal(scene,'north',{interior:true,direction:'down'});
 assert.equal(floor.data.portalDirection,'down');
 assert.equal(scene.images.length,count,'interior pulses the original vector light directly');
 const offline=fakeScene({assets:false});assert.equal(paintCatacombPortal(offline,'desert').data.catacombPortalArt,'desert');
 assert.equal(offline.images.length,0);
});
