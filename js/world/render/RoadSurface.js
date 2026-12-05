import {climateAt,climateBoundary} from '../climate.js';

const mix=(a,b,t)=>{let c=0;for(const shift of [16,8,0])c|=Math.round(((a>>shift)&255)*(1-t)+((b>>shift)&255)*t)<<shift;return c;};
const blend=(a,b,t)=>Object.fromEntries(Object.keys(a).map(k=>[k,typeof a[k]==='number'?mix(a[k],b[k],t):t<.5?a[k]:b[k]]));
const WOODLAND={edge:0x727247,bed:0x9b8b62,light:0xc3ae7c,stone:0x928b70,shade:0x626448,kind:'earth'};
const RUINS={edge:0x73775c,bed:0x96917b,light:0xc4bca0,stone:0xb2ac97,shade:0x626955,kind:'cobble'};
const SNOW={edge:0xd1dce0,bed:0xafbfc5,light:0xe3edf0,stone:0x93a6af,shade:0x849da5,kind:'snow'};
const ASH={edge:0x514b43,bed:0x70685a,light:0xa1937a,stone:0x8b8170,shade:0x3f403d,kind:'ash'};
const SAND={edge:0xd9b86e,bed:0xc9ab6d,light:0xf0d699,stone:0xb09566,shade:0x9f895d,kind:'sand'};

// The same location always has the same surface, including the 700px climate
// blend. Adjacent chunk bakes do not choose their palette from a chunk centre.
export function roadSurfacePalette(content,x,y){
 if(content.id==='forest'||content.id==='north'){
  const t=Math.max(0,Math.min(1,.5+(x-climateBoundary(content,y))/700));
  return blend(content.id==='forest'?WOODLAND:SNOW,content.id==='forest'?RUINS:ASH,t);
 }
 if(content.id==='desert')return SAND;
 const climate=climateAt(content,x,y);
 if(content.id==='ancient'&&climate){const base=climate.type==='ruinfield'||climate.type==='wastes'?RUINS:WOODLAND;return {...base,edge:mix(base.edge,climate.color,.28),bed:mix(base.bed,climate.color,.22),light:mix(base.light,climate.color,.12)};}
 return {...WOODLAND,bed:content.palette?.road??WOODLAND.bed};
}
const noise=(x,y)=>Math.sin((x+y*2)/63)*.35+Math.sin((x*3-y)/113)*.25;
const hash=text=>{let n=2166136261;for(const c of text)n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0;};
const random=seed=>{let n=seed>>>0;return()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};};
const ellipse=(x,y,rx,ry,angle,jitter=0)=>Array.from({length:7},(_,i)=>{const t=i*Math.PI*2/7,r=1+Math.sin(i*3.7+jitter)*.14,px=Math.cos(t)*rx*r,py=Math.sin(t)*ry*r;return{x:x+Math.cos(angle)*px-Math.sin(angle)*py,y:y+Math.sin(angle)*px+Math.cos(angle)*py};});
const overlaps=(x,y,pad,c)=>x+pad>=c.x&&y+pad>=c.y&&x-pad<=c.x+c.width&&y-pad<=c.y+c.height;

function band(road,extra){
 const a=road.from,b=road.to,dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);if(length<.01)return null;
 const nx=-dy/length,ny=dx/length,h=road.width/2,count=Math.max(1,Math.ceil(length/24)),left=[],right=[];
 for(let i=0;i<=count;i++){const t=i/count,x=a.x+dx*t,y=a.y+dy*t,r=h*(.97+noise(x,y)*.025)+extra;left.push({x:x+nx*r,y:y+ny*r});right.push({x:x-nx*r,y:y-ny*r});}
 return {points:[...left,...right.reverse()],caps:[{...a,r:h*(.97+noise(a.x,a.y)*.025)+extra},{...b,r:h*(.97+noise(b.x,b.y)*.025)+extra}]};
}

