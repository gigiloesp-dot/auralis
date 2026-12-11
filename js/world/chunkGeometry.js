import {eldorasOwned} from './eldorasTown.js';
import {sarvelOwned} from './sarvelTown.js';
import {brastokOwned} from './brastokTown.js';
import {citadelBlocks,citadelFor,citadelOwned} from './riverhavenCitadel.js';
import {consolidateNorthBridgeRoads} from './northBridgeApproaches.js';
import {protectGroundContact} from './trimmedGroundContact.js';
import {reportedSnowRockObstacle,reportedSnowRockClearances} from './snowRockFootprints.js';
import {rockObstacle,rockDrawDepth} from './rockFootprints.js';
import {BUILDING_CHUNK_REACH,buildingObstacle,cityBuildingDrawDepth} from './buildingFootprints.js';
import {blocksPoint,lineClear} from '../combat/geometry.js';
import {bridgeLayout,channelHalfWidth,channelX,inBridgePassage,oasisBridge} from './regionalBridges.js';
import {biomeSidePaths,biomeDecoration,biomeAt} from './biomes.js';
// Deterministic, renderer-independent descriptions. No world-sized geometry cache.
export const CHUNK_SIZE=512;
export const LOAD_DISTANCE=500;
export const UNLOAD_DISTANCE=700;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const distanceToSegment=(p,a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,d=dx*dx+dy*dy,t=d?clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/d,0,1):0;return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);};
const emptyRoads=Object.freeze([]),roadSegmentCache=new WeakMap();
export function regionRoads(content){
 const main=content.roads||emptyRoads,side=biomeSidePaths(content),access=content.accessPaths||emptyRoads,cached=roadSegmentCache.get(content);
 if(cached&&cached.main===main&&cached.side===side&&cached.access===access)return cached.segments;
 const segments=[...main,...side,...access].flatMap((r,i)=>{const points=r.points||[r.from,r.to];return points.slice(1).map((b,j)=>({id:r.id||`road-${i}-${j}`,from:points[j],to:b,width:r.width||70,secondary:r.secondary===true,...(r.accessTrail?{accessTrail:true,goalId:r.goalId,goalKind:r.goalKind}:{})}));}).filter(r=>r.from&&r.to);
 const merged=consolidateNorthBridgeRoads(content,segments);
 roadSegmentCache.set(content,{main,side,access,segments:merged,original:segments});return merged;
}
// Access trails weave through existing decoration; reserving their corridor
// would remove trees and change later decoration choices in the same chunk.
const decorationRoadCache=new WeakMap();
const decorationRoads=content=>{const roads=regionRoads(content),cached=decorationRoadCache.get(roads);if(cached)return cached;const original=roadSegmentCache.get(content).original.filter(r=>!r.accessTrail||content.relocatedCapital==='riverhaven'&&r.id==='aur205-forest-spot-034');decorationRoadCache.set(roads,original);return original;};

