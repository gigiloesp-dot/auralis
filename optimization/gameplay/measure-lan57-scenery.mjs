import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
if(process.argv.length!==3)throw new Error('Usage: node measure-lan57-scenery.mjs ISOLATED_LAN57_CANDIDATE');
const game=pathToFileURL(resolve(process.argv[2],'game/js/world')+'/');
const {getRegionContent}=await import(new URL('regionContent.js',game));
const {describeChunk,CHUNK_SIZE}=await import(new URL('chunkGeometry.js',game));
const {outdoorSceneryPairs,forestFootprint}=await import(new URL('outdoorScenery.js',game));
const q=(xs,p)=>+xs[Math.floor((xs.length-1)*p)].toFixed(2);
function stats(content) {
  let total=0; const pairs=[];
  for(let y=0;y*CHUNK_SIZE<content.height;y++)for(let x=0;x*CHUNK_SIZE<content.width;x++){
    const c=describeChunk(content,x,y);
    total+=c.decorations.length;
    const decorations=new Set(c.decorations), obstacles=new Set(c.obstacles);
    for(const pair of outdoorSceneryPairs(c)){
      assert(decorations.has(pair.decoration));
      assert(obstacles.has(pair.obstacle));
      pairs.push(pair);
    }
  }
  assert(pairs.length>1);
  // Decoration anchors are used for centre spacing; collision footprint
  // circles are used for a separate, conservative clearance estimate.
  const footprints=pairs.map(forestFootprint), centres=pairs.map(p=>p.decoration), center=[], clearance=[];
  for(let i=0;i<centres.length;i++){
    const a=centres[i], A=footprints[i];let d=Infinity,g=Infinity;
    for(let j=0;j<centres.length;j++)if(i!==j){
      const b=centres[j],B=footprints[j];
      d=Math.min(d,(a.x-b.x)**2+(a.y-b.y)**2);
      g=Math.min(g,Math.hypot(A.x-B.x,A.y-B.y)-A.r-B.r);
    }
    center.push(Math.sqrt(d));clearance.push(g);
  }
  center.sort((a,b)=>a-b);clearance.sort((a,b)=>a-b);
  return {total,count:pairs.length,center:[0,.1,.5,.9].map(p=>q(center,p)),circleGap:[0,.1,.5,.9].map(p=>q(clearance,p)),piecesUnder50:clearance.filter(x=>x<50).length};
}
for(const id of ['forest','north','ancient','desert']){
  const content=getRegionContent(id),current=stats(content);
  // Forest-only comparison disables the additional spacing pass while
  // preserving the first, four-map ambient scenery pruning pass.
  const noForestSpacing=id==='forest'?stats({...content,forestSpacingRevision:0}):null;
  const {width:w,height:h}=content;
  // At least floor(N/2) centres must meet a median target. Their discs of
  // radius target/2 do not intersect, and fit in an expanded map rectangle.
  const n=Math.floor(current.count/2),A=n*Math.PI/4-1;
  const upper=((w+h)+Math.sqrt((w+h)**2+4*A*w*h))/(2*A);
  console.log(JSON.stringify({id,w,h,current,noForestSpacing,optimisticMedianCeiling:+upper.toFixed(2),currentTimesFour:+(4*current.center[2]).toFixed(2)}));
}