// Small ephemeral paint descriptions, built only for segments intersecting a
// loaded chunk. No world-sized raster, persistent canvas or per-frame work.
export function roadSurfaceModel(content,chunk,roads){
 const layers=[[],[],[]],details=[];
 for(const road of roads){
  const a=road.from,b=road.to,dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);if(length<.01)continue;
  const palette=roadSurfacePalette(content,(a.x+b.x)/2,(a.y+b.y)/2);
  for(const [index,extra,color,alpha]of [[0,4,palette.edge,.18],[1,1.7,palette.edge,.42],[2,0,palette.bed,1]]){const shape=band(road,extra);layers[index].push({...shape,color,alpha,roadId:road.id});}
  const seed=road.id+':'+a.x+':'+a.y+':'+b.x+':'+b.y,angle=Math.atan2(dy,dx),nx=-dy/length,ny=dx/length,count=Math.max(1,Math.ceil(length/18)*Math.max(1,Math.min(4,Math.ceil(road.width/42))));
  for(let i=0;i<count;i++){
   const r=random(hash(seed+':'+i)),t=(i+.2+r()*.6)/count,cx=a.x+dx*t,cy=a.y+dy*t,p=roadSurfacePalette(content,cx,cy),offset=(r()-.5)*road.width*.76,x=cx+nx*offset,y=cy+ny*offset;
   if(!overlaps(x,y,18,chunk))continue;
   const cobble=p.kind==='cobble',stone=cobble||r()<.26,rx=stone?(cobble?4+r()*4:1.5+r()*2.5):5+r()*8,ry=stone?(cobble?2.5+r()*2.5:1+r()*1.5):1.8+r()*2;
   details.push({points:ellipse(x,y,rx,ry,angle+(r()-.5)*.7,r()*7),color:stone?p.stone:p.light,alpha:stone?.46:.23,kind:stone?'stone':'wear',roadId:road.id});
   // Leaf litter, pale snow grit, ash or sand granules interrupt straight road
   // boundaries without enlarging the visual walking surface beyond 4px.
   if(i%2===0){const side=r()<.5?-1:1,e=road.width/2-1,x=cx+nx*e*side,y=cy+ny*e*side;details.push({points:ellipse(x,y,1.5+r()*2,1+r(),angle+r(),r()*7),color:p.shade,alpha:.23,kind:'edge-grit',roadId:road.id});}
  }
 }
 return {layers,details};
}
const local=(points,c)=>points.map(p=>({x:p.x-c.x,y:p.y-c.y}));
export function paintRoadSurface(g,content,chunk,roads){
 const model=roadSurfaceModel(content,chunk,roads);
 // All shoulders precede all beds, rather than outlining every segment in
 // turn. Branches/crossings therefore share one uninterrupted dirt surface.
 for(const layer of model.layers)for(const shape of layer){g.fillStyle(shape.color,shape.alpha).fillPoints(local(shape.points,chunk),true);for(const p of shape.caps)g.fillCircle(p.x-chunk.x,p.y-chunk.y,p.r);}
 for(const p of model.details)g.fillStyle(p.color,p.alpha).fillPoints(local(p.points,chunk),true);
 return model;
}

export function bridgeSurfaceModel(content,bridge,riverX){
 const angle=bridge.angle||0,dx=Math.cos(angle),dy=Math.sin(angle),nx=-dy,ny=dx,half=(content.river?.halfWidth??24)+8;
 const reach=sign=>{for(let d=12;d<=640;d+=4){const x=bridge.x+dx*d*sign,y=bridge.y+dy*d*sign;if(Math.abs(x-riverX(content,y))>=half)return d+8;}return 648;};
 const before=reach(-1),after=reach(1),width=(bridge.width||60)+8,h=width/2;
 const point=(along,across)=>({x:bridge.x+dx*along+nx*across,y:bridge.y+dy*along+ny*across});
 const quad=(lo,hi,pad=0)=>[point(lo,-h-pad),point(hi,-h-pad),point(hi,h+pad),point(lo,h+pad)];
 const count=Math.max(1,Math.ceil((before+after)/11)),planks=[];
 for(let i=0;i<count;i++){const lo=-before+(before+after)*i/count,hi=-before+(before+after)*(i+1)/count-.65;planks.push(quad(lo,hi));}
 return {before,after,width,outline:quad(-before-1,after+1,2),planks,rails:[[point(-before,-h),point(after,-h)],[point(-before,h),point(after,h)]]};
}
export function paintProjectedBridge(g,content,bridge,project,riverX){
 const model=bridgeSurfaceModel(content,bridge,riverX),origin=project(bridge.x,bridge.y,content),point=p=>{const q=project(p.x,p.y,content);return{x:q.x-origin.x,y:q.y-origin.y};};
 const snow=roadSurfacePalette(content,bridge.x,bridge.y).kind==='snow',sand=content.id==='desert',dark=sand?0x8e7148:0x65533e,wood=sand?0xb89b66:snow?0xa7a598:0x9a8057,light=sand?0xd2ba87:snow?0xd6ded8:0xcfb68a;
 g.fillStyle(dark,1).fillPoints(model.outline.map(point),true);
 model.planks.forEach((plank,i)=>g.fillStyle(i%3===0?mix(wood,light,.13):wood,1).fillPoints(plank.map(point),true));
 g.lineStyle(1.6,light,.7);for(const rail of model.rails)g.strokePoints(rail.map(point),false);
 return model;
}
