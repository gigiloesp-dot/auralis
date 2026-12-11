import {sarvelWaterPolygons} from '../world/sarvelTown.js';
import {bridgeLayout,channelOutline} from '../world/regionalBridges.js';
import {citadelMapGeometry} from '../world/riverhavenCitadel.js';
import {regionRoads} from '../world/chunkGeometry.js';
import {roadDisplayWidth} from '../world/render/RoadCurves.js';
import {climateAt} from '../world/climate.js';
import {project} from '../world/projection.js';

const EDGE=176,PAD=(EDGE-120)/2,C=EDGE/2,RATIO=2;
const trees=new Set(['oak','pine','cypress','palm','charredTree','snowPine']);
const hash=(x,y,n=0)=>{const a=Math.sin(Math.floor(x)*.713+Math.floor(y)*1.733+n*3.377)*4312.316;return a-Math.floor(a);};
const dot=(c,x,y,rx,ry,col)=>{c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();};
const colors={
 forest:{bank:'#86ae9d',deep:'#396879',leaves:['#345940','#617655','#a7a371']},
 north:{bank:'#b6c8c8',deep:'#456f82',leaves:['#395760','#6f8b8d','#c2cdc7']},
 ancient:{bank:'#a5a9a4',deep:'#465f77',leaves:['#4a5740','#72795e','#a6a18a']},
 desert:{bank:'#b4b88e',deep:'#417e7c',leaves:['#496845','#7d9457','#adb771']}
};
const point=(p,h,aspect)=>{const q=project(p.x-h.x,p.y-h.y);return {x:C+q.x/15,y:C+q.y*aspect/15};};
function stroke(c,points,xy,w,color,closed=false){
 c.strokeStyle=color;c.lineWidth=w;c.beginPath();
 for(const [i,p] of points.entries()){const q=xy(p);if(i)c.lineTo(q.x,q.y);else c.moveTo(q.x,q.y);}
 if(closed)c.closePath();c.stroke();
}
function polygon(c,points,xy,color){
 c.fillStyle=color;c.beginPath();for(const [i,p] of points.entries()){const q=xy(p);if(i)c.lineTo(q.x,q.y);else c.moveTo(q.x,q.y);}c.closePath();c.fill();
}
export function minimapRoadSegments(content,projectPoint,size=EDGE){
 return regionRoads(content).flatMap(r=>{
  const a=projectPoint(r.from),b=projectPoint(r.to);
  if(Math.max(a.x,b.x)<-5||Math.min(a.x,b.x)>size+5||Math.max(a.y,b.y)<-5||Math.min(a.y,b.y)>size+5)return [];
  return [{a,b,width:Math.max(.92,Math.min(7,roadDisplayWidth(r)/20))}];
 });
}
function capsule(ctx,{a,b,width},extra){
 const r=width/2+extra,d=Math.atan2(b.y-a.y,b.x-a.x);
 const x=Math.cos(d-Math.PI/2)*r,y=Math.sin(d-Math.PI/2)*r;
 ctx.moveTo(a.x+x,a.y+y);ctx.lineTo(b.x+x,b.y+y);
 ctx.arc(b.x,b.y,r,d-Math.PI/2,d+Math.PI/2);
 ctx.lineTo(a.x-x,a.y-y);ctx.arc(a.x,a.y,r,d+Math.PI/2,d+Math.PI*1.5);
 ctx.closePath();
}
export function paintMinimapRoadNetwork(ctx,segments){
 if(!segments.length)return;
 // One solid union for each pass. Overlapping branch segments contribute
 // no extra opacity or internal stroke, even when their widths differ.
 for(const [extra,color] of [[.66,'#715e48'],[0,'#dcc59e']]){
  ctx.beginPath();
  for(const s of segments)capsule(ctx,s,extra);
  ctx.fillStyle=color;ctx.fill('nonzero');
 }
}
function terrain(ctx,bitmap,h,content,aspect,xy){
 if(bitmap){
  const a=Math.SQRT1_2/15,b=a*aspect/2,dx=C-a*(h.x-h.y),dy=C-b*(h.x+h.y);
  ctx.save();ctx.setTransform(a*RATIO,b*RATIO,-a*RATIO,b*RATIO,dx*RATIO,dy*RATIO);
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  ctx.drawImage(bitmap,0,0,content.width,content.height);ctx.restore();
 }
 for(let j=Math.floor((h.y-2010)/330);j*330<h.y+2010;j++)for(let i=Math.floor((h.x-2010)/330);i*330<h.x+2010;i++){
  const q=xy({x:i*330+hash(i,j)*230,y:j*330+hash(j,i,3)*210});
  if(q.x<-20||q.y<-20||q.x>EDGE+20||q.y>EDGE+20)continue;
  const r=8+hash(i,j,7)*14,g=ctx.createRadialGradient(q.x,q.y,0,q.x,q.y,r);
  g.addColorStop(0,hash(i,j,4)>.51?'#c3a57342':'#15271854');g.addColorStop(1,'#0000');
  ctx.fillStyle=g;ctx.fillRect(q.x-r,q.y-r,2*r,2*r);
 }
}
function props(ctx,world,h,xy,t){
 const visible=[];
 for(const chunk of world?.chunkWorld?.chunks?.values()||[])for(const d of chunk.data.decorations)if(Math.hypot(d.x-h.x,d.y-h.y)<1850)visible.push(d);
 visible.sort((a,b)=>a.x+a.y-b.x-b.y);
 for(const d of visible){
  const q=xy(d);if(q.x<-8||q.y<-8||q.x>EDGE+8||q.y>EDGE+8)continue;
  if(trees.has(d.kind)){
   const r=(d.kind==='oak'?2.9:2.35)*(d.scale||1);
   dot(ctx,q.x+1.25,q.y+1.1,r*1.08,r*.69,'#1720197d');
   dot(ctx,q.x,q.y-.34,r,r*.75,t.leaves[0]);
   for(let i=0;i<5;i++){
    const a=hash(d.x,d.y,i+13)*Math.PI*2,f=.26+hash(d.y,d.x,i+7)*.23,rx=r*(.36+hash(d.x,d.y,i+41)*.30);
    dot(ctx,q.x+Math.cos(a)*r*f-.23,q.y+Math.sin(a)*r*f*.70-.45,rx,rx*.74,t.leaves[1]+(i%2?'91':'65'));
   }
   dot(ctx,q.x-r*.33,q.y-r*.46,r*.30,r*.22,t.leaves[2]+'64');
  }else if(d.groundFootprint){
   const ps=d.groundFootprint;
   polygon(ctx,ps.map(p=>({x:p.x+24,y:p.y+27})),xy,'#19202591');
   polygon(ctx,ps,xy,d.kind==='capitalTower'?'#47736a':d.kind==='capitalHouse'?'#7b6648':d.kind==='capitalStall'?'#a3845d':d.kind==='capitalWall'?(d.style==='brastok-palisade'?'#88634c':'#bdb196'):d.kind==='capitalFountain'?'#76ada5':'#b0a387');
   stroke(ctx,ps.slice(0,3),xy,.52,'#ebd3a776');
  }else if(d.kind==='rock'||d.kind==='cliff'){
   dot(ctx,q.x+.5,q.y+.7,2.1,1.3,'#22241e80');dot(ctx,q.x,q.y,1.6,1.05,'#95917b');
  }
 }
}
function citadel(ctx,content,xy){
 const data=citadelMapGeometry(content);if(!data)return;
 const ink={moat:'#38646c',island:'#a79d80',bridge:'#d9c4a0'};
 for(const part of ['moat','island','bridge']){
  const ps=data[part];polygon(ctx,ps,xy,ink[part]);
  stroke(ctx,ps,xy,part==='moat'?1.06:.49,part==='moat'?'#89abadb8':'#e5d6a38c',true);
 }
 const {x,y}=content.riverhavenCitadel;
 const upper=[[x-512,y-405],[x-122,y-405],[x-122,y+405],[x-512,y+405]].map(([x,y])=>({x,y}));
 polygon(ctx,upper,xy,'#c8b693');stroke(ctx,[upper[1],upper[2]],xy,1.2,'#766950');
 for(let i=0;i<5;i++){const o=x-118+i*31;stroke(ctx,[{x:o,y:y-83},{x:o,y:y+83}],xy,.57,'#efe0b3c0');}
}
export class MinimapTerrain{
 constructor(scene){this.scene=scene;this.canvas=document.createElement('canvas');this.canvas.width=this.canvas.height=EDGE*RATIO;this.context=this.canvas.getContext('2d');this.generation=0;this.revision=0;this.rebuilds=0;}
 region(content){
  if(content.id===this.regionId)return;
  this.release();this.regionId=content.id;
  const token=this.generation,controller=this.controller=new AbortController();
  if(typeof createImageBitmap!=='function')return;
  fetch('./assets/maps/'+content.id+'-wide.webp',{signal:controller.signal})
   .then(r=>r.ok?r.blob():Promise.reject(r.status)).then(b=>createImageBitmap(b,{resizeWidth:900,resizeHeight:900,resizeQuality:'high'}))
   .then(b=>{if(token!==this.generation){b.close();return;}this.bitmap=b;this.revision++;})
   .catch(()=>{}); // fallback is still playable and preserves exact vectors.
 }
 draw(ctx,content,hero,aspect){
  if(!this.context)return false;
  if(content.dungeon){if(this.regionId)this.release();return false;}
  this.region(content);
  const old=this.anchor,d=old&&project(old.x-hero.x,old.y-hero.y);
  if(!old||old.aspect!==aspect||old.revision!==this.revision||Math.abs(d.x/15)>17||Math.abs(d.y*aspect/15)>17){
   this.anchor={x:hero.x,y:hero.y,aspect,revision:this.revision};this.rebuild(content,this.anchor);
  }
  const drift=project(this.anchor.x-hero.x,this.anchor.y-hero.y);
  ctx.drawImage(this.canvas,-PAD+drift.x/15,-PAD+drift.y*aspect/15,EDGE,EDGE);
  return true;
 }
 rebuild(content,h){
  this.rebuilds++;
  const c=this.context,t=colors[content.id]||colors.forest,xy=p=>point(p,h,h.aspect);
  c.resetTransform();c.clearRect(0,0,this.canvas.width,this.canvas.height);c.scale(RATIO,RATIO);
  const base=climateAt(content,h.x,h.y)?.color||content.palette?.ground||0x384f30;
  c.fillStyle='#'+base.toString(16).padStart(6,'0');c.fillRect(0,0,EDGE,EDGE);
  terrain(c,this.bitmap,h,content,h.aspect,xy);
  const river=channelOutline(content,Math.max(0,h.y-2070),Math.min(content.height,h.y+2070),32,8);
  if(river.length){polygon(c,river,xy,t.deep);stroke(c,river,xy,1,t.bank,true);}
  paintMinimapRoadNetwork(c,minimapRoadSegments(content,xy));
  citadel(c,content,xy);
  if(content.sarvel)for(const ps of sarvelWaterPolygons(content.sarvel)){polygon(c,ps,xy,'#317c79');stroke(c,ps,xy,.62,'#8bd6bf',true);}
  props(c,this.scene.world,h,xy,t);
  for(const b of bridgeLayout(content)){
   const q=xy(b);if(q.x<-5||q.y<-5||q.x>EDGE+5||q.y>EDGE+5)continue;
   const projected=project(b.ux,b.uy),angle=Math.atan2(projected.y*h.aspect,projected.x);
   c.save();c.translate(q.x,q.y);c.rotate(angle);
   c.strokeStyle='#e3d0a8';c.lineWidth=.85;c.beginPath();c.moveTo(-4,-2);c.lineTo(4,-2);c.moveTo(-4,2);c.lineTo(4,2);c.moveTo(-3,-3);c.lineTo(-3,3);c.moveTo(3,-3);c.lineTo(3,3);c.stroke();c.restore();
  }
 }
 release(){this.generation++;this.controller?.abort();this.controller=null;this.bitmap?.close();this.bitmap=null;this.anchor=null;this.regionId=null;}
 destroy(){this.release();this.canvas.width=this.canvas.height=0;}
}
