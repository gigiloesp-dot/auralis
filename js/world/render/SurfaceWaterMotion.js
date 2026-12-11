import {sarvelRippleBasins} from '../sarvelTown.js';
import {biomeZones} from '../biomes.js';
import {channelHalfWidth,channelX,oasisBridge} from '../regionalBridges.js';
import {CITADEL, citadelFor} from '../riverhavenCitadel.js';
import {projectTerrain} from '../surface.js';
import {capitalArchitectureShapes} from './CapitalArchitecture.js';
import {dungeonWaterBasins} from './DungeonInteriorArt.js';

const PHASES=3, STEP_MS=42, CYCLE_MS=2750, SLIDE=8;
const GROUND_WATER_DEPTH=-99500;
const TINT={forest:0xa7e3cc,north:0xc2edff,ancient:0xb8e0cb,desert:0xb3ffe0};
const SQRT2=Math.SQRT2;
const noise=(a,b)=>{const v=Math.sin(a*127.1+b*311.7)*43758.5453;return v-Math.floor(v);};

const overlaps=(c,x,y,rx,ry)=>x+rx>=c.x&&x-rx<=c.x+c.width&&y+ry>=c.y&&y-ry<=c.y+c.height;
const inChunk=(c,x,y)=>x>=c.x&&x<c.x+c.width&&y>=c.y&&y<c.y+c.height;

function channelRipples(content,chunk,out) {
 const oasis=oasisBridge(content);
 if(!TINT[content.id]||content.arena||content.dungeon||(!oasis&&content.river===false))return;
 const y0=Math.max(chunk.y,oasis?oasis.y-378:0);
 const y1=Math.min(chunk.y+chunk.height,oasis?oasis.y+378:content.height);
 if(y0>=y1)return;
 // Sample the chunk's actual channel widths so the dry chunks do no actor work.
 const rows=Math.floor(y0/23);
 for(let i=rows;i*23<y1;i++){
  const y=i*23+noise(i,5)*15;
  if(y<y0||y>=y1)continue;
  const half=channelHalfWidth(content,y),center=channelX(content,y);
  if(half<13||!overlaps(chunk,center,y,half,1))continue;
  const lanes=half<40?2:half<98?3:4;
  for(let j=0;j<lanes;j++){
   const k=i*7+j, yy=y+(noise(k,3)-.5)*12;
   const lane=(j+.5)/lanes*1.6-.8+(noise(k,7)-.5)*.24;
   const len=12+noise(k,9)*26, bend=(noise(k,4)-.5)*.25;
   const curve=Array.from({length:5},(_,v)=>{
    const t=v/4, py=yy+(t-.5)*len;
    return {x:channelX(content,py)+(lane+bend*Math.sin(t*Math.PI))*channelHalfWidth(content,py),y:py};
   });
   if(!inChunk(chunk,curve[2].x,yy))continue;
   // Position changes continuously inside these limits, not across the shore.
   const safe=curve.every(({x,y})=>[-SLIDE,0,SLIDE].every(dy=>{
    const ty=y+dy;
    return ty>=0&&ty<=content.height&&Math.abs(x-channelX(content,ty))<channelHalfWidth(content,ty)-4;
   }));
   if(safe)out.push({kind:'flow',phase:(i+j)%PHASES,color:TINT[content.id],points:curve,width:.75+noise(k,11)*1.1});
  }
  // Bank eddies are short, broken and less frequent than the main current.
  // Keep the entire stroke inside the bank for every interpolated position.
  if(i%3===0&&half>=38){
   const side=i%2?-1:1,span=9+noise(i,9)*14;
   const points=Array.from({length:6},(_,j)=>{
    const t=j/5,yy=y+t*span,ratio=side*(.83+.07*Math.sin(Math.PI*t)+.014*Math.sin(t*7));
    return {x:channelX(content,yy)+ratio*channelHalfWidth(content,yy),y:yy};
   });
   if(inChunk(chunk,points[2].x,points[2].y)&&points.every(({x,y})=>[-SLIDE,0,SLIDE].every(dy=>{
    const yy=y+dy;
    return yy>=0&&yy<=content.height&&Math.abs(x-channelX(content,yy))<channelHalfWidth(content,yy)-3;
   })))out.push({kind:'flow',foam:true,phase:i/3%PHASES,color:0xe9f9e9,points,width:1.04});
  }
 }
}

