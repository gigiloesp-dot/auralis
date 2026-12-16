import {buildEldorasTown} from './eldorasTown.js';
import {buildSarvelTown} from './sarvelTown.js';
import {buildBrastokTown} from './brastokTown.js';
import {buildRiverhavenCitadel} from './riverhavenCitadel.js';
import {blocksPoint,lineClear} from '../combat/geometry.js';
import {CHUNK_SIZE,describeChunk,regionRoads,riverBlocked,capitalNaturalKey} from './chunkGeometry.js';
import {surfaceDepth} from './surface.js';
import {regionGatheringNodes} from './gatheringData.js';

export const CAPITAL_TOWN_IDS=Object.freeze({forest:'riverhaven',north:'frostford',ancient:'dawncamp',desert:'caravanOasis'});
const HALF=500,SEGMENT=100;
// Same district and gates; different building traditions and outlines.
const architecture={
 forest:{castle:'moss-keep',w:118,d:87,h:104,fence:'fallen',wall:32},
 north:{castle:'snow-hold',w:106,d:92,h:111,fence:'timber',wall:53},
 ancient:{castle:'old-citadel',w:136,d:76,h:119,fence:'fallen',wall:39},
 desert:{castle:'sand-fort',w:121,d:78,h:87,fence:'sandstone',wall:35}
};
const natural=new Set(['oak','pine','cypress','palm','charredTree','snowPine','rock','lavaRock','snowRock','cactus','cliff','ice']);
const rectangle=(x,y,w,h)=>[
 {x:x-w/2,y:y-h/2},{x:x+w/2,y:y-h/2},{x:x+w/2,y:y+h/2},{x:x-w/2,y:y+h/2}
];
const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
function makeProp(content,town,kind,label,x,y,w,h,height,style){
 const groundFootprint=rectangle(x,y,w,h),id=town.id+'-capital-'+label;
 const obstacle={id,x,y,kind,r:Math.hypot(w/2,h/2),minX:x-w/2,minY:y-h/2,maxX:x+w/2,maxY:y+h/2,polygons:[groundFootprint],flightBlocked:true};
 const decoration={id,x,y,kind,scale:1,r:obstacle.r,groundFootprint,height,style,
  contactDepth:Math.max(...groundFootprint.map(p=>surfaceDepth(content,p.x,p.y)))};
 return {decoration,obstacle};
}