export function roadsForChunk(content,chunk){return regionRoads(content).filter(r=>{const pad=r.width;return Math.max(r.from.x,r.to.x)+pad>=chunk.x&&Math.min(r.from.x,r.to.x)-pad<=chunk.x+chunk.width&&Math.max(r.from.y,r.to.y)+pad>=chunk.y&&Math.min(r.from.y,r.to.y)-pad<=chunk.y+chunk.height;});}
export const riverX=(content,y)=>(content.river?.baseX??content.width*.58)+Math.sin(y/(content.river?.wavelength||850))*(content.river?.amplitude??48);
export function riverBlocked(content,x,y,radius=12){
 if(content.dungeon||content.arena)return false;
 if(citadelBlocks(content,x,y,radius))return true;
 const oasis=oasisBridge(content);
 if(!oasis&&content.river===false)return false;
 const half=channelHalfWidth(content,y),distance=Math.abs(x-channelX(content,y));
 if(half<=0||distance>=half+radius)return false;
 // The visible deck, not the underlying road, carries feet over water.
 if(oasis||content.wideRiverRevision===1&&distance<half)return !inBridgePassage(content,x,y,radius);
 if(inBridgePassage(content,x,y,radius))return false;
 // Preserve established shoulders just outside the painted water and the
 // original collision rule for archived placement data.
 return !regionRoads(content).some(road=>distanceToSegment({x,y},road.from,road.to)<=Math.max(10,road.width/2-radius));
}
export function areaFor(hero,camera){const v=camera?.worldView;if(v&&v.width>0&&v.height>0)return {x:v.x,y:v.y,width:v.width,height:v.height};return {x:hero.x,y:hero.y,width:0,height:0};}
export function chunkDistance(cx,cy,area){const x=cx*CHUNK_SIZE,y=cy*CHUNK_SIZE,dx=Math.max(area.x-x-CHUNK_SIZE,x-area.x-area.width,0),dy=Math.max(area.y-y-CHUNK_SIZE,y-area.y-area.height,0);return Math.hypot(dx,dy);}
export function visibleChunkCoordinates(content,area,radius=LOAD_DISTANCE){const result=[];for(let cy=Math.max(0,Math.floor((area.y-radius)/CHUNK_SIZE));cy<=Math.min(Math.ceil(content.height/CHUNK_SIZE)-1,Math.floor((area.y+area.height+radius)/CHUNK_SIZE));cy++)for(let cx=Math.max(0,Math.floor((area.x-radius)/CHUNK_SIZE));cx<=Math.min(Math.ceil(content.width/CHUNK_SIZE)-1,Math.floor((area.x+area.width+radius)/CHUNK_SIZE));cx++)if(chunkDistance(cx,cy,area)<=radius)result.push({cx,cy,key:`${cx},${cy}`});return result;}
function randomFor(region,cx,cy){let seed=2166136261;for(const char of `${region}:${cx}:${cy}`)seed=Math.imul(seed^char.charCodeAt(0),16777619);return ()=>{seed+=0x6D2B79F5;let t=seed;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}
export const capitalNaturalKey=d=>d.kind+':'+d.x+':'+d.y;
const owned=(p,cx,cy)=>Math.floor(p.x/CHUNK_SIZE)===cx&&Math.floor(p.y/CHUNK_SIZE)===cy;
const DECORATION_CLEARANCE=20, LANDMARK_CLEARANCE=25;
const SOUTH_CAPITAL_SCENERY=new Set(['oak','pine','cypress','palm','charredTree','snowPine','rock','lavaRock','snowRock','cactus','cliff','ice','ruin','ruin1','ruin2','ruinHouse','ivyWall','ruinTower','tower','wall']);
export const cityGeometryReach=(content,x,y)=>content.sarvel&&sarvelOwned(content.sarvel,{x,y},120)||content.eldoras&&eldorasOwned(content.eldoras,{x,y},120)?310:0;
function chunkReservations(content,x,y,width,height){
 // Decorations only test points inside this chunk. Discard distant
 // reservations once before generation, retaining the exact distance test.
 const right=x+width,bottom=y+height;
 const nearby=(p,r)=>p.x+r>=x&&p.x-r<=right&&p.y+r>=y&&p.y-r<=bottom;
 const roads=decorationRoads(content).filter(({from,to,width})=>{
  const r=width/2+45+LANDMARK_CLEARANCE;
  return Math.max(from.x,to.x)+r>=x&&Math.min(from.x,to.x)-r<=right&&Math.max(from.y,to.y)+r>=y&&Math.min(from.y,to.y)-r<=bottom;
 });
 const camps=[],spawns=[];
 for(const camp of content.camps||[]){
  if(nearby(camp,145+LANDMARK_CLEARANCE))camps.push(camp);
  for(const spawn of camp.spawns||[])if(nearby(spawn,68+LANDMARK_CLEARANCE))spawns.push(spawn);
 }
 return {roads,camps,spawns};
}
function reserved(content,p,clearance,reservations){
 if(p.x<65||p.y<65||p.x>content.width-65||p.y>content.height-65)return true;
 if(reservations.roads.some(r=>distanceToSegment(p,r.from,r.to)<r.width/2+45+clearance))return true;
 if((content.towns||[]).some(t=>Math.hypot(p.x-(t.x??t.spawn.x),p.y-(t.y??t.spawn.y))<(t.footprintRadius||235)+clearance))return true;
 if((content.npcLayoutAnchors||content.npcs||[]).some(n=>Math.hypot(p.x-n.x,p.y-n.y)<80+clearance))return true;
 if((content.dungeons||[]).some(n=>Math.hypot(p.x-n.x,p.y-n.y)<160+clearance))return true;
 if((content.portals||[]).some(n=>Math.hypot(p.x-n.x,p.y-n.y)<120+clearance))return true;
 if(reservations.camps.some(c=>Math.hypot(c.x-p.x,c.y-p.y)<145+clearance)||reservations.spawns.some(s=>Math.hypot(s.x-p.x,s.y-p.y)<68+clearance))return true;
 if((content.bosses||[]).some(b=>Math.hypot(b.x-p.x,b.y-p.y)<190+clearance))return true;
 if(content.river!==false&&Math.abs(p.x-riverX(content,p.y))<80+clearance)return true;
 return false;
}
const placementCache=new WeakMap();
// Keep an approach into the existing camp clearing, not just its individual
// spawn points. A cluster of larger ruins must not encircle the clearing.
const cityCampApproaches=new Set(['forest-spot-040','forest-spot-063']);
function campApproachRoads(content,roads){
 if(content.id!=='forest')return [];
 return (content.camps||[]).filter(camp=>cityCampApproaches.has(camp.id)).flatMap(camp=>{
  let closest=null,distance=Infinity;
  for(const road of roads){
   const dx=road.to.x-road.from.x,dy=road.to.y-road.from.y,len2=dx*dx+dy*dy;
   const t=len2?clamp(((camp.x-road.from.x)*dx+(camp.y-road.from.y)*dy)/len2,0,1):0;
   const point={x:road.from.x+t*dx,y:road.from.y+t*dy},at=Math.hypot(camp.x-point.x,camp.y-point.y);
   if(at<distance){closest=point;distance=at;}
  }
  return closest?[{from:closest,to:camp,width:68}]:[];
 });
}
function buildingPlacementContext(content,cx,cy){
 const roads=regionRoads(content);let cached=placementCache.get(content);
 if(!cached||cached.roads!==roads){
  const onward=(content.accessApproaches||[]).flatMap(a=>(a.onward||[]).slice(1).map((to,i)=>({from:a.onward[i],to,width:36})));
  cached={roads,lanes:[...roads,...onward,...campApproachRoads(content,roads)],points:[...((content.camps||[]).map(c=>({x:c.x,y:c.y}))),content.spawn,...(content.towns||[]).map(t=>t.spawn||t),...(content.npcLayoutAnchors||content.npcs||[]),...(content.dungeons||[]),...(content.portals||[]),...(content.receivers||[]),...(content.bosses||[]),...(content.camps||[]).flatMap(c=>c.spawns||[])].filter(Boolean)};
  placementCache.set(content,cached);
 }
 const minX=(cx-1)*CHUNK_SIZE,minY=(cy-1)*CHUNK_SIZE,maxX=(cx+2)*CHUNK_SIZE,maxY=(cy+2)*CHUNK_SIZE;
 return {roads:cached.lanes.filter(r=>Math.max(r.from.x,r.to.x)+r.width>=minX&&Math.min(r.from.x,r.to.x)-r.width<=maxX&&Math.max(r.from.y,r.to.y)+r.width>=minY&&Math.min(r.from.y,r.to.y)-r.width<=maxY),
  points:cached.points.filter(p=>p.x>=minX&&p.x<=maxX&&p.y>=minY&&p.y<=maxY)};
}
// Keep authored home anchors untouched. An expanded foundation may be
// narrower than the legacy circle in some directions and wider in others;
// keep the existing safe obstacle on the exceptional trail/spawn overlap.
function safeBuildingObstacle(content,decoration,legacy,nearby,o=buildingObstacle(content,decoration,legacy)){
 if(!o.polygons)return o;
 if(content.aur205Revision===1)return protectGroundContact(o,legacy,nearby);
 if(nearby.points.some(p=>blocksPoint(o,p.x,p.y,25)&&!blocksPoint(legacy,p.x,p.y,25)))return legacy;
 if(nearby.roads.some(r=>!lineClear(r.from,r.to,[o],18)&&lineClear(r.from,r.to,[legacy],18)))return legacy;
 return o;
}
const CITY_BUILDINGS=['ruinHouse','ivyWall','ruinTower'];
const shifts=Array.from({length:16},(_,i)=>(i+1)*32).flatMap(distance=>Array.from({length:16},(_,i)=>[Math.cos(i*Math.PI/8)*distance,Math.sin(i*Math.PI/8)*distance]));
const nearbyPlots=Array.from({length:32},(_,i)=>(i+1)*16).flatMap(distance=>Array.from({length:32},(_,i)=>[Math.cos(i*Math.PI/16)*distance,Math.sin(i*Math.PI/16)*distance]));
const smallPlotShifts=Array.from({length:8},(_,i)=>(i+1)*8).flatMap(distance=>Array.from({length:16},(_,i)=>[Math.cos(i*Math.PI/8)*distance,Math.sin(i*Math.PI/8)*distance]));
function placeBuilding(content,decoration,legacy,cx,cy,nearby,city=false,neighbors=[],minimumScale=decoration.scale){
 const initial=buildingObstacle(content,decoration,legacy);
 if(!initial.polygons)return {decoration,obstacle:initial};
 // Protect road lanes at hero width and leave room to reach a target. If
 // enlargement hits a lane, keep the same sprite and scale but move it to
 // the nearest valid plot in its own chunk (no stream-order dependence).
 const safe=o=>!nearby.roads.some(r=>o.x+(o.r+r.width)<Math.min(r.from.x,r.to.x)||o.x-(o.r+r.width)>Math.max(r.from.x,r.to.x)||o.y+(o.r+r.width)<Math.min(r.from.y,r.to.y)||o.y-(o.r+r.width)>Math.max(r.from.y,r.to.y)?false:!lineClear(r.from,r.to,[o],Math.max(18,r.width/2)))&&
  !nearby.points.some(p=>blocksPoint(o,p.x,p.y,city?28:17));
 if(safe(initial))return {decoration,obstacle:initial};
 for(const candidates of decoration.cityGroundContact?[smallPlotShifts,shifts,nearbyPlots]:[shifts,nearbyPlots])for(const [dx,dy] of candidates){
  const next={...decoration,x:decoration.x+dx,y:decoration.y+dy};
  if(!owned(next,cx,cy)||next.x<65||next.y<65||next.x>content.width-65||next.y>content.height-65||city&&biomeAt(content,next.x,next.y)?.type!=='abandonedCity')continue;
  const spacing=candidates===nearbyPlots?.6:1;
  if(neighbors.some(d=>Math.hypot(d.x-next.x,d.y-next.y)<(d.r+decoration.r+16)*spacing))continue;
  const obstacle=buildingObstacle(content,next,legacy);
  if(safe(obstacle))return {decoration:next,obstacle};
 }
 // In a constrained city plot, prefer keeping the same building at the
 // largest safe scale over cutting it or capping a route.
 for(const factor of [.95,.9,.8,.7,.6,.5]){
  const scale=decoration.scale*factor;if(scale<minimumScale)continue;
  const placed=placeBuilding(content,{...decoration,scale,scaleConstrained:true},legacy,cx,cy,nearby,city,neighbors,scale);
  if(placed)return placed;
 }
 // In a constrained plot, never cap a road or make a quest unreachable.
 return null;
}
const bridgeCache=new WeakMap();
export function bridgeDescriptors(content){
 if(content.dungeon||content.arena)return [];
 if(content.river===false){const b=oasisBridge(content);return b?[b]:[];}
 const roads=regionRoads(content),cached=bridgeCache.get(content);if(cached?.roads===roads&&cached.river===content.river)return cached.bridges;
 const bridges=[];
 for(const road of roads){
  const length=Math.hypot(road.to.x-road.from.x,road.to.y-road.from.y),steps=Math.max(1,Math.ceil(length/40));
  for(let i=1;i<=steps;i++){
   const at=t=>({x:road.from.x+(road.to.x-road.from.x)*t,y:road.from.y+(road.to.y-road.from.y)*t});let lo=(i-1)/steps,hi=i/steps,a=at(lo),b=at(hi);
   if((a.x-riverX(content,a.y))*(b.x-riverX(content,b.y))>0)continue;
   for(let n=0;n<10;n++){const m=(lo+hi)/2,p=at(m);if((a.x-riverX(content,a.y))*(p.x-riverX(content,p.y))<=0)hi=m;else{lo=m;a=p;}}
   const p=at((lo+hi)/2),angle=Math.atan2(road.to.y-road.from.y,road.to.x-road.from.x),existing=bridges.find(b=>Math.hypot(b.x-p.x,b.y-p.y)<100);
   if(!existing)bridges.push({...p,kind:'bridge',angle,width:road.width});
   else if(content.wideRiverRevision===1&&Math.hypot(existing.x-p.x,existing.y-p.y)>7){
    (existing.parallelApproaches??=[]).push({...p,angle,width:road.width});
   }
  }
 }
 bridgeCache.set(content,{roads,river:content.river,bridges});return bridges;
}
export function describeChunk(content,cx,cy){
 const x=cx*CHUNK_SIZE,y=cy*CHUNK_SIZE,width=Math.max(0,Math.min(CHUNK_SIZE,content.width-x)),height=Math.max(0,Math.min(CHUNK_SIZE,content.height-y)),random=randomFor(content.id||content.region||'forest',cx,cy),decorations=[],obstacles=[],legacyDecorations=[],cityPlots=[];
 let nearby,reservations;const placement=()=>nearby??=buildingPlacementContext(content,cx,cy);
 const reservedPlot=(p,clearance)=>reserved(content,p,clearance,reservations??=chunkReservations(content,x,y,width,height));
 if(!content.dungeon){
  const count=content.id==='forest'?20:content.id==='north'?13:11;
  for(let i=0;i<count;i++){
   const p={x:x+random()*width,y:y+random()*height},scale=.75+random()*.45,roll=random();
   if(reservedPlot(p,DECORATION_CLEARANCE))continue;
   const kind=biomeDecoration(content,p.x,p.y,roll);if(!kind)continue;
   const r=(kind==='rock'?19:kind==='ruinHouse'?52:kind==='cliff'||kind==='tower'||kind==='ruinTower'?32:kind==='ice'?20:kind==='wall'||kind.startsWith('ruin')?30:22)*scale;
   if(legacyDecorations.some(d=>Math.hypot(d.x-p.x,d.y-p.y)<d.r+r+16))continue;
   legacyDecorations.push({...p,r});
   const city=content.id==='forest'&&CITY_BUILDINGS.includes(kind),decoration={...p,kind,scale:city&&kind!=='ivyWall'?scale*2:scale,r};
   const legacy={...p,r,kind,flightBlocked:['oak','pine','cypress','palm','tower','wall','cliff','ruin','ruin1','ruin2','ruinHouse','ivyWall','ruinTower','charredTree','lavaRock','snowPine','snowRock','cactus'].includes(kind)};
   const placed=city?placeBuilding(content,decoration,legacy,cx,cy,placement(),true,decorations,scale):{decoration,obstacle:reportedSnowRockObstacle(content,decoration,buildingObstacle(content,decoration,legacy))};
   if(placed&&!city&&placed.obstacle.polygons)placed.obstacle=safeBuildingObstacle(content,decoration,legacy,placement(),placed.obstacle);
   if(placed&&(kind==='rock'||kind==='lavaRock'||kind==='cliff'||kind==='ice'||kind==='snowRock'&&!placed.obstacle.polygons)){
    const footprint=rockObstacle(content,decoration,legacy),near=placement();
    // Keep procedural positions stable, and do not steal an existing full
    // road/trail lane or a valid old arrival/encounter approach.
    const preservesReportedSpots=content.id!=='north'||!reportedSnowRockClearances.some(p=>blocksPoint(footprint,p.x,p.y,12));
    const clear=preservesReportedSpots&&!near.points.some(p=>blocksPoint(footprint,p.x,p.y,25)&&!blocksPoint(legacy,p.x,p.y,25))&&
     !near.roads.some(r=>{
      const radius=Math.max(18,r.width/2);
      return !lineClear(r.from,r.to,[footprint],radius)&&lineClear(r.from,r.to,[legacy],radius)||
       !lineClear(r.from,r.to,[footprint],18)&&lineClear(r.from,r.to,[legacy],18);
     });
    const contact=clear?footprint:content.aur205Revision===1?protectGroundContact(footprint,legacy,{...near,roadWidth:true,reportPoints:content.id==='north'?reportedSnowRockClearances:[]}):legacy;
    if(contact.polygons){
     placed.obstacle=contact;placed.decoration={...decoration,rockContactDepth:rockDrawDepth(content,footprint)};
    }
   }
   // Keep the repaired boulder's complete contact trace and original plot
   // reservation, but leave the immutable frost-herb approach open. Applying
   // this after placement preserves every other procedural anchor and RNG call.
   if(placed&&content.id==='north'&&kind==='snowRock'&&Math.abs(p.x-2510.4146214723587)<1e-6&&Math.abs(p.y-2414.9657994508743)<1e-6){
    const shifted={...placed.decoration,y:placed.decoration.y-96},footprint=rockObstacle(content,shifted,{...legacy,y:legacy.y-96});
    placed.obstacle=footprint;placed.decoration={...shifted,rockContactDepth:rockDrawDepth(content,footprint)};
   }
   if(placed){
    if(city)cityPlots.push(decorations.length);
    decorations.push(placed.decoration);obstacles.push(placed.obstacle);
   }

  }
  // First reserve the exact pre-update plots in the same generation order.
  // Only afterwards replace the art scale and footprint on the same anchor.
  for(const i of cityPlots){
   const old=decorations[i];
   if(old.kind==='ivyWall'){
    decorations[i]={...old,contactDepth:cityBuildingDrawDepth(content,obstacles[i])};
    continue;
   }
   const decoration={...old,scale:old.scale*.5,cityGroundContact:true};
   const final=placeBuilding(
    content,decoration,obstacles[i],cx,cy,placement(),true,
    decorations.filter((_,index)=>index!==i),decoration.scale
   );
   // The shipped registry has a safe plot for each ruin. Keep an exact
   // visual/physical pair rather than losing a chunk if given custom data.
   const grounded=final?.decoration||decoration;
   const contact=final?.obstacle||buildingObstacle(content,grounded,obstacles[i]);
   decorations[i]={...grounded,contactDepth:cityBuildingDrawDepth(content,contact)};
   obstacles[i]=contact;
  }
  for(const town of content.towns||[]){
   if(content.relocatedCapital&&town.id===content.relocatedCapital)continue;
   const center=town.spawn||town,positions=town.id==='forestVillage'?[{x:865,y:885},{x:990,y:885},{x:865,y:1010}]:[[-170,-150],[150,-170],[-170,150],[155,145]].map(([dx,dy])=>({x:center.x+dx,y:center.y+dy}));
   for(const p of positions){if(!owned(p,cx,cy)||p.x<70||p.y<100||p.x>content.width-70||p.y>content.height-70)continue;
    if((content.npcLayoutAnchors||content.npcs||[]).some(n=>Math.hypot(n.x-p.x,n.y-(p.y-14))<100)||(content.portals||[]).some(n=>Math.hypot(n.x-p.x,n.y-p.y)<150)||decorationRoads(content).some(r=>distanceToSegment(p,r.from,r.to)<r.width/2+68))continue;
    const decoration={...p,kind:'house',scale:1,r:55};decorations.push(decoration);obstacles.push(safeBuildingObstacle(content,decoration,{x:p.x,y:p.y-14,r:55,kind:'house',flightBlocked:true},placement()));
   }
  }
 }
 for(const p of content.dungeonDecorations||[])if(owned(p,cx,cy)){decorations.push({...p});obstacles.push({id:p.id,x:p.x,y:p.y,r:p.r,kind:p.kind,flightBlocked:true});}
 for(const house of content.settlementHouses||[])if(owned(house,cx,cy)){
  const decoration={...house,kind:'house',scale:1,r:55},legacy={id:house.id,x:house.x,y:house.y-14,r:55,kind:'house',flightBlocked:true};
  decorations.push(decoration);obstacles.push(safeBuildingObstacle(content,decoration,legacy,placement()));
 }
 for(const landmark of content.landmarks||[]){
  const layout=[[-100,-35],[0,-90],[100,-10],[-40,80]];
  layout.forEach(([dx,dy],i)=>{const p={x:landmark.x+dx,y:landmark.y+dy};if(!owned(p,cx,cy)||reservedPlot(p,LANDMARK_CLEARANCE))return;const decoration={...p,kind:content.id==='desert'?(i===1?'tower':'wall'):['ruin','ruin1','ruin2'][i%3],scale:1,r:30};decorations.push(decoration);obstacles.push(safeBuildingObstacle(content,decoration,{...p,r:30,kind:'ruin',flightBlocked:true},placement()));});
 }
 const capital=content.capital;
 if(capital&&Math.abs(x+width/2-capital.x)<=width/2+capital.halfSize+225&&Math.abs(y+height/2-capital.y)<=height/2+capital.halfSize+225){
  // Apply after legacy placement, so clearing only the new stone lots cannot
  // change neighboring anchors or consume random rolls.
  for(let i=decorations.length-1;i>=0;i--){
   const d=decorations[i], newCapital=(content.eldoras&&eldorasOwned(content.eldoras,d,24)||content.sarvel&&sarvelOwned(content.sarvel,d,24))&&SOUTH_CAPITAL_SCENERY.has(d.kind);
   if(!newCapital&&!content.capitalClearedScenery?.has(capitalNaturalKey(decorations[i]))&&!(citadelFor(content)&&citadelOwned(citadelFor(content),decorations[i],19))&&!(content.brastok&&brastokOwned(content.brastok,decorations[i],23)&&['snowPine','snowRock','pine','rock','cliff','ice'].includes(decorations[i].kind)))continue;
   decorations.splice(i,1);obstacles.splice(i,1);
  }
  for(const prop of content.capitalProps||[])if(owned(prop.decoration,cx,cy)){decorations.push(prop.decoration);if(prop.obstacle.r)obstacles.push(prop.obstacle);}
 }
 for(const obstacle of content.obstacles||[])if(obstacle.r&&owned(obstacle,cx,cy))obstacles.push({...obstacle});
 return {key:`${cx},${cy}`,cx,cy,x,y,width,height,decorations,obstacles,npcs:(content.npcs||[]).filter(p=>owned(p,cx,cy)),portals:(content.portals||[]).filter(p=>owned(p,cx,cy)),bridges:bridgeLayout(content).filter(p=>owned(p,cx,cy))};
}
export function dungeonFloorContains(content,x,y,radius=12){
 const floor=content.arenaFloor;
 if(floor)return Math.hypot(x-floor.x,y-floor.y)+radius<=floor.radius;
 const rects=content.walkableRects||[];
 // Cardinal and diagonal samples reject clipping through room/corridor corners.
 return [[0,0],[radius,0],[-radius,0],[0,radius],[0,-radius],[radius*.707,radius*.707],[-radius*.707,radius*.707],[radius*.707,-radius*.707],[-radius*.707,-radius*.707]].every(([dx,dy])=>rects.some(r=>x+dx>=r.x&&x+dx<=r.x+r.width&&y+dy>=r.y&&y+dy<=r.y+r.height));
}
export function worldWalkable(content,x,y,radius=12){
 if(!Number.isFinite(x)||!Number.isFinite(y)||x<radius||y<radius||x>content.width-radius||y>content.height-radius)return false;
 if(content.dungeon&&!dungeonFloorContains(content,x,y,radius))return false;
 if(riverBlocked(content,x,y,radius))return false;
 const reach=content.dungeon?60:content.id==='forest'&&content.climateRevision?BUILDING_CHUNK_REACH:cityGeometryReach(content,x,y)||120;
 for(let cy=Math.max(0,Math.floor((y-radius-reach)/CHUNK_SIZE));cy<=Math.min(Math.ceil(content.height/CHUNK_SIZE)-1,Math.floor((y+radius+reach)/CHUNK_SIZE));cy++)for(let cx=Math.max(0,Math.floor((x-radius-reach)/CHUNK_SIZE));cx<=Math.min(Math.ceil(content.width/CHUNK_SIZE)-1,Math.floor((x+radius+reach)/CHUNK_SIZE));cx++)if(describeChunk(content,cx,cy).obstacles.some(o=>blocksPoint(o,x,y,radius)))return false;
 return true;
}
