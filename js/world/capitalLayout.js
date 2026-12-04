import {blocksPoint,lineClear} from '../combat/geometry.js';
import {CHUNK_SIZE,describeChunk,regionRoads,riverBlocked,capitalNaturalKey} from './chunkGeometry.js';
import {surfaceDepth} from './surface.js';
import {regionGatheringNodes} from './gatheringData.js';

export const CAPITAL_TOWN_IDS=Object.freeze({forest:'riverhaven',north:'frostford',ancient:'dawncamp',desert:'caravanOasis'});
const HALF=500,SEGMENT=100;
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
 const props=[],add=(prop,clearance=12)=>{if(fits(prop,clearance)){props.push(prop);return true;}return false;};
 for(let side=0;side<4;side++){
  const horizontal=side%2===0,offset=side<2?-HALF:HALF;
  for(let n=0;n<2*HALF/SEGMENT;n++){
   const along=-HALF+SEGMENT*(n+.5),x=town.x+(horizontal?along:offset),y=town.y+(horizontal?offset:along);
   const acceptable=add(makeProp(content,town,'capitalWall',`wall-${side}-${n}`,x,y,horizontal?SEGMENT:24,horizontal?24:SEGMENT,47,'wall'));
   if(!acceptable)for(const [i,d] of [-25,25].entries()){
    add(makeProp(content,town,'capitalWall',`wall-${side}-${n}-${i}`,x+(horizontal?d:0),y+(horizontal?0:d),horizontal?50:24,horizontal?24:50,47,'wall'));
   }
  }
 }
 for(const sx of [-1,1])for(const sy of [-1,1])add(makeProp(content,town,'capitalTower',`tower-${sx}-${sy}`,town.x+sx*HALF,town.y+sy*HALF,54,54,88,'tower'));
 // Inner stone district. Alternate ordinary buildings and substantial halls
 // with room between them for pedestrian approaches, NPCs and paved arteries.
 let buildings=0;
 for(const dy of [-350,-230,-110,110,230,350])for(const dx of [-345,-210,-75,75,210,345]){
  const hall=(dx===-210||dx===210)&&Math.abs(dy)===230;
  const p=makeProp(content,town,'capitalHouse',`building-${buildings}`,town.x+dx,town.y+dy,hall?102:76,hall?85:63,hall?116:72,hall?'hall':'house');
  // Keep a full player-width lane between a new house and a legacy wall.
  if(add(p,26))buildings++;
 }
 // One taller public landmark even when no wide hall plot fit (e.g. oasis).
 const houses=props.filter(p=>p.decoration.kind==='capitalHouse');
 if(houses.length&&!houses.some(p=>p.decoration.style==='hall')){
  const landmark=houses.reduce((a,b)=>Math.hypot(a.decoration.x-town.x,a.decoration.y-town.y)<Math.hypot(b.decoration.x-town.x,b.decoration.y-town.y)?a:b);
  Object.assign(landmark.decoration,{style:'hall',height:101});
 }
 const capitalClearedScenery=new Set();
 for(const {d,o} of scenery)if(props.some(p=>{
  const c=p.decoration.groundFootprint;
  if(blocksPoint(p.obstacle,o.x,o.y,8))return true;
  return c.some((a,i)=>!lineClear(a,c[(i+1)%c.length],[o],8));
 }))capitalClearedScenery.add(capitalNaturalKey(d));
 return {...content,capital:{townId:town.id,x:town.x,y:town.y,halfSize:HALF},capitalProps:props,capitalClearedScenery};
}
