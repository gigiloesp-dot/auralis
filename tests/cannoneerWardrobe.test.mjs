import test from 'node:test';
import assert from 'node:assert/strict';
import {CannoneerStarterWardrobe,CANNONEER_WARDROBE_PIECES,paintCannoneerForge} from '../js/characters/CannoneerStarterWardrobe.js';
import {cannoneerGaitPose,cannoneerShotPose,CANNONEER_DIRECTIONS} from '../js/characters/animations/cannoneerGait.js';
import {cannoneerSkillPose} from '../js/characters/animations/cannoneerSkillPoses.js';
const pieces=Object.keys(CANNONEER_WARDROBE_PIECES);
const width=96,height=131;
function sample(){
 const rgba=new Uint8ClampedArray(width*height*4);
 for(let y=42;y<124;y++)for(let x=28;x<70;x++){
  const i=(y*width+x)*4;
  rgba.set(x>60||y>103?[165,107,79,255]:[78,67,61,255],i);
 }
 return rgba;
}
function fixture(){
 const pages=new Map();let calls=0;
 const source={image:{}},body={x:1,y:2,scaleX:.8,scaleY:.8,originX:.5,originY:123/131,rotation:0,alpha:1,texture:{key:''},
  frame:{source,name:'',realWidth:width,realHeight:height,trimmed:true,data:{spriteSourceSize:{x:1,y:1}},cutX:0,cutY:0,cutWidth:95,cutHeight:130}};
 const textures={createCanvas(name,w,h){
  assert.deepEqual([w,h],[width,height]);calls++;
  let data=sample();const ctx={drawImage(){},getImageData(){return {data};},putImageData(im){data=im.data;}};
  const tex={getContext:()=>ctx,refresh(){assert.ok(data.some((val,i)=>i%4===3&&val>0));}};
  pages.set(name,tex);return tex;
 },remove(name){assert.ok(pages.delete(name));}};
 const gfx={visible:false,texture:{key:''},setVisible(v){gfx.visible=v;return gfx;},setTexture(k){assert.ok(pages.has(k));gfx.texture.key=k;return gfx;},destroy(){gfx.dead=true;}};
 for(const fn of ['setPosition','setOrigin','setScale','setRotation','setAlpha','clearTint'])gfx[fn]=(...p)=>{assert.ok(p.every(Number.isFinite));return gfx;};
 const scene={textures,add:{image(x,y,k){return gfx.setTexture(k);}}},root={addAt(){},getIndex(){return 0;}};
 const hero={equipment:Object.fromEntries(pieces.map(k=>[k,{id:CANNONEER_WARDROBE_PIECES[k][0]}]))};
 return {gfx,body,hero,wardrobe:new CannoneerStarterWardrobe(scene,root,body,hero),pages,calls:()=>calls};
}
test('Cannoneer Forge A uses four independent fitted pieces through movement, shot and every skill',()=>{
 const f=fixture();
 for(const d of CANNONEER_DIRECTIONS)for(const armed of [false,true]){
  const poses=[cannoneerGaitPose(d,null,0,.4,armed),cannoneerGaitPose(d,'walk',.21,.4,armed),cannoneerGaitPose(d,'run',.78,.4,armed),cannoneerShotPose(d,.69,.63,.4),
   ...Array.from({length:15},(_,i)=>cannoneerSkillPose(d,'cannoneer_'+i,.55,.4))];
  for(const x of poses){
   f.body.texture.key=x.key;f.body.frame.name=x.frame;
   assert.deepEqual([...f.wardrobe.update(x.anchors,{direction:d,armed})],pieces);
   assert.ok(f.gfx.visible);assert.ok(f.pages.size<=96);
  }
 }
 for(const slot of pieces){
  const was=f.hero.equipment[slot];delete f.hero.equipment[slot];
  const result=f.wardrobe.update(cannoneerGaitPose('s',null,0,.4,true).anchors,{direction:'s',armed:true});
  assert.equal(result.size,3);assert.ok(!result.has(slot));assert.ok(!f.wardrobe.layers[slot].visible);
  f.hero.equipment[slot]=was;
 }
 f.wardrobe.destroy();assert.ok(f.gfx.dead);assert.equal(f.pages.size,0);assert.equal(f.wardrobe.drawn.size,0);
});
test('Cannoneer Forge A keeps source alpha and caches identical frames with no fallback omission',()=>{
 const f=fixture(),a=cannoneerGaitPose('e','walk',.41,.4).anchors;
 f.wardrobe.update(a,{direction:'e'});f.wardrobe.update(a,{direction:'e'});
 assert.equal(f.calls(),1);
 f.hero.equipment.pants={id:'pants_3'};
 assert.ok(!f.wardrobe.update(a,{direction:'e'}).has('pants'));assert.ok(!f.wardrobe.layers.pants.visible);
 assert.equal(f.wardrobe.update(null).size,0);assert.ok(!f.gfx.visible);
 const original=sample(),render=paintCannoneerForge(original,width,height,.8,.8,48,123,a,'e',false,15);
 assert.ok(render.some((val,i)=>i%4===3&&val>0));
 for(let i=3;i<render.length;i+=4)assert.ok(render[i]<=original[i]);
});
