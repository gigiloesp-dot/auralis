import test from 'node:test';
import assert from 'node:assert/strict';
import {capitalArchitectureShapes,paintCapitalArchitecture} from '../js/world/render/CapitalArchitecture.js';
import {propCoversHero} from '../js/world/propVisibility.js';
import {projectSurface} from '../js/world/surface.js';

const base={x:390,y:490,height:52,groundFootprint:[{x:352,y:469},{x:428,y:469},{x:428,y:511},{x:352,y:511}]};
function graphics(){
 const g={paints:[],strokes:[]};
 g.setDepth=depth=>{g.depth=depth;return g;};g.setPosition=(x,y)=>{g.x=x;g.y=y;return g;};
 g.fillStyle=(color,alpha)=>{g.fill=[color,alpha];return g;};
 g.fillPoints=(points,closed)=>{g.paints.push({points,closed,c:g.fill[0]});return g;};
 g.lineStyle=(width,color,alpha)=>{g.line=[width,color,alpha];return g;};
 g.strokePoints=(points,closed)=>{g.strokes.push({points,closed,c:g.line[1]});return g;};
 return g;
}
test('capital stone walls, towers and four themed roofs align to the actual footprint and are drawn once',()=>{
 const finish=[];
 for(const id of ['forest','north','ancient','desert']){
  const content={id,minX:0,minY:0,width:1500,height:1500};
  for(const kind of ['capitalWall','capitalTower','capitalHouse']){
   const d={...base,kind},image=graphics(),scene={add:{graphics:()=>image}},result=paintCapitalArchitecture(scene,content,d,700);
   assert.equal(image.depth,700);
   assert.ok(image.paints.length>14&&image.strokes.length>9,id+kind);
   assert.ok(image.paints.every(o=>o.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))));
   const shape=capitalArchitectureShapes(content,d),centre=projectSurface(d.x,d.y,content);
   assert.ok(result.covered(centre.x,centre.y-42),kind+' coverage follows the solid center');
   assert.equal(result.covered(result.bounds.x+1,result.bounds.y+1),false);
   assert.equal(propCoversHero({...result,depth:700}, {x:centre.x,y:centre.y+5},615),true);
   assert.equal(propCoversHero({...result,depth:700}, {x:centre.x,y:centre.y+5},760),false);
   assert.ok(shape.top[0].y===shape.footprint[0].y-d.height);
   if(kind==='capitalHouse')finish.push(image.paints[1].c);
  }
 }
 assert.equal(new Set(finish).size,4,'each region has its own stone palette');
});

test('medieval designs use distinct silhouettes and become static sprites without losing the depth mask',()=>{
 const styles={forest:'moss-keep',north:'snow-hold',ancient:'old-citadel',desert:'sand-fort'};
 const silhouettes=new Set();
 for(const [id,style] of Object.entries(styles)){
  const content={id,minX:0,minY:0,width:1500,height:1500};
  const d={...base,kind:'capitalHouse',style,height:103};
  const g=graphics(),sprite={setOrigin(n){this.origin=n;return this;},setDepth(n){this.depth=n;return this;}};
  let baked,dead=false;
  g.generateTexture=(...args)=>{baked=args;return g;};
  g.destroy=()=>{dead=true;};
  const scene={textures:{},make:{graphics:options=>{assert.equal(options.add,false);return g;}},
   add:{image:(x,y,key)=>Object.assign(sprite,{x,y,key})}};
  const result=paintCapitalArchitecture(scene,content,d,700,'static-art');
  assert.deepEqual(baked,['static-art',result.bounds.width,result.bounds.height]);
  assert.equal(result.image,sprite);assert.equal(result.textureKey,'static-art');
  assert.equal(sprite.depth,700);assert.equal(sprite.origin,0);assert.ok(dead);
  assert.ok(g.paints.length>90,'masonry has individual stones');
  assert.ok(g.paints.every(o=>o.points.every(p=>p.x>=0&&p.x<=result.bounds.width&&p.y>=0&&p.y<=result.bounds.height)),'no clipped pixels');
  const at=projectSurface(d.x,d.y,content);
  assert.ok(result.covered(at.x,at.y-53));
  silhouettes.add(g.paints.map(p=>p.points.length).join(','));
 }
 assert.equal(silhouettes.size,4);
});
