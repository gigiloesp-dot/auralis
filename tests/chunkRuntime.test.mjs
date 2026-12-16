import test from 'node:test';
import assert from 'node:assert/strict';
import {ChunkWorld} from '../js/world/ChunkWorld.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {DUNGEONS,createDungeonContent} from '../js/dungeons/dungeonSystem.js';
import {project,unproject,screenDirection} from '../js/world/projection.js';
import {projectSurface} from '../js/world/surface.js';
function sceneMock(){
 const textures=new Set(),alive=new Set(),context=new Proxy({},{get:(target,key)=>target[key]??(()=>context)});
 const camera={backgroundColor:{rgba:'rgba(38,59,57,1)'},setBackgroundColor(value){this.backgroundColor.rgba=value;}};
 const object=()=>{const children=[],o=new Proxy({destroy(){if(!alive.has(o))return;alive.delete(o);for(const child of children)child.destroy();},add(nodes){children.push(...(Array.isArray(nodes)?nodes:[nodes]));return o;},generateTexture(key){textures.add(key);return o;}},{get:(target,key)=>key in target?target[key]:(...args)=>o});alive.add(o);return o;};
 return {language:'ru',cameras:{main:camera},add:new Proxy({container(x,y){return Object.assign(object(),{x,y});}},{get:(target,key)=>target[key]??object}),make:{graphics:object},textures:{exists:k=>textures.has(k),remove:k=>textures.delete(k),get:()=>({getSourceImage:()=>({})}),createCanvas(key){textures.add(key);return {context,add(){},refresh(){}};}},texturesSet:textures,alive};
}
test('isometric projection has exact inverse and touch axes match screen direction',()=>{
 for(const [x,y]of [[0,0],[12000,300],[14000,14000]]){const p=project(x,y,15000),back=unproject(p.x,p.y,15000);assert.ok(Math.abs(back.x-x)<1e-8&&Math.abs(back.y-y)<1e-8);}
 const right=screenDirection(1,0),up=screenDirection(0,-1);assert.ok(right.x>0&&right.y<0);assert.ok(up.x<0&&up.y<0);
});
test('a bridge deck at a chunk origin does not lift the entire ground tile and expose its far edges',()=>{
 const x=8192,y=8192,size=512;
 const content={id:'seam-fixture',width:10000,height:10000,river:{baseX:x,amplitude:0,halfWidth:32},
  roads:[{from:{x:x-200,y},to:{x:x+200,y},width:80}]};
 const world=new ChunkWorld(sceneMock(),content);
 assert.ok(project(x,y,content.height).y-projectSurface(x,y,content).y>30,'fixture must put the ground anchor under a raised deck');
 for(const [cx,cy] of [[16,16],[17,16],[16,17],[17,17]]){
  world.load(cx,cy);
  const ground=world.chunks.get(cx+','+cy).objects[0];
  const expected=project(cx*size,cy*size,content.height);
  assert.deepEqual({x:ground.x,y:ground.y},expected,'ground tiles remain in the same plane under the crossing');
 }
 world.destroy();
});
test('full region traversal loads and evicts real chunk objects and textures without growth',()=>{
 for(const id of ['forest','north','ancient']){
  const content={...getRegionContent(id),dungeons:DUNGEONS.filter(d=>d.region===id)},scene=sceneMock(),world=new ChunkWorld(scene,content);const shared=scene.texturesSet.size;let peak=0;
  const positions=[...content.npcs,...content.camps,...content.bosses,...content.portals,...content.dungeons];
  for(let x=100;x<content.width;x+=1600)for(let y=100;y<content.height;y+=1600)positions.push({x,y});
  for(const p of positions){world.update(p);peak=Math.max(peak,world.chunks.size);assert.ok(world.chunks.size<45);const entrances=[...scene.texturesSet].filter(k=>k.startsWith('auralis-dungeon-cave-'));assert.ok(entrances.length<=1,'one shared entrance painting per region');const props=new Set([...world.chunks.values()].flatMap(c=>c.propTextures||[]));for(const key of props)assert.ok(scene.texturesSet.has(key),'missing live prop texture '+key);assert.equal(scene.texturesSet.size,world.chunks.size+shared+entrances.length+props.size);}
  for(const npc of content.npcs){world.update(npc);assert.equal(world.isWalkable(npc.x,npc.y),true,npc.id);}
  const entrances=[...scene.texturesSet].filter(k=>k.startsWith('auralis-dungeon-cave-'));assert.equal(entrances.length,1);world.destroy();assert.equal(scene.texturesSet.size,shared+entrances.length);assert.equal(scene.alive.size,0);assert.ok(peak>0);
 }
});
test('all dungeon entry and exit rooms create and destroy bounded chunk scenes',()=>{
 for(const d of DUNGEONS)for(const difficulty of ['easy','medium','hard']){
  const c=createDungeonContent(d.id,difficulty),scene=sceneMock(),world=new ChunkWorld(scene,c);
  const shared=scene.texturesSet.size;assert.equal(scene.cameras.main.backgroundColor.rgba,'#100e17');
  for(const room of c.rooms){const p={x:room.x+160,y:room.y+140};world.update(p);assert.equal(world.isWalkable(p.x,p.y),true);assert.ok(world.chunks.size<45);}
  world.destroy();assert.equal(scene.alive.size,0);assert.equal(scene.texturesSet.size,shared);
  assert.equal(scene.cameras.main.backgroundColor.rgba,'rgba(38,59,57,1)');
 }
});
