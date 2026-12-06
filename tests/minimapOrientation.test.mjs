import test from 'node:test';
import assert from 'node:assert/strict';
import {Minimap,minimapBearing,minimapPoint} from '../js/ui/Minimap.js';
import {MinimapTerrain} from '../js/ui/MinimapTerrain.js';
import {MapPanel} from '../js/ui/MapPanel.js';
import {mapPlayerBearing} from '../js/world/mapPresentation.js';
import {makeMapProjection} from '../js/ui/RegionMapArt.js';
import {project,screenDirection} from '../js/world/projection.js';
import {bridgeLayout,channelOutline} from '../js/world/regionalBridges.js';

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const samePoint=(a,b)=>{close(a.x,b.x);close(a.y,b.y);};
const onBearing=(dx,dy,angle)=>close(dx*Math.sin(angle)-dy*Math.cos(angle),0);
const center={x:60,y:60};
const origin={x:1200,y:1500,hp:100};
const vectors=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];

test('all eight joystick directions share minimap orientation and match the camera’s ground projection',()=>{
 for(const [x,y] of vectors){
  const axis=screenDirection(x,y);
  const marker={x:origin.x+axis.x*900,y:origin.y+axis.y*900};
  const p=minimapPoint(marker,origin),dx=p.x-60,dy=p.y-60;
  assert.equal(Math.abs(dx)<1e-9?0:Math.sign(dx),x);
  assert.equal(Math.abs(dy)<1e-9?0:Math.sign(dy),y);
  const projected=project(axis.x*900,axis.y*900);
  close(dx,projected.x/15);close(dy,projected.y/15);
  onBearing(dx,dy,minimapBearing(axis.x,axis.y));
  // A static marker translates opposite the hero's travel on the scrolling map.
  samePoint(minimapPoint(origin,marker),{x:60-dx,y:60-dy});
 }
});

function recordDraw(scene,clientWidth=120,clientHeight=120){
 let path=[];
 const draw={fills:[],strokes:[],rotations:[],scales:[],clips:[]};
 const context={clearRect(){},resetTransform(){},save(){},restore(){},ellipse(){},createRadialGradient(){return {addColorStop(){}};},clip(){draw.clips.push(path);},fillRect(){},
  beginPath(){path=[];},closePath(){},arc(x,y,r){path.push({x,y,r});},
  moveTo(x,y){path.push({x,y});},lineTo(x,y){path.push({x,y});},
  fill(){draw.fills.push({style:this.fillStyle,path});},stroke(){draw.strokes.push({style:this.strokeStyle,path});},
  translate(){},scale(x,y){draw.scales.push({x,y});},rotate(a){draw.rotations.push(a);},strokeText(){},fillText(){}};
 const canvas={dataset:{},clientWidth,clientHeight,setAttribute(){}};
 const terrain={bitmap:null,draw(_c,content,hero,aspect){
  if(content.dungeon)return false;
  MinimapTerrain.prototype.rebuild.call({scene,context,canvas:{width:352,height:352},bitmap:null,rebuilds:0},content,{...hero,aspect});
  return true;
 }};
 Minimap.prototype.update.call({scene,canvas,context,terrain});
 return {canvas,...draw};
}

test('outdoor water, roads, bridges, dungeon pins and nearby enemies use the shared basis',()=>{
 const left=screenDirection(-1,0),dungeon={id:'a',x:origin.x+left.x*180,y:origin.y+left.y*180};
 const enemy={id:'m',x:origin.x,y:origin.y+130,hp:8,alive:true};
 const far={id:'far',x:origin.x,y:origin.y+351,hp:8,alive:true};
 const road={id:'mine-road',from:{x:650,y:origin.y},to:{x:1800,y:origin.y},width:70};
 const content={id:'fixture',width:2400,height:2600,river:{baseX:1200,amplitude:0,halfWidth:40},roads:[road],dungeons:[dungeon]};
 const bearing=Math.atan2(left.y,left.x);
 const draw=recordDraw({hero:origin,regionContent:content,monsters:{monsters:[enemy,far]},facing:bearing,language:'ru'});
 const pin=draw.fills.find(o=>o.style==='#d3a9ff').path[0];
 samePoint(pin,{x:48,y:60});
 samePoint(draw.fills.find(o=>o.style==='#e17d65').path[0],minimapPoint(enemy,origin));
 assert.deepEqual(JSON.parse(draw.canvas.dataset.monsterIds),[enemy.id]);
 const water=channelOutline(content,Math.max(0,origin.y-2070),Math.min(content.height,origin.y+2070),32,8);
 // The cached landscape is 28 logical pixels larger on all sides.
 const patchPoint=p=>{const q=minimapPoint(p,origin);return {x:q.x+28,y:q.y+28};};
 samePoint(draw.fills.find(o=>o.style==='#396879').path[0],patchPoint(water[0]));
 const roadArcs=draw.fills.find(o=>o.style==='#dcc59e').path.filter(p=>p.r);
 samePoint(roadArcs[0],patchPoint(road.to));
 samePoint(roadArcs[1],patchPoint(road.from));
 const bridge=bridgeLayout(content)[0];
 assert.ok(bridge);
 close(draw.rotations[0],minimapBearing(bridge.ux,bridge.uy));
 close(Math.cos(draw.rotations.at(-1)),-1);
 assert.deepEqual(draw.clips,[ [{...center,r:59}] ]);
});

