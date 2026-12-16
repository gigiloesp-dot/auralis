const K=Math.SQRT1_2;
const FENCE_WIDTH=19, FENCE_SPAN=83;
export const ELDORAS_GATE_RUNS=Object.freeze({
 upper:{ends:[[526,-883],[691,-858]],passage:[610,-870]},
 lower:{ends:[[-425,327],[-275,327]],passage:[-350,327]}
});
export const ELDORAS_WALL_RUNS=Object.freeze([
 [ELDORAS_GATE_RUNS.upper.ends[0],[375,-908],[120,-909],[-160,-914],[-392,-882],[-555,-818],[-642,-689],[-666,-497],[-662,-250],[-658,1],[-625,195],[-548,288],ELDORAS_GATE_RUNS.lower.ends[0]],
 [ELDORAS_GATE_RUNS.lower.ends[1],[-75,342],[225,352],[459,324],[568,249],[643,123],[698,-92],[731,-321],[736,-565],[707,-755],ELDORAS_GATE_RUNS.upper.ends[1]]
]);
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
export const eldorasPoint=(c,a,b)=>({x:c.x+(a+b)*K,y:c.y+(b-a)*K});
export const eldorasLocal=(c,x,y)=>[(x-c.x-y+c.y)*K,(x-c.x+y-c.y)*K];
export const eldorasOwned=(c,p,pad=0)=>{
 const [a,b]=eldorasLocal(c,p.x,p.y);
 return a>-715-pad&&a<755+pad&&b>-870-pad&&b<350+pad
   ||a>610-pad&&a<900+pad&&b>-1030-pad&&b<-675+pad;
};
export function eldorasHeight(content,x,y){
 const c=content?.eldoras;if(!c)return 0;
 const [a,b]=eldorasLocal(c,x,y);
 // A stone staircase takes the direct slope; the eastern road skirts it.
 const east=ease((a-238)/247),side=ease((a+730)/167)*(1-ease((a-566)/268)),back=ease((b+1260)/540);
 const stair=clamp((-33-b)/(294+east*244));
 const rise=82*(.57*ease(stair)+.43*stair);
 // The upper shelf broadens toward the footbridge and cliff-side shops.
 return (rise+29*ease((-490-b)/185))*side*back;
}
export function eldorasChunkRelief(c,chunk){
 if(!c.eldoras||c.dungeon)return false;
 const a=eldorasLocal(c.eldoras,chunk.x,chunk.y+chunk.height)[0],b=eldorasLocal(c.eldoras,chunk.x+chunk.width,chunk.y)[0];
 const base=eldorasLocal(c.eldoras,chunk.x,chunk.y)[1],back=eldorasLocal(c.eldoras,chunk.x+chunk.width,chunk.y+chunk.height)[1];
 return a<840&&b>-735&&base<-30&&back>-1270;
}
const POSTS={
 aster:[-158,67],sera:[-302,-432],'ancient-daily':[185,113],
 'dawncamp-weaponsmith':[-331,-6],'dawncamp-armorsmith':[204,-476],
 'vip-merchant-ancient':[-72,-495],'ancient-teleporter':[380,-147]
};
export const ELDORAS_AMBIENT=[
 ['guard','orion',[[435,-207]]],['guard','bram',[[-235,-384]]],
 ['pace','tera',[[25,112],[115,118],[25,112]]],['pace','aster',[[119,-423],[169,-429],[119,-423]]]
];
export function eldorasResident(npc,center){
 const p=npc.townId==='dawncamp'&&POSTS[npc.id];
 return p?{...npc,...eldorasPoint(center,...p),eldorasPost:true}:npc;
}
export const ELDORAS_STAIR={center:-25,top:-331,bottom:-36,width:114,risers:17};
export const ELDORAS_BRIDGE={center:188,back:-615,front:-480,width:89};
export const ELDORAS_PATHS=Object.freeze({
 approach:[[615,-829],[617,-662],[582,-492],[556,-283],[515,-115],[469,-28],[368,48],[216,81],[83,59],[0,0]],
 plaza:[[-357,35],[-257,66],[-149,93],[-7,103],[145,100],[216,81]],
 stairs:[[0,0],[-25,-42],[-25,-331],[-45,-425],[-33,-523],[-25,-623]],
 terraces:[[-423,-437],[-317,-416],[-237,-410],[-142,-416],[-45,-425],[100,-425],[214,-447],[309,-469],[443,-473],[582,-492]],
 bridge:[[180,-448],[188,-481],[188,-615],[232,-692],[358,-740]],
 portal:[[468,-28],[404,-76],[380,-147]],
 'lower-gate':[[-342,39],[-350,139],[-350,248],ELDORAS_GATE_RUNS.lower.passage,[-350,409],[-322,442],[-284,497]]
});
function road(id,width,points){
 const path=[points[0]];
 for(let i=1;i<points.length-1;i++){
  const p=points[i],left=mix(p,points[i-1],.22),right=mix(p,points[i+1],.22);
  path.push(left);
  for(let k=1;k<=5;k++){const t=k/5;path.push(mix(mix(left,p,t),mix(p,right,t),t));}
 }
 path.push(points.at(-1));return {id,width,curved:true,points:path,from:path[0],to:path.at(-1)};
}
function prop(content,id,type,a,b,w,d,height,solid,style,data={}){
 const c=content.eldoras,at=eldorasPoint(c,a,b);
 const groundFootprint=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(([u,v])=>eldorasPoint(c,a+u,b+v));
 const xs=groundFootprint.map(p=>p.x),ys=groundFootprint.map(p=>p.y);
 const contactDepth=Math.max(...groundFootprint.map(p=>p.x+p.y+eldorasHeight(content,p.x,p.y)*K));
 const r=Math.hypot(w/2,d/2);
 const decoration={...at,id:'dawncamp-eldoras-'+id,kind:'capital'+type,style:'eldoras-'+style,height,scale:1,groundFootprint,contactDepth,r,...data};
 return {decoration,obstacle:{id:decoration.id,...at,r:solid?r:0,minX:Math.min(...xs),minY:Math.min(...ys),maxX:Math.max(...xs),maxY:Math.max(...ys),kind:decoration.kind,polygons:solid?[groundFootprint]:[],flightBlocked:solid}};
}
function masonryRun(content,props,run,index){
 const c=content.eldoras,pt=p=>eldorasPoint(c,...p);
 for(let i=1;i<run.length;i++){
  const [a,b]=run[i-1],[u,v]=run[i],len=Math.hypot(u-a,v-b),n=Math.ceil(len/FENCE_SPAN),nx=(b-v)/len*FENCE_WIDTH/2,ny=(u-a)/len*FENCE_WIDTH/2;
  for(let k=0;k<n;k++){
   const x=a+(u-a)*(k/n),y=b+(v-b)*(k/n),q=a+(u-a)*(k+1)/n,w=b+(v-b)*(k+1)/n;
   const f=[pt([x+nx,y+ny]),pt([q+nx,w+ny]),pt([q-nx,w-ny]),pt([x-nx,y-ny])],at=pt([(x+q)/2,(y+w)/2]);
   const id='dawncamp-eldoras-wall-'+index+'-'+i+'-'+k,kind='capitalWall',r=Math.hypot(len/n/2,FENCE_WIDTH/2);
   const decoration={...at,id,kind,style:'eldoras-wall',scale:1,r,height:45,groundFootprint:f,wallLine:[pt([x,y]),pt([q,w])],contactDepth:Math.max(...f.map(p=>p.x+p.y+eldorasHeight(content,p.x,p.y)*K))};
   props.push({decoration,obstacle:{...at,id,kind,r,minX:Math.min(...f.map(p=>p.x)),minY:Math.min(...f.map(p=>p.y)),maxX:Math.max(...f.map(p=>p.x)),maxY:Math.max(...f.map(p=>p.y)),polygons:[f],flightBlocked:true}});
  }
 }
 // Round, fully colliding buttresses conceal angled mortar joints.
 for(const [j,[a,b]] of run.entries())props.push(prop(content,'pier-'+index+'-'+j,'Wall',a,b,j===0||j===run.length-1?38:29,j===0||j===run.length-1?38:29,j===0||j===run.length-1?64:53,true,'pier'));
}
function bypassOldTrail(content,c){
 return content.accessPaths?.map(path=>{
  if(path.id!=='aur205-ancient-spot-042')return path;
  const before=path.points.filter(p=>eldorasLocal(c,p.x,p.y)[0]>987);
  const end=path.points.slice(-2);
  const outside=[[937,-704],[849,-678],[812,-598],[820,-366],[884,-277],[909,-201],[877,-106],[790,31],[710,172],[641,286],[552,382],[446,428],[270,462],[62,476],[-164,473]].map(p=>eldorasPoint(c,...p));
  return {...path,...road(path.id,path.width,[...before,...outside,...end])};
 });
}
export function buildEldorasTown(content,town){
 const c={x:town.x,y:town.y},layout={...content,eldoras:c};
 const pt=p=>eldorasPoint(c,...p),props=[],add=(...args)=>props.push(prop(layout,...args));
 const main=content.roads.find(r=>r.id==='ancient-capital-approach');
 const retained=(main?.points||[]).filter(p=>eldorasLocal(c,p.x,p.y)[1]<-850);
 const roads=[...content.roads.filter(r=>r!==main),road('ancient-capital-approach',101,[...retained,...ELDORAS_PATHS.approach.map(pt)])];
 for(const [id,points] of Object.entries(ELDORAS_PATHS))if(id!=='approach')roads.push(road('eldoras-'+id,id==='stairs'?111:id==='terraces'?95:id==='bridge'?84:82,points.map(pt)));
 // The long riser is real ground height, not a screen overlay or teleport.
 // Side retaining rocks keep the approachable routes well separated.
 add('public-stairs','Steps',-25,-182,114,295,15,false,'steps');
 add('footbridge','Steps',188,-547,89,135,31,false,'bridge');
 add('market-rosette','Steps',19,90,90,140,0,false,'rosette');
 add('cliff-gate','House',-30,-713,226,115,157,true,'temple');
 add('forge','House',-374,-92,149,137,102,true,'forge');
 add('west-inn','House',-471,132,142,129,111,true,'house');
 add('low-south','House',-168,243,120,102,93,true,'house');
 add('low-south-2','House',107,256,118,108,90,true,'house');
 add('lower-east','House',345,174,132,128,104,true,'house');
 add('ridge-cottage','House',-372,-549,131,112,106,true,'house');
 add('terrace-store','House',-231,-565,92,114,94,true,'house');
 add('armor-house','House',302,-571,120,103,103,true,'house');
 add('cliff-side-house','House',467,-621,141,124,111,true,'house');
 add('lookout-house','House',366,-814,111,85,96,true,'house');
 // Completely separate scenic siege landmark; no NPC, portal or interaction.
 add('castle','House',758,-866,183,152,188,true,'castle');
 for(const [id,a,b,w,d,h] of [
  ['west-wall',-312,-233,392,133,93],['east-wall',226,-269,276,127,99],
  ['crest-west',-542,-594,160,262,150],['back-west',-241,-743,123,128,137],
  ['back-right',117,-775,114,131,132],['crest-east',512,-818,130,154,127],
  ['bridge-east-gorge',280,-541,67,84,53],['bridge-west-gorge',106,-551,47,94,58],['entrance',-569,17,100,124,82],
  ['splinter',667,-333,98,106,82],['castle-base',822,-789,146,101,93]
 ])add(id,'Rock',a,b,w,d,h,true,'rock');
 for(const [i,a,b] of [[0,-262,145],[1,-74,166],[2,219,168],[3,141,-502],[4,-186,-480],[5,-455,-480]])
  add('market-'+i,'Stall',a,b,56,45,46,true,'stall');
 for(const [i,a,b] of [[0,-93,-361],[1,51,-365],[2,-78,-25],[3,39,-23],[4,133,-616],[5,243,-616],[6,-238,39],[7,308,25],[8,492,-150],[9,372,-194],[10,-105,-616]])
  add('torch-'+i,'Light',a,b,16,16,42,false,'torch');
 for(const [i,a,b,h] of [[0,-589,-388,101],[1,-520,64,96],[2,466,-391,80],[3,537,77,97],[4,-403,213,94],[5,456,-760,81],[6,82,-632,87],[7,-155,-676,106]])
  add('cypress-'+i,'Pine',a,b,22,22,h,true,'cypress');
 for(const [i,run] of ELDORAS_WALL_RUNS.entries())masonryRun(layout,props,run,i);
 const accessPaths=bypassOldTrail(content,c);
 const towns=content.towns.map(t=>t.id===town.id?{...t,safeRadius:790,footprintRadius:770}:t);
 return {...layout,towns,roads,accessPaths,capital:{townId:town.id,x:c.x,y:c.y,halfSize:1000},capitalProps:props,capitalClearedScenery:new Set()};
}