function poolRipples(chunk,out,{x,y,rx,ry,contains,color,step=36}) {
 if(!overlaps(chunk,x,y,rx,ry))return;
 for(let j=Math.floor((Math.max(y-ry,chunk.y)-step*.23)/step);j*step<Math.min(y+ry,chunk.y+chunk.height)+step*.23;j++){
  for(let i=Math.floor((Math.max(x-rx,chunk.x)-step*.23)/step);i*step<Math.min(x+rx,chunk.x+chunk.width)+step*.23;i++){
   const px=i*step+(noise(i,j)-.5)*step*.46,py=j*step+(noise(j,i)-.5)*step*.46;
   if(!inChunk(chunk,px,py))continue;
   const len=8+noise(i+j,i)*16;
   // In isometric projection a world (dx,-dx) line runs horizontally.
   const curve=Array.from({length:5},(_,v)=>{const u=(v/4-.5)*len,w=2.5*Math.sin(Math.PI*v/4);return {x:px+u+w,y:py-u+w};});
   if(!curve.every(({x,y})=>[-2.2,0,2.2].every(dx=>contains(x+dx,y-dx))))continue;
   out.push({kind:'pool',phase:Math.abs(i*13+j*7)%PHASES,color,points:curve,width:1.2+noise(i,j+1)*1.2});
  }
 }
}

function fountainRipples(content,chunk,out) {
 for(const d of chunk.decorations||[]){
  if(d.kind!=='capitalFountain')continue;
  const shape=capitalArchitectureShapes(content,d);
  if(!shape)continue;
  const center=shape.footprint.reduce((p,q)=>({x:p.x+q.x/4,y:p.y+q.y/4}),{x:0,y:0});
  const depth=(d.contactDepth??d.x+d.y)+.08;
  for(let i=0;i<10;i++){
   const a=2*Math.PI*i/10,dx=Math.cos(a),dy=Math.sin(a);
   const p={x:center.x+dx*4,y:center.y-34+dy*3},
     q={x:center.x+dx*12,y:center.y-35+dy*6},
     r={x:center.x+dx*23,y:center.y-10+dy*12};
   // Successive shimmer segments trace the existing painted water jets.
   const arcs=[p,q,{x:(q.x+r.x)/2,y:(q.y+r.y)/2},r];
   for(let j=0;j<3;j++)out.push({
    kind:'jet',phase:(j+i)%PHASES,color:0xdfefea,screen:true,depth,points:arcs.slice(j,j+2),width:1.55
   });
  }
 }
}

export function chunkWaterRipples(content,chunk){
 if(content.arena)return [];
 const out=[];
 if(content.dungeon){
  for(const {x,y,side,heroRoom,color} of dungeonWaterBasins(content)){
   if(!inChunk(chunk,x,y))continue;
   const d=(heroRoom?1.13:.88)*Math.SQRT1_2;
   // Same world-plane affine transform as the painted cistern basin.
   for(let j=0;j<PHASES;j++){
    const points=Array.from({length:5},(_,i)=>{
     const u=-13+6.5*i,v=-17+j*1.3+Math.sin(i*Math.PI/4)*1.3;
     return {x:x+d*side*u+2*d*v,y:y-d*side*u+2*d*v};
    });
    out.push({kind:'pool',phase:j,color,points,width:1.35});
   }
  }
  return out;
 }
 channelRipples(content,chunk,out);
 const c=citadelFor(content),a=CITADEL;
 if(c)poolRipples(chunk,out,{x:c.x,y:c.y,rx:a.outerX,ry:a.outerY,step:27,color:0x9fe0d4,
  contains:(x,y)=>{
   const u=x-c.x,v=y-c.y;
   return Math.abs(u)<a.outerX-9&&Math.abs(v)<a.outerY-9&&Math.abs(u)/a.outerX+Math.abs(v)/a.outerY<1.77
    &&(u<a.left-19||u>a.right+19||v<a.top-19||v>a.bottom+19);
  }});
 if(content.id==='desert')for(const z of biomeZones(content)){
  if(z.type!=='oasis'||z.labelOnly)continue;
  const x=z.x+z.rx*.55,y=z.y-z.ry*.4,rx=z.rx*.21,ry=z.ry*.175;
  poolRipples(chunk,out,{x,y,rx,ry,color:TINT.desert,contains:(px,py)=>((px-x)/(rx-6))**2+((py-y)/(ry-6))**2<1});
 }
 if(content.sarvel)for(const basin of sarvelRippleBasins(content))poolRipples(chunk,out,basin);
 fountainRipples(content,chunk,out);
 return out;
}

