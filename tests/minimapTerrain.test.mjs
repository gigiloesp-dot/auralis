import test from 'node:test';
import assert from 'node:assert/strict';
import {minimapRoadSegments,paintMinimapRoadNetwork} from '../js/ui/MinimapTerrain.js';
test('overlapping main roads, side roads and dead ends share one casing and one union fill',()=>{
 const segments=[{a:{x:10,y:15},b:{x:70,y:15},width:5},{a:{x:40,y:15},b:{x:70,y:35},width:1.6},{a:{x:40,y:15},b:{x:70,y:15},width:2.4}];
 const frames=[];let commands;
 const c={beginPath(){commands=[];},fill(rule){frames.push({rule,color:this.fillStyle,commands});}};
 for(const op of ['moveTo','lineTo','arc','closePath'])c[op]=(...args)=>commands.push([op,...args]);
 paintMinimapRoadNetwork(c,segments);
 assert.equal(frames.length,2);
 for(const frame of frames){
  assert.equal(frame.rule,'nonzero');assert.equal(frame.commands.filter(v=>v[0]==='closePath').length,3);
  assert.equal(frame.commands.filter(v=>v[0]==='arc').length,6);
 }
 assert.notEqual(frames[0].color,frames[1].color);
 assert.ok(frames[0].commands.find(v=>v[0]==='arc')[3]>frames[1].commands.find(v=>v[0]==='arc')[3]);
});
test('road input stays in original map coordinates, includes true edges, and excludes distant paths',()=>{
 const roads=[
  {id:'long',from:{x:-10,y:2},to:{x:190,y:2},width:100},
  {id:'branch',from:{x:49,y:2},to:{x:49,y:160},width:40},
  {id:'distant',from:{x:900,y:900},to:{x:1500,y:1500},width:100}
 ];
 const segments=minimapRoadSegments({id:'forest',width:2000,height:2000,roads},p=>p);
 assert.equal(segments.length,2);assert.deepEqual(segments[0].a,roads[0].from);assert.deepEqual(segments[1].a,roads[1].from);
 assert.ok(segments[0].width>segments[1].width);
});
