import test from 'node:test';
import assert from 'node:assert/strict';
import {roadSurfacePalette,roadSurfaceModel,paintRoadSurface,bridgeSurfaceModel,paintProjectedBridge} from '../js/world/render/RoadSurface.js';
const chunk={x:0,y:0,width:512,height:512};
const content={id:'forest',width:18000,height:18000,river:{baseX:256,amplitude:0,halfWidth:24}};
const roads=[{id:'main',from:{x:0,y:256},to:{x:1000,y:256},width:80},{id:'branch',from:{x:256,y:256},to:{x:256,y:500},width:36,secondary:true}];
const recorder=()=>({calls:[],fillStyle(color,alpha){this.color=color;this.alpha=alpha;return this;},fillPoints(points,closed){this.calls.push({type:'polygon',color:this.color,alpha:this.alpha,points,closed});return this;},fillCircle(x,y,r){this.calls.push({type:'cap',color:this.color,alpha:this.alpha,x,y,r});return this;},lineStyle(width,color,alpha){this.line={width,color,alpha};return this;},strokePoints(points,closed){this.calls.push({type:'rail',points,closed,...this.line});return this;}});

test('road shoulders compose before every bed so a branch cannot paint a dark stripe across the main road',()=>{
 const g=recorder(),model=paintRoadSurface(g,content,chunk,roads);
 const firstOpaque=g.calls.findIndex(c=>c.alpha===1);assert.ok(firstOpaque>0);
 const lateShoulder=g.calls.slice(firstOpaque).find(c=>c.alpha===.42||c.alpha===.18);assert.equal(lateShoulder,undefined);
 assert.equal(model.layers[2].length,2);assert.ok(g.calls.some(c=>c.type==='cap'&&c.alpha===1&&c.x===256&&c.y===256),'opaque round joint at branch');
 assert.ok(g.calls.some(c=>c.type==='polygon'&&c.alpha<.4&&c.points.length===7),'real irregular grit/wear detail');
});

test('terrain paint is deterministic and world anchored across chunk boundaries without modifying route points',()=>{
 const saved=structuredClone(roads),a=roadSurfaceModel(content,chunk,roads),b=roadSurfaceModel(content,{...chunk,x:512},roads),again=roadSurfaceModel(content,chunk,roads);
 assert.deepEqual(a,again);assert.deepEqual(roads,saved);
 assert.deepEqual(a.layers,b.layers,'bands are the same world geometry before each chunk clipping');
 const ids=details=>details.map(d=>JSON.stringify(d));const overlap=ids(a.details).filter(d=>ids(b.details).includes(d));assert.ok(overlap.length>0,'same edge details cross the 512px boundary');
 const left=recorder(),right=recorder();paintRoadSurface(left,content,chunk,roads);paintRoadSurface(right,content,{...chunk,x:512},roads);
 const polygonL=left.calls.find(c=>c.type==='polygon'),polygonR=right.calls.find(c=>c.type==='polygon');assert.equal(polygonR.points.length,polygonL.points.length);for(let i=0;i<polygonR.points.length;i++){assert.ok(Math.abs(polygonR.points[i].x+512-polygonL.points[i].x)<1e-9);assert.ok(Math.abs(polygonR.points[i].y-polygonL.points[i].y)<1e-9);}
});

test('all four biome families have distinct surfaces and the snow to ash transition changes gradually',()=>{
 const palettes=['forest','north','ancient','desert'].map(id=>roadSurfacePalette({...content,id},2000,3000));assert.equal(new Set(palettes.map(p=>p.bed)).size,4);
 const north={...content,id:'north'},boundary=north.width*.7+Math.sin(3000/1900)*north.width*.014+Math.sin(3000/730)*north.width*.005;
 const p=roadSurfacePalette(north,boundary,3000),left=roadSurfacePalette(north,boundary-1,3000),right=roadSurfacePalette(north,boundary+1,3000);
 for(const shift of [0,8,16])assert.ok(Math.abs(((left.bed>>shift)&255)-((right.bed>>shift)&255))<=1);
 assert.notEqual(p.bed,roadSurfacePalette(north,boundary-1000,3000).bed);assert.notEqual(p.bed,roadSurfacePalette(north,boundary+1000,3000).bed);
});

test('surface shoulders stay within four world units of authored width and narrow trails retain their original centre',()=>{
 const model=roadSurfaceModel(content,chunk,[roads[1]]);
 for(let layer=0;layer<3;layer++)for(const shape of model.layers[layer])for(const p of shape.points)assert.ok(Math.abs(p.x-256)<=roads[1].width/2+4.01);
 const inner=model.layers[2][0];assert.ok(inner.points.some(p=>p.x<256)&&inner.points.some(p=>p.x>256));assert.deepEqual(inner.caps.map(({x,y})=>({x,y})),[roads[1].from,roads[1].to]);
});

test('bridge deck follows actual crossing angle and spans both water banks with continuous approach',()=>{
 const riverX=()=>256,bridge={x:256,y:256,angle:Math.PI/4,width:44},model=bridgeSurfaceModel(content,bridge,riverX);
 assert.ok(Math.abs((bridge.x-Math.cos(bridge.angle)*model.before)-256)>=32);assert.ok(Math.abs((bridge.x+Math.cos(bridge.angle)*model.after)-256)>=32);
 const rail=model.rails[0],angle=Math.atan2(rail[1].y-rail[0].y,rail[1].x-rail[0].x);assert.ok(Math.abs(angle-bridge.angle)<1e-9);assert.ok(model.planks.length>=6);
 const g=recorder(),project=(x,y)=>({x:x-y,y:(x+y)/2});paintProjectedBridge(g,content,bridge,project,riverX);assert.equal(g.calls.filter(c=>c.type==='rail').length,2);assert.equal(g.calls.filter(c=>c.type==='polygon').length,model.planks.length+1);assert.ok(g.calls.every(c=>c.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))));
});