test('inside dungeons, projected floor corners follow both corridors and centered player marker',()=>{
 const r={x:1050,y:1450,width:400,height:170};
 const content={id:'dungeon-fixture',dungeon:true,name:'Interior',roads:[],walkableRects:[r]};
 const up=screenDirection(0,-1);
 const draw=recordDraw({hero:origin,regionContent:content,facing:Math.atan2(up.y,up.x),language:'ru'});
 const floor=draw.fills.find(o=>o.style==='#74705a').path;
 const corners=[r,{x:r.x+r.width,y:r.y},{x:r.x+r.width,y:r.y+r.height},{x:r.x,y:r.y+r.height}];
 assert.equal(floor.length,4);
 floor.forEach((p,i)=>samePoint(p,minimapPoint(corners[i],origin)));
 close(draw.rotations.at(-1),-Math.PI/2);
});


test('both player arrows point in exactly the eight rendered directions, without changing map coordinates',()=>{
 const regionContent={id:'fixture',width:20000,height:20000,river:false,roads:[]};
 for(const [width,height,minimapWidth,minimapHeight] of [[844,390,120,90],[740,320,96,72],[915,412,100,100]]){
  for(const [x,y] of vectors){
   const axis=screenDirection(x,y),facing=Math.atan2(axis.y,axis.x),scene={hero:origin,regionContent,facing,language:'ru'};
   const draw=recordDraw(scene,minimapWidth,minimapHeight);
   const miniAngle=draw.rotations.at(-1),compensation=draw.scales.at(-1);
   const miniVisible=[Math.cos(miniAngle)*minimapWidth*compensation.x,Math.sin(miniAngle)*minimapHeight*compensation.y];
   const attrs={},player={dataset:{},setAttribute(k,v){attrs[k]=v;}},coordinates={textContent:''};
   const projection=makeMapProjection(regionContent,width,height),at=projection.point(origin);
   MapPanel.prototype.updatePlayer.call({scene,player,coordinates,projection});
   assert.ok(attrs.transform.startsWith(`translate(${at.x} ${at.y}) rotate(`));
   const dest={x:origin.x+axis.x*500,y:origin.y+axis.y*500},p=projection.point(dest),m=minimapPoint(dest,origin,minimapWidth/minimapHeight);
   for(const [dx,dy] of [[p.x-at.x,p.y-at.y],[(m.x-60)*minimapWidth,(m.y-60)*minimapHeight]]){
    onBearing(dx,dy,Math.atan2(y,x));assert.ok(dx*x+dy*y>0);
   }
   assert.deepEqual(player.dataset,{worldX:origin.x,worldY:origin.y});
   assert.equal(coordinates.textContent,'X 1200 / Y 1500');
   const fullAngle=Number(/rotate\(([^)]+)\)/.exec(attrs.transform)[1])*Math.PI/180;
   close(Math.cos(fullAngle),Math.cos(miniAngle));
   close(Math.sin(fullAngle),Math.sin(miniAngle));
   onBearing(...miniVisible,Math.atan2(y,x));
   assert.ok(x*miniVisible[0]+y*miniVisible[1]>0);
  }
 }
 assert.equal(mapPlayerBearing(undefined),-Math.PI/2);
});

test('map arrows follow the rendered attack and skill pose, not stale travel facing',()=>{
 const scene={facing:1,rig:{lastVisualAngle:Math.PI},hero:origin,regionContent:{id:'fixture',width:20000,height:20000,river:false,roads:[]},language:'ru'};
 close(recordDraw(scene).rotations.at(-1),Math.PI);
 const player={dataset:{},setAttribute(key,value){this[key]=value;}};
 MapPanel.prototype.updatePlayer.call({scene,player,coordinates:{},projection:makeMapProjection({width:20000,height:20000},844,390)});
 assert.match(player.transform,/rotate\(180\)$/);
});
