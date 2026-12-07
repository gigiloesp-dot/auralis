// Fixed screen-oriented design coordinates (a = east on screen, b = 2*y).
// The town still uses the normal world coordinate system for saves, quests and collision.
const K=Math.SQRT1_2;
export const BRASTOK_HEIGHT=48;
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
export const brastokPoint=(c,a,b)=>({x:c.x+(a+b)*K,y:c.y+(b-a)*K});
export const brastokLocal=(c,x,y)=>[(x-c.x-y+c.y)*K,(x-c.x+y-c.y)*K];
export const brastokOwned=(c,p,pad=0)=>{
 const [a,b]=brastokLocal(c,p.x,p.y);
 return a>-620-pad&&a<580+pad&&b>-675-pad&&b<350+pad;
};
export function brastokHeight(content,x,y){
 const c=content?.brastok;if(!c)return 0;
 const [a,b]=brastokLocal(c,x,y);
 // A broad flat upper court with a stepped shortcut and a gentler east lane.
 // Outer gradients blend into the existing map instead of creating a hard seam.
 const eastLane=ease((a-100)/190);
 const shoulder=1-ease((a-380)/180);
 const west=ease((a+570)/155),back=ease((b+675)/180);
 const lower=30+eastLane*95,upper=-155-eastLane*95;
 return BRASTOK_HEIGHT*west*shoulder*back*ease((lower-b)/(lower-upper));
}
export function brastokChunkRelief(c,chunk){
 if(!c.brastok)return false;
 const a=brastokLocal(c.brastok,chunk.x,chunk.y+chunk.height)[0],b=brastokLocal(c.brastok,chunk.x+chunk.width,chunk.y)[0];
 const base=brastokLocal(c.brastok,chunk.x,chunk.y)[1],back=brastokLocal(c.brastok,chunk.x+chunk.width,chunk.y+chunk.height)[1];
 return a<563&&b>-573&&base<128&&back>-678;
}
export function brastokResident(npc,center){
 if(npc.townId!=='frostford')return npc;
 const p={
  freya:[-138,135],gunnar:[-206,-268],ysra:[188,-327],
  'north-daily':[110,86],'frostford-weaponsmith':[-278,8],
  'frostford-armorsmith':[265,166],'vip-merchant-north':[83,-259],
  'north-teleporter':[342,-48]
 }[npc.id];
 if(!p)return npc;
 return {...npc,...brastokPoint(center,...p),brastokPost:true,...(npc.id==='north-teleporter'?{portalStructure:true}:{})};
}
const position=(c,a,b)=>brastokPoint(c,a,b);
const rectangle=(x,y,w,d)=>[{x:x-w/2,y:y-d/2},{x:x+w/2,y:y-d/2},{x:x+w/2,y:y+d/2},{x:x-w/2,y:y+d/2}];
function prop(content,id,type,a,b,w,d,height,solid=true,style){
 const {x,y}=position(content.brastok,a,b),groundFootprint=rectangle(x,y,w,d),r=solid?Math.hypot(w/2,d/2):0;
 const contactDepth=Math.max(...groundFootprint.map(p=>p.x+p.y+brastokHeight(content,p.x,p.y)*K));
 const decoration={id:'frostford-brastok-'+id,x,y,kind:'capital'+type,style:'brastok-'+style,height,scale:1,groundFootprint,contactDepth,r:Math.hypot(w/2,d/2)};
 return {decoration,obstacle:{id:decoration.id,x,y,r,minX:x-w/2,minY:y-d/2,maxX:x+w/2,maxY:y+d/2,kind:decoration.kind,polygons:solid?[groundFootprint]:[],flightBlocked:true}};
}
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
function road(id,width,points){
 const path=[points[0]];
 for(let i=1;i<points.length-1;i++){
  const p=points[i],a=mix(p,points[i-1],.22),b=mix(p,points[i+1],.22);path.push(a);
  for(let k=1;k<=5;k++){const t=k/5;path.push(mix(mix(a,p,t),mix(p,b,t),t));}
 }
 path.push(points.at(-1));return {id:id==='approach'?'north-capital-approach':'brastok-'+id,width,curved:true,points:path,from:path[0],to:path.at(-1)};
}
// North of the market the paths diverge: stairs to the west of the spur,
// winding approach to the east. Both meet again in the inn courtyard.
export const BRASTOK_WALKS=Object.freeze({
 approach:[[-500,250],[-412,245],[-322,215],[-250,188],[-115,163],[0,115],[14,42],[0,0]],
 stairs:[[20,120],[-95,78],[-116,35],[-116,-156],[-122,-262],[-66,-315],[66,-334]],
 lane:[[0,115],[84,85],[165,65],[234,35],[263,-54],[271,-156],[279,-269],[189,-326],[66,-334]],
 forge:[[0,115],[-140,160],[-213,98],[-255,28],[-255,-56]],
 portal:[[234,35],[282,19],[342,-48],[390,-54]]
});
export function buildBrastokTown(content,town){
 const c={x:town.x,y:town.y},layout={...content,brastok:c},pt=p=>position(c,...p),props=[];
 const add=(...args)=>props.push(prop(layout,...args));
 const previous=content.roads.find(r=>r.id==='north-capital-approach');
 const approach=[...(previous?.points||[]).slice(0,-4),...[[ -616,-392],[-610,-128],[-568,143],...BRASTOK_WALKS.approach].map(pt)];
 const roads=[...content.roads.filter(r=>r!==previous),road('approach',103,approach)];
 for(const [id,points] of Object.entries(BRASTOK_WALKS))if(id!=='approach')roads.push(road(id,id==='lane'?94:id==='stairs'?92:74,points.map(pt)));
 // No wall or keep. The hall, forge and teleport arch are separate landmarks.
 add('inn','House',42,-480,189,142,107,true,'hall');
 add('storehouse','House',-292,-327,111,100,73,true,'house');
 add('upper-houses','House',221,-466,106,82,70,true,'bluehouse');
 add('pine-lodge','House',-370,-469,108,95,71,true,'house');
 add('north-house','House',-171,-524,97,83,80,true,'bluehouse');
 add('forge','House',-361,-40,122,102,78,true,'forge');
 add('wood-house','House',-452,29,79,64,60,true,'house');
 add('market-house','House',-125,256,98,93,72,true,'bluehouse');
 add('draper','House',195,226,91,78,67,true,'house');
 add('riverside-shop','House',334,208,109,91,72,true,'bluehouse');
 add('east-house','House',465,-115,102,89,80,true,'house');
 add('east-lean','House',423,67,84,66,61,true,'bluehouse');
 add('upper-east','House',416,-314,98,82,70,true,'house');
 add('shed','House',-514,-132,66,59,48,true,'house');
 for(const [i,a,b] of [[0,-42,226],[1,89,164],[2,-202,242],[3,-197,-410],[4,133,-411]])
  add('market-'+i,'Stall',a,b,56,40,44,true,'stall');
 add('rock-spur','Rock',85,-96,123,136,92,true,'rock');
 add('rock-spur-base','Rock',97,-49,84,71,55,true,'rock');
 add('ridge-west','Rock',-273,-572,128,172,140,true,'rock');
 add('ridge-center','Rock',-190,-649,154,158,150,true,'rock');
 add('ridge-east','Rock',319,-574,147,173,146,true,'rock');
 add('east-portal','Waystone',342,-113,61,44,109,true,'portal');
 add('north-gate','Gate',-322,215,132,88,119,false,'arch');
 for(const [i,a,b,h] of [[0,-548,-541,121],[1,-503,-463,94],[2,-321,-585,102],[3,468,-482,118],[4,502,-376,102],[5,-540,84,114],[6,517,255,109],[7,471,210,82],[8,-470,326,104],[9,-360,315,80]])
  add('fir-'+i,'Pine',a,b,25,25,h,true,'pine');
 add('stairs','Steps',-116,-65,104,181,15,false,'steps');
 for(const [i,a,b] of [[0,-67,103],[1,127,106],[2,-241,6],[3,290,5],[4,392,-85],[5,-148,-297],[6,140,-293],[7,-290,240],[8,-367,215]])
  add('fire-'+i,'Light',a,b,22,22,29,false,'fire');
 const gateFeet=[[-382,197],[-262,233]].map(([a,b],i)=>{
  const {obstacle}=prop(layout,'gate-foot-'+i,'Gate',a,b,21,21,28,true,'arch');return obstacle;
 });
 const towns=content.towns.map(t=>t.id===town.id?{...t,safeRadius:755,footprintRadius:755}:t);
 return {...layout,towns,roads,capital:{townId:town.id,x:c.x,y:c.y,halfSize:1000},capitalProps:props,capitalClearedScenery:new Set(),obstacles:[...(content.obstacles||[]),...gateFeet]};
}