export class SurfaceWaterMotion {
 constructor(scene,content,{media=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')}={}){
  this.scene=scene;this.content=content;this.media=media;this.chunks=new Map();this.lastStep=-Infinity;this.reduced=!!media?.matches;
 }
 addChunk(key,chunk){
  if(this.chunks.has(key)||typeof this.scene.add?.graphics!=='function')return;
  const ripples=chunkWaterRipples(this.content,chunk);
  if(ripples.length===0)return;
  const groups=new Map();
  for(const ripple of ripples){
   const id=ripple.kind+':'+ripple.phase+':'+(ripple.depth??GROUND_WATER_DEPTH);
   let node=groups.get(id);
   if(!node){
    const graphics=this.scene.add.graphics().setDepth(ripple.depth??GROUND_WATER_DEPTH);
    node={graphics,kind:ripple.kind,phase:ripple.phase};
    groups.set(id,node);this.paintMotion(node,this.scene.time?.now??0);
   }
   const points=ripple.screen?ripple.points:ripple.points.map(p=>projectTerrain(p.x,p.y,this.content));
   const g=node.graphics;
   if(ripple.kind==='jet'){
    g.lineStyle(ripple.width*2,ripple.color,.17).strokePoints(points,false);
    g.lineStyle(ripple.width,ripple.color,.72).strokePoints(points,false);
    continue;
   }
   g.lineStyle(ripple.width*2.7,ripple.color,ripple.foam?.17:.12).strokePoints(points,false);
   g.lineStyle(ripple.width,ripple.color,ripple.foam?.77:.50).strokePoints(points.slice(1,-1),false);
   if(ripple.foam)g.lineStyle(ripple.width*.58,ripple.color,.86).strokePoints(points.slice(2,4),false);
  }
  this.chunks.set(key,[...groups.values()]);
 }
 paintMotion({graphics,kind,phase},now){
  if(this.reduced){graphics.setAlpha(.36).setPosition(0,0);return;}
  const t=(now/CYCLE_MS+phase/PHASES)%1;
  graphics.setAlpha(.08+.68*Math.sin(Math.PI*t)**2);
  if(kind==='flow'){
   const dy=(2*t-1)*SLIDE;
   graphics.setPosition(-dy/SQRT2,dy/(2*SQRT2));
  }else if(kind==='pool')graphics.setPosition(3*Math.sin(t*Math.PI*2),0);
 }
 update(now=this.scene.time?.now??globalThis.performance?.now()??0){
  if(!this.chunks.size)return;
  const reduced=!!this.media?.matches;
  if(reduced===this.reduced&&(reduced||now>=this.lastStep&&now-this.lastStep<STEP_MS))return;
  this.reduced=reduced;this.lastStep=now;
  for(const nodes of this.chunks.values())for(const node of nodes)this.paintMotion(node,now);
 }
 removeChunk(key){
  for(const {graphics} of this.chunks.get(key)||[])graphics.destroy();
  this.chunks.delete(key);
 }
 destroy(){for(const key of this.chunks.keys())this.removeChunk(key);}
}
