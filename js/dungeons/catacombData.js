// Three authored tunnel families; each floor changes the side of the main
// bend and the depth of its alcoves. Positions are stable across save/reload.
const def=(id,region,levels,theme,names,types,boss,palette)=>Object.freeze({
 id,region,level:levels[0],levels:Object.freeze(levels),theme,names:Object.freeze(names),
 types:Object.freeze(types),boss:Object.freeze(boss),palette:Object.freeze(palette),
 size:'large',bossCount:1,farmCatacomb:true,
});
export const CATACOMBS=Object.freeze([
 def('catacomb-troy','north',[25,28,31,34,38],'frost',
  {ru:'Катакомбы Трои',en:'Catacombs of Troy',es:'Catacumbas de Troya'},
  ['iceWolf','iceBat','snowRaider','frostGolem','iceElemental'],
  {type:'frostGolem',artSourceId:'dungeon4-boss-0',names:{ru:'Ледяной хранитель Трои',en:'Troy’s Frost Keeper',es:'Guardián glacial de Troya'},patterns:['slam','charge'],bossTheme:'colossusQuake'},
  {ground:0x101c25,road:0x51677b,detail:0x9db6c6,water:0x2d617d}),
 def('catacomb-shadow','ancient',[37,38,39,41,42],'shadow',
  {ru:'Катакомбы Тени',en:'Catacombs of Shadow',es:'Catacumbas de la Sombra'},
  ['fallenKnight','arcaneWisp','ancientGargoyle','voidElemental','ancientSentinel'],
  {type:'ancientSentinel',artSourceId:'dungeon8-boss-2',names:{ru:'Дозорный чёрного свода',en:'Warden of the Black Vault',es:'Vigía de la bóveda negra'},patterns:['volley','slam'],bossTheme:'runeSlash'},
  {ground:0x191528,road:0x55495e,detail:0x877494,water:0x46335c}),
 def('catacomb-beast','desert',[41,45,48,52,56],'beast',
  {ru:'Катакомбы Бестии',en:'Catacombs of the Beast',es:'Catacumbas de la Bestia'},
  ['desertSnake','scarab','spider','ancientGargoyle','forestRaider'],
  {type:'desertSnake',artSourceId:'desert-mini-7',names:{ru:'Бестия песчаного свода',en:'Beast of the Sand Vault',es:'Bestia de la bóveda de arena'},patterns:['charge','volley','slam'],bossTheme:'venom'},
  {ground:0x231912,road:0x69543e,detail:0xa78358,water:0x68474a}),
]);
export const CATACOMB_FLOOR_COUNT=5;
export const CATACOMB_CAMPS_PER_FLOOR=20;
export const CATACOMB_MINION_RESPAWN_MS=3*60*1000;
export const CATACOMB_BOSS_RESPAWN_MS=10*60*1000;
const TUNNEL=194;
const PATROL=67;
const point=(x,y)=>({x,y});
const alcove=(id,p,w,h)=>({id,x:p.x-w/2,y:p.y-h/2,width:w,height:h});
const segment=(a,b,width)=>({x:Math.min(a.x,b.x)-width/2,y:Math.min(a.y,b.y)-width/2,width:Math.abs(a.x-b.x)+width,height:Math.abs(a.y-b.y)+width});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const pattern=(theme,floor)=>{
 // All bends are orthogonal; one closed polyline holds the uninterrupted
 // farm circuit. The lower straight section has the upper stair/boss branch.
 const n=(floor-1)*32;
 if(theme==='frost')return [
  [520,520],[1320+n,520],[1320+n,385],[2770,385],[2770,1030+n],[3100,1030+n],[3100,2020],
  [2530,2020],[2530,2350+n],[1100,2350+n],[1100,2220],[520,2220],[520,520]
 ];
 if(theme==='shadow')return [
  [520,570],[1940-n,570],[1940-n,440],[3000,440],[3000,1770],[2830,1770],[2830,2330+n],
  [1080,2330+n],[1080,1980],[410,1980],[410,1410+n],[760,1410+n],[760,930],[520,930],[520,570]
 ];
 return [
  [520,530],[2260+n,530],[2260+n,715],[3140,715],[3140,1480],[2870,1480],[2870,2190],
  [2590,2190],[2590,2510+n],[930,2510+n],[930,2250],[380,2250],[380,1220],[520,1220],[520,530]
 ];
};
function crossGalleries(theme,floor,key,place){
 const n=(floor-1)*25,paths=[],rooms=[];
 const add=(id,points,width)=>paths.push({id:key+':'+id,points:points.map(place),width});
 const hall=(id,p,w,h)=>rooms.push(alcove(key+':'+id,place(p),w,h));
 if(theme==='frost'){
  // Across the frozen court with a lookout off the direct crosscut.
  const y=1390+n,x=1780-n;
  add('ice-crosscut',[[520,y],[3100,y]],126);
  add('ice-lookout',[[x,y],[x,y-285]],104);
  hall('ice-lookout-hall',[x,y-285],188,154);
 }else if(theme==='shadow'){
  // The dogleg goes around the dark central vault; it retains the main ring.
  const y=1050+n,x=1460+n,lower=1505+n;
  add('shadow-crosscut',[[760,y],[x,y],[x,lower],[3000,lower]],112);
  add('shadow-vault-wing',[[x,lower],[x,lower+300]],98);
  hall('shadow-vault-antechamber',[x,lower+300],214,176);
 }else{
  // Two linked crosscuts create a short ladder between the western gallery
  // and the eastern ring, without opening a new gate to the boss chamber.
  const y=1635+n,d=1960+n,x=1490-n;
  add('beast-crosscut',[[380,y],[2870,y]],112);
  add('beast-parallel-wing',[[380,d],[x,d],[x,y]],104);
  hall('beast-pillared-hall',[x,d],252,140);
 }
 return {paths,rooms};
}
function sampleRing(points,count){
 const legs=points.slice(1).map((b,i)=>({a:points[i],b,length:distance(points[i],b)}));
 const perimeter=legs.reduce((n,leg)=>n+leg.length,0);
 let next=0,passed=0;
 return Array.from({length:count},(_,i)=>{
  const at=perimeter*(i+.48)/count;
  while(passed+legs[next].length<at){passed+=legs[next].length;next++;}
  const {a,b,length}=legs[next],t=(at-passed)/length;
  return point(Math.round(a.x+(b.x-a.x)*t),Math.round(a.y+(b.y-a.y)*t));
 });
}
const bossRoomName=Object.freeze({ru:'Зал хранителя',en:'Keeper’s Hall',es:'Sala del guardián'});
const cache=new Map();
export function createCatacombContent(id,floor=1){
 const definition=CATACOMBS.find(d=>d.id===id);
 if(!definition||!Number.isInteger(floor)||floor<1||floor>CATACOMB_FLOOR_COUNT)throw new RangeError('Unknown catacomb floor');
 const key='catacomb:'+id+':'+floor;
 if(cache.has(key))return cache.get(key);
 const mirror=floor%2===0,place=([x,y])=>point(mirror?3530-x:x,y);
 const loopWaypoints=pattern(definition.theme,floor).map(place);
 const start=loopWaypoints[0],entranceCenter=point(start.x,start.y-226);
 const entranceRoom=alcove(key+':entrance',entranceCenter,248,190);
 const northLink=point(entranceCenter.x,entranceCenter.y-69);
 const entry=point(entranceCenter.x,entranceCenter.y+54);
 const lowerIndex=loopWaypoints.findIndex((a,i)=>i>0&&a.y===loopWaypoints[i-1].y&&a.y===Math.max(...loopWaypoints.map(p=>p.y)));
 const lo=loopWaypoints[lowerIndex-1],hi=loopWaypoints[lowerIndex];
 const lowerJoint=point((lo.x+hi.x)/2,lo.y);
 const final=floor===CATACOMB_FLOOR_COUNT;
 const lowerCenter=point(lowerJoint.x,lowerJoint.y+(final?465:228));
 const lowerRoom=alcove(key+':lower',lowerCenter,final?540:248,final?410:190);
 const upLink=point(lowerCenter.x,lowerCenter.y+69);
 const floorLinks=[
  ...(floor>1?[{id:key+':down',direction:'down',...northLink,radius:66,toFloor:floor-1,landing:{...entry}}]:[]),
  ...(!final?[{id:key+':up',direction:'up',...upLink,radius:66,toFloor:floor+1,landing:point(lowerCenter.x,lowerCenter.y-54)}]:[]),
 ];
 const exit=floor===1?{id:key+':out',...northLink,radius:66}:null;
 const quickExit=final?{id:key+':quick-exit',x:lowerCenter.x+(mirror?-176:176),y:lowerCenter.y+115,radius:64}:null;
 const level=definition.levels[floor-1];
 const circleSpawns=sampleRing(loopWaypoints,CATACOMB_CAMPS_PER_FLOOR);
 const camps=circleSpawns.map((center,i)=>{
  const campId=key+':camp-'+(i+1),type=definition.types[(i+floor-1+(i>10?1:0))%definition.types.length];
  const count=(i+floor)%3===0?4:3;
  const spawns=Array.from({length:count},(_,j)=>{
   const a=(i%3)*Math.PI/6+j*2*Math.PI/count;
   return {id:campId+':mob-'+(j+1),type,level,x:center.x+Math.round(Math.cos(a)*39),y:center.y+Math.round(Math.sin(a)*39),respawnMs:CATACOMB_MINION_RESPAWN_MS,farmCatacomb:true};
  });
  return {id:campId,type,region:key,level,...center,radius:PATROL,spawns};
 });
 const bosses=final?[{
  id:id+':keeper',type:definition.boss.type,region:key,level,x:lowerCenter.x,y:lowerCenter.y,
  artSourceId:definition.boss.artSourceId,names:definition.boss.names,patterns:[...definition.boss.patterns],bossTheme:definition.boss.bossTheme,
  bossType:'dungeon',leashRadius:220,respawnMs:CATACOMB_BOSS_RESPAWN_MS,dungeonId:id,difficulty:'easy',farmCatacomb:true,
 }]:[];
 const roomEntries=final?[entranceRoom,{...lowerRoom,names:bossRoomName}]:[entranceRoom,lowerRoom];
 const roads=[
  {id:key+':ring',points:loopWaypoints,width:TUNNEL},
  {id:key+':entry-branch',points:[start,entranceCenter],width:TUNNEL-34},
  {id:key+':lower-branch',points:[lowerJoint,lowerCenter],width:TUNNEL-34},
 ];
 const rects=[...roomEntries,...roads.flatMap(r=>r.points.slice(1).map((p,i)=>segment(r.points[i],p,r.width)))];
 const extra=crossGalleries(definition.theme,floor,key,place);
 roads.push(...extra.paths);
 rects.push(...extra.rooms,...extra.paths.flatMap(r=>r.points.slice(1).map((p,i)=>segment(r.points[i],p,r.width))));
 const content={id:key,region:definition.region,names:definition.names,name:definition.names.ru,
  width:Math.max(...rects.map(r=>r.x+r.width))+180,height:Math.max(...rects.map(r=>r.y+r.height))+180,
  dungeon:true,farmCatacomb:true,dungeonId:id,difficulty:'easy',floor,definition,level,theme:definition.theme,
  rooms:roomEntries,sideRooms:extra.rooms,walkableRects:rects,entry,exit,floorLinks,quickExit,loopWaypoints,
  towns:[],npcs:[],camps,bosses,roads,portals:[],obstacles:[],landmarks:[],river:false,palette:definition.palette};
 cache.set(key,content);
 return content;
}
