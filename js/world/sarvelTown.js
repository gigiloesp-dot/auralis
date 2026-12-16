// Sarvel's town plan uses fixed-camera coordinates: a is horizontal on
// screen, while b corresponds to twice the vertical screen displacement.
// All collisions, shop markers, and saves still use the original world XY.
const K=Math.SQRT1_2;
export const sarvelPoint=(c,a,b)=>({x:c.x+(a+b)*K,y:c.y+(b-a)*K});
export const sarvelLocal=(c,x,y)=>[(x-c.x-y+c.y)*K,(x-c.x+y-c.y)*K];
export function sarvelOwned(c,p,pad=0){
 if(!c)return false;
 const [a,b]=sarvelLocal(c,p.x,p.y);
 return (a>-630-pad&&a<675+pad&&b>-895-pad&&b<445+pad)||Math.hypot((a-655),(b+731)*.7)<180+pad;
}
const rect=(a,b,w,d)=>[[a-w/2,b-d/2],[a+w/2,b-d/2],[a+w/2,b+d/2],[a-w/2,b+d/2]];
const PA=[-116,-294,204,238];
const EAST=[-12,498,-274,78];
const SOUTH=[-112,229,-146,66];
const EAST_BRIDGES=[248,384],SOUTH_BRIDGE=23;
export const SARVEL_CISTERNS=Object.freeze([[493,-274,43,47],[-146,222,39,47]]);
const pool=(scale=1)=>Array.from({length:48},(_,i)=>{
 const t=i*Math.PI/24,k=scale*(1+.035*Math.sin(t*5)+.028*Math.cos(t*3));
 return [PA[0]+Math.cos(t)*PA[2]*k,PA[1]+Math.sin(t)*PA[3]*k];
});
function canal(x,scale=1,isEast=true){
 const [a,z,b,w]=x,wide=w*scale;
 return isEast?rect((a+z)/2,b,z-a,wide):rect(b,(a+z)/2,wide,z-a);
}
const round=(a,b,rx,ry,scale=1)=>Array.from({length:24},(_,i)=>{const t=i*Math.PI/12;return [a+Math.cos(t)*rx*scale,b+Math.sin(t)*ry*scale];});
export function sarvelWaterPolygons(c,scale=1){
 return c?[canal(EAST,scale),canal(SOUTH,scale,false),pool(scale),...SARVEL_CISTERNS.map(q=>round(...q,scale))].map(p=>p.map(([a,b])=>sarvelPoint(c,a,b))):[];
}
const pointInside=(a,b,polygon)=>{
 let inside=false;
 for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
  const [x,y]=polygon[i],[u,v]=polygon[j];
  if((y>b)!==(v>b)&&a<(u-x)*(b-y)/(v-y)+x)inside=!inside;
 }
 return inside;
};
const reducedPool=pool(.95);
function poolCenter(c,a,b,rx,ry,step,contains){
 const p=sarvelPoint(c,a,b),r=(rx+ry)*K;
 return {...p,rx:r,ry:r,step,color:0xbbffed,contains:(x,y)=>contains(...sarvelLocal(c,x,y))};
}
export function sarvelRippleBasins({sarvel:c}){
 if(!c)return [];
 return [
  poolCenter(c,PA[0],PA[1],PA[2],PA[3],29,(a,b)=>pointInside(a,b,reducedPool)),
  poolCenter(c,300,EAST[2],195,36,21,(a,b)=>a>105&&a<486&&Math.abs(b-EAST[2])<27&&!EAST_BRIDGES.some(m=>Math.abs(a-m)<43)),
  poolCenter(c,SOUTH[2],83,30,162,20,(a,b)=>b>-63&&b<218&&Math.abs(a-SOUTH[2])<25&&Math.abs(b-SOUTH_BRIDGE)>44),
  ...SARVEL_CISTERNS.map(([a,b,w,d])=>poolCenter(c,a,b,w,d,21,(x,y)=>((x-a)/(w-5))**2+((y-b)/(d-7))**2<1))
 ];
}
const npcPosts={
 'desert-guide':[59,34], 'desert-daily':[-238,-4], 'desert-weaponsmith':[317,164],
 'desert-armorsmith':[456,110],'desert-apothecary':[151,178],
 'desert-teleporter':[293,-479],'desert-storekeeper':[168,-580],
 'vip-merchant-desert':[-229,-578]
};
export const SARVEL_LOCALS=Object.freeze([
 ['guard','torvin',[[400,210]]],['guard','orion',[[-285,-12]]],
 ['pace','tera',[[184,79],[203,115],[184,79]]],
 ['pace','nyx',[[334,-152],[305,-111],[334,-152]]]
]);
export function sarvelResident(npc,center){
 if(npc.townId!=='caravanOasis'||!npcPosts[npc.id])return npc;
 return {...npc,...sarvelPoint(center,...npcPosts[npc.id]),sarvelPost:true};
}
const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
function road(id,width,points){
 const path=[points[0]];
 for(let i=1;i<points.length-1;i++){
  const q=points[i],a=lerp(q,points[i-1],.21),b=lerp(q,points[i+1],.21);path.push(a);
  for(let k=1;k<=5;k++){const t=k/5;path.push(lerp(lerp(a,q,t),lerp(q,b,t),t));}
 }
 path.push(points.at(-1));return {id,width,curved:true,points:path,from:path[0],to:path.at(-1)};
}
export const SARVEL_WALKS=Object.freeze({
 approach:[[572,495],[512,365],[482,272],[416,189],[341,106],[241,98],[147,71],[81,37],[0,0]],
 loop:[[0,0],[-60,23],[-145,23],[-223,8],[-315,-68],[-363,-196],[-379,-345],[-377,-473],[-355,-549],[-263,-586],[-180,-588],[-50,-593],[43,-561],[123,-508],[205,-421],[248,-362],[248,-274],[248,-185],[240,-130],[184,-94],[166,-20],[174,40],[241,98]],
 east:[[241,98],[332,82],[345,31],[351,-30],[388,-103],[384,-181],[384,-274],[384,-362],[355,-438],[293,-479],[205,-421]],
 bazaar:[[416,189],[368,162],[295,196],[186,237],[75,244],[-14,179],[-65,98],[-77,25],[-146,23],[-223,8]],
 west:[[0,0],[19,-63],[59,-90],[96,-89],[129,-46],[147,71]]
});
function position(c,points){return points.map(p=>sarvelPoint(c,...p));}
function prop(c,id,type,a,b,w,d,height,solid,style,extra={}){
 const groundFootprint=position(c,rect(a,b,w,d));
 const {x,y}=sarvelPoint(c,a,b),r=Math.hypot(w/2,d/2),kind='capital'+type;
 const tag='caravanOasis-sarvel-'+id;
 return {decoration:{x,y,id:tag,kind,style:'sarvel-'+style,height,scale:1,groundFootprint,r,...extra,
  contactDepth:Math.max(...groundFootprint.map(p=>p.x+p.y))},
  obstacle:polygonObstacle(tag,kind,{x,y},solid?[groundFootprint]:[],solid)};
}
function polygonObstacle(id,kind,{x,y},polygons,flightBlocked=false){
 const points=polygons.flat(),xx=points.map(p=>p.x),yy=points.map(p=>p.y);
 return {id,x,y,kind,r:points.length?Math.max(...points.map(p=>Math.hypot(p.x-x,p.y-y))):0,
  minX:points.length?Math.min(...xx):x,maxX:points.length?Math.max(...xx):x,
  minY:points.length?Math.min(...yy):y,maxY:points.length?Math.max(...yy):y,polygons,flightBlocked};
}
function waterObstacle(c,tag,poly,at){
 const points=position(c,poly),center=sarvelPoint(c,...at),parts=poly.length>4?points.map((p,i)=>[center,p,points[(i+1)%points.length]]):[points];
 const obstacle=polygonObstacle('sarvel-water-'+tag,'sarvelWater',center,parts);
 // Non-rendered; carried by capitalProps so it shares chunk lifetimes.
 return {decoration:{x:obstacle.x,y:obstacle.y,id:obstacle.id,kind:'capitalWater',style:'sarvel-water',groundFootprint:obstacle.polygons[0],contactDepth:-99999},obstacle};
}
function buildWater(c,props){
 props.push(waterObstacle(c,'basin',pool(),PA));
 SARVEL_CISTERNS.forEach((v,i)=>props.push(waterObstacle(c,'cistern-'+i,round(...v),v)));
 const e=EAST_BRIDGES.flatMap(x=>[x-42,x+42]);
 const ea=[EAST[0],...e,EAST[1]];
 for(let i=0;i<ea.length;i+=2){const u=ea[i],v=ea[i+1];props.push(waterObstacle(c,'east-'+i,canal([u,v,EAST[2],EAST[3]]),[(u+v)/2,EAST[2]]));}
 const sa=[SOUTH[0],SOUTH_BRIDGE-43,SOUTH_BRIDGE+43,SOUTH[1]];
 for(let i=0;i<sa.length;i+=2){const u=sa[i],v=sa[i+1];props.push(waterObstacle(c,'south-'+i,canal([u,v,SOUTH[2],SOUTH[3]],1,false),[SOUTH[2],(u+v)/2]));}
 EAST_BRIDGES.forEach((a,i)=>props.push(prop(c,'east-crossing-'+i,'Bridge',a,EAST[2],80,139,15,false,'bridge',{bridgeAxis:'b'})));
 props.push(prop(c,'south-crossing','Bridge',SOUTH[2],SOUTH_BRIDGE,132,81,15,false,'bridge',{bridgeAxis:'a'}));
}
export const SARVEL_CAMP_OFFSETS=Object.freeze({
 'desert-spot-032':Object.freeze({x:158,y:-145}),
 'desert-spot-040':Object.freeze({x:-187,y:83})
});
const shiftPoint=(p,by)=>({...p,x:p.x+by.x,y:p.y+by.y});
function separateSarvelCamps(content){
 const offsets=id=>Object.hasOwn(SARVEL_CAMP_OFFSETS,id)?SARVEL_CAMP_OFFSETS[id]:null;
 const camps=(content.camps||[]).map(c=>{
  const by=offsets(c.id);return by?{...shiftPoint(c,by),spawns:(c.spawns||[]).map(p=>shiftPoint(p,by))}:c;
 });
 const accessPaths=(content.accessPaths||[]).map(r=>{
  const by=offsets(r.goalId);if(!by||r.goalKind!=='camp'||!r.points?.length)return r;
  // A prior tip is also the branch origin for another trail; don't move it.
  return {...r,points:[...r.points,shiftPoint(r.points.at(-1),by)]};
 });
 const accessApproaches=(content.accessApproaches||[]).map(a=>{
  const by=offsets(a.goalId);return by?{...a,point:shiftPoint(a.point,by),center:shiftPoint(a.center,by),onward:a.onward.map(p=>shiftPoint(p,by))}:a;
 });
 return {camps,accessPaths,accessApproaches};
}
export function buildSarvelTown(content,town){
 const sarvel={x:town.x,y:town.y},props=[],add=(...args)=>props.push(prop(sarvel,...args)),at=p=>sarvelPoint(sarvel,...p);
 const previous=content.roads.find(r=>r.id==='desert-capital-approach'),survivors=previous?.points.filter(p=>sarvelLocal(sarvel,p.x,p.y)[1]>540)||[];
 const roads=[...content.roads.filter(r=>r!==previous),road('desert-capital-approach',100,[...survivors,...SARVEL_WALKS.approach.map(at)])];
 for(const [id,points] of Object.entries(SARVEL_WALKS))if(id!=='approach')roads.push(road('sarvel-'+id,id==='loop'?92:74,points.map(at)));
 buildWater(sarvel,props);
 add('dome','House',-129,-820,240,133,164,true,'palace');
 add('weaver','House',144,373,94,66,79,true,'house');
 add('far-dyer','House',344,403,111,105,87,true,'workshop');
 add('armory','House',553,110,102,83,79,true,'house');
 add('forge','House',329,261,103,63,82,true,'workshop');
 add('cedar-inn','House',42,-769,112,96,95,true,'house');
 add('spice-store','House',198,-711,99,86,74,true,'workshop');
 add('white-arcade','House',366,-646,104,75,92,true,'house');
 add('west-1','House',-575,-530,101,95,85,true,'house');
 add('west-2','House',-559,-339,94,85,79,true,'workshop');
 add('west-3','House',-548,-175,93,76,76,true,'house');
 add('west-4','House',-479,72,101,86,82,true,'workshop');
 add('caravan-store','House',-356,225,93,71,79,true,'house');
 add('silk-patio','House',620,-431,89,85,73,true,'house');
 add('salt-house','House',600,-111,105,84,86,true,'workshop');
 add('desert-keep','House',666,-744,239,153,149,true,'castle');
 for(const [i,a,b,h] of [
  [0,-67,-82,100],[1,-240,-97,105],[2,-303,-206,121],[3,-314,-368,115],
  [4,-259,-520,105],[5,-206,-542,126],[6,33,-521,126],[7,111,-451,114],
  [8,165,-338,105],[9,302,-340,100],[10,443,-336,107],[11,335,-211,112],
  [12,170,-180,115],[13,89,-141,107],[14,20,120,112],[15,-98,140,110],
  [16,-197,134,122],[17,470,166,121],[18,477,-490,104],[19,-67,-706,117],
  [20,-409,-590,107],[21,147,-660,117],[22,488,-533,111],[23,548,-275,112],[24,-215,245,106]
 ])add('palm-'+i,'Palm',a,b,17,17,h,true,'palm');
 for(const [i,a,b,color] of [
  [0,47,286,'teal'],[1,192,303,'ochre'],[2,256,269,'berry'],[3,306,321,'teal'],
  [4,529,207,'berry'],[5,490,-116,'teal'],[6,-254,161,'ochre'],[7,-367,142,'berry'],
  [8,-434,-401,'teal'],[9,82,-688,'berry'],[10,232,-594,'ochre']
 ])add('awning-'+i,'Stall',a,b,49,48,38,true,'stall',{color});
 for(const [i,a,b] of [[0,70,-412],[1,89,-449],[2,65,-457],[3,64,-476],[4,-312,-448],[5,-317,-416],[6,-257,-513],[7,-256,-539]])
  add('spring-rock-'+i,'Rock',a,b,35,38,26+i%4*6,true,'rock');
 add('caravan-awning','Canopy',134,229,122,44,55,false,'canopy',{color:'teal'});
 add('southern-awning','Canopy',-246,306,118,48,54,false,'canopy',{color:'berry'});
 add('fountain-south','Waterfall',-145,245,52,36,35,false,'fountain');
 add('fountain-east','Waterfall',514,-278,48,33,38,false,'fountain');
 add('portal-court','Waystone',277,-524,52,48,81,true,'portal');
 for(const [i,a,b] of [[0,110,-454],[1,95,-426]])add('spring-'+i,'Waterfall',a,b,55,33,45,false,'spring');
 for(const [i,a,b] of [[0,-219,-171],[1,-40,-308],[2,-159,-351]])add('boat-'+i,'Boat',a,b,31,16,12,false,'boat');
 // The two camps whose edges used to approach the city are moved wholesale.
 // Keep spawn identity, local spread and the existing branch junctions.
 const shifted=separateSarvelCamps(content);
 const towns=content.towns.map(t=>t.id===town.id?{...t,safeRadius:755,footprintRadius:755}:t);
 const npcs=content.npcs?.map(n=>sarvelResident(n,sarvel));
 const npcLayoutAnchors=content.npcLayoutAnchors?.map(n=>sarvelResident(n,sarvel));
 return {...content,...shifted,sarvel,towns,roads,npcs,npcLayoutAnchors,
  capital:{townId:town.id,x:sarvel.x,y:sarvel.y,halfSize:1000},
  capitalProps:props,capitalClearedScenery:new Set()};
}