export function addCapital(content,dungeons=[]){
 const town=content.towns.find(t=>t.id===CAPITAL_TOWN_IDS[content.id]);
 if(!town)return content;
 if(content.id==='forest')return buildRiverhavenCitadel(content,town);
 if(content.id==='north')return buildBrastokTown(content,town);
 if(content.id==='ancient')return buildEldorasTown(content,town);
 if(content.id==='desert')return buildSarvelTown(content,town);
 const routes=regionRoads(content),around=a=>Math.hypot(a.x-town.x,a.y-town.y)<HALF*2;
 const nearbyRoutes=routes.filter(r=>Math.max(r.from.x,r.to.x)>=town.x-HALF-200&&Math.min(r.from.x,r.to.x)<=town.x+HALF+200&&Math.max(r.from.y,r.to.y)>=town.y-HALF-200&&Math.min(r.from.y,r.to.y)<=town.y+HALF+200);
 // Dungeon approaches are intentionally off-road and not drawn as new
 // trails. Preserve the existing Frostford approach through the south wall.
 const unmarkedApproaches=town.id==='frostford'?[{from:{x:1750.73,y:2133.59},to:{x:1230,y:2850}}]:[];
 const areas=[
  {...town.spawn,r:108},
  ...(content.npcs||[]).filter(around).map(a=>({...a,r:90})),
  ...(content.receivers||[]).filter(around).map(a=>({...a,r:80})),
  ...(content.portals||[]).filter(around).map(a=>({...a,r:72})),
  ...dungeons.filter(a=>a.region===content.id&&around(a)).map(a=>({...a,r:180})),
  ...regionGatheringNodes(content.id).filter(around).flatMap(a=>[{...a,r:90},...(a.approach?[{...a.approach,r:90}]:[])]),
  ...(content.bosses||[]).filter(around).map(a=>({...a,r:150})),
  ...(content.camps||[]).filter(around).flatMap(a=>[{...a,r:100},...(a.spawns||[]).filter(around).map(s=>({...s,r:78}))])
 ];
 const nearbyObstacles=[],scenery=[];
 for(let cy=Math.floor((town.y-HALF-225)/CHUNK_SIZE);cy<=Math.floor((town.y+HALF+225)/CHUNK_SIZE);cy++)
  for(let cx=Math.floor((town.x-HALF-225)/CHUNK_SIZE);cx<=Math.floor((town.x+HALF+225)/CHUNK_SIZE);cx++)
   {
    const {decorations,obstacles}=describeChunk(content,cx,cy);
    for(const [i,o] of obstacles.entries()){
     const d=decorations[i];
     if(d&&natural.has(d.kind)&&d.kind===o.kind)scenery.push({d,o});
     else nearbyObstacles.push(o);
    }
   }
 const fits=(prop,clearance=12)=>{
  const o=prop.obstacle,{groundFootprint:c}=prop.decoration;
  if(c.some(p=>p.x<70||p.y<70||p.x>content.width-70||p.y>content.height-70))return false;
  if(nearbyRoutes.some(r=>!lineClear(r.from,r.to,[o],r.width/2+28)))return false;
  if(unmarkedApproaches.some(r=>!lineClear(r.from,r.to,[o],24)))return false;
  if(areas.some(a=>blocksPoint(o,a.x,a.y,a.r)))return false;
  // Sample the foundation including its edges, preserving terrain and legacy
  // contacts rather than overwriting props or extending the clearing.
  for(let u=0;u<=1;u+=.25)for(let v=0;v<=1;v+=.25){
   const p=lerp(lerp(c[0],c[1],u),lerp(c[3],c[2],u),v);
   if(riverBlocked(content,p.x,p.y,clearance)||nearbyObstacles.some(b=>blocksPoint(b,p.x,p.y,clearance)))return false;
  }
  return true;
 };
 const design=architecture[content.id],props=[];
 const add=(prop,clearance=12)=>{
  const o=prop.obstacle;
  if(props.some(({obstacle:b})=>b.minX<o.maxX&&b.maxX>o.minX&&b.minY<o.maxY&&b.maxY>o.minY)||!fits(prop,clearance))return false;
  props.push(prop);return true;
 };
 for(let side=0;side<4;side++){
  const horizontal=side%2===0,offset=side<2?-HALF:HALF;
  for(let n=0;n<2*HALF/SEGMENT;n++){
   const along=-HALF+SEGMENT*(n+.5),x=town.x+(horizontal?along:offset),y=town.y+(horizontal?offset:along);
   const broken=(n*7+side*3)%11,thickness=design.fence==='timber'?20:24;
   // Demolished stretches are actually shorter or absent, not a painted hole
   // in an invisible wall. Gaps left by existing roads still take priority.
   if(design.fence==='fallen'&&broken===0)continue;
   const height=design.wall-(design.fence==='fallen'?broken%5*5:design.fence==='sandstone'?broken%4*4:0);
   const segment=(length,delta,label)=>add(makeProp(content,town,'capitalWall',label,x+(horizontal?delta:0),y+(horizontal?0:delta),horizontal?length:thickness,horizontal?thickness:length,height,design.fence));
   const span=design.fence==='fallen'&&broken===3?54:100;
   if(!segment(span,0,`wall-${side}-${n}`))for(const [i,d] of [-25,25].entries())segment(50,d,`wall-${side}-${n}-${i}`);
  }
 }
 const plots=[-350,-230,-110,110,230,350].flatMap(dy=>[-345,-210,-75,75,210,345].map(dx=>({dx,dy})));
 // Pick a central reachable plot on the same road network and keep exactly
 // one fortified landmark, not a hall or a second corner keep.
 const ranked=[...plots].sort((a,b)=>(a.dx*a.dx+a.dy*a.dy)-(b.dx*b.dx+b.dy*b.dy));
 let castlePlot;
 for(const scale of [1,.84,.72]){
  castlePlot=ranked.find(({dx,dy})=>add(makeProp(content,town,'capitalHouse','castle',town.x+dx,town.y+dy,design.w*scale,design.d*scale,design.h,design.castle),26));
  if(castlePlot)break;
 }
 let buildings=0;
 for(const {dx,dy} of plots){
  if(castlePlot&&Math.abs(dx-castlePlot.dx)<95&&Math.abs(dy-castlePlot.dy)<75)continue;
  const variant=(Math.abs(dx*3+dy*7)%7+(dx>0?1:0))%3;
  const [w,d,h]=[[72,60,44],[66,62,47],[77,56,40]][variant];
  if(add(makeProp(content,town,'capitalHouse',`building-${buildings}`,town.x+dx,town.y+dy,w,d,h,`cottage-${variant}`),26))buildings++;
 }
 const capitalClearedScenery=new Set();
 for(const {d,o} of scenery)if(props.some(p=>{
  const c=p.decoration.groundFootprint;
  if(blocksPoint(p.obstacle,o.x,o.y,8))return true;
  return c.some((a,i)=>!lineClear(a,c[(i+1)%c.length],[o],8));
 }))capitalClearedScenery.add(capitalNaturalKey(d));
 return {...content,capital:{townId:town.id,x:town.x,y:town.y,halfSize:HALF},capitalProps:props,capitalClearedScenery};
}
