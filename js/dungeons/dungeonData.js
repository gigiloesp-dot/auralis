import {GALA_SANCTUM,createGalaSanctum} from './galaSanctum.js';
import {VIPER_KEEP,createViperKeep} from './viperKeep.js';
import {townDisplayName} from '../world/towns.js';
import {DESERT_DUNGEONS,createDesertDungeonContent} from './desertDungeons.js';
import {overworldDungeonEntrance} from './overworldEntrances.js';
const titles=[
 ['Корни под старой мельницей','Roots beneath the old mill','Raíces bajo el molino'],['Паутина каменного колодца','The stone well web','La telaraña del pozo'],['Гробница дубового короля','Tomb of the oak king','Tumba del rey del roble'],
 ['Тоннели '+townDisplayName('frostford','ru','genitive'),townDisplayName('frostford','en')+' Tunnels','Túneles de '+townDisplayName('frostford','es')],['Рудник синего льда','Blue ice mine','Mina de hielo azul'],['Крепость белой бури','White storm fortress','Fortaleza de la tormenta'],['Предел северного дозора','The northern watch','La guardia del norte'],
 ['Забытый архив','The forgotten archive','El archivo olvidado'],['Храм расколотой луны','Temple of the shattered moon','Templo de la luna rota'],['Катакомбы вечного света','Catacombs of eternal light','Catacumbas de la luz eterna'],['Залы безмолвного суда','Halls of silent judgment','Salas del juicio silencioso'],['Сердце Ауралиса','Heart of Auralis','Corazón de Auralis']
];
// Historical entrance coordinates are retained for immutable layouts and encounter generation.
const locations=[['forest',5,1820,1780],['forest',10,4880,4860],['forest',18,9050,8950],['north',22,1960,2240],['north',25,4100,4460],['north',29,7500,7820],['north',33,10580,10870],['ancient',35,2060,2240],['ancient',36,4400,4440],['ancient',38,6940,6900],['ancient',40,9550,9300],['ancient',42,11960,11720]];
// No ordinary creature respawns during a visit. A finite far-future value keeps
// v2 saves compatible; the session killed-ID ledger is the authoritative rule.
export const DUNGEON_MINION_RESPAWN_MS=8640000000000000;
export const DIFFICULTIES=Object.freeze({easy:{id:'easy',multiplier:1,names:{ru:'Лёгкая',en:'Easy',es:'Fácil'}},medium:{id:'medium',multiplier:1.2,names:{ru:'Средняя',en:'Medium',es:'Media'}},hard:{id:'hard',multiplier:1.3,names:{ru:'Сложная',en:'Hard',es:'Difícil'}}});
export const RELEASE21_DUNGEONS=Object.freeze(locations.map(([region,level,x,y],index)=>Object.freeze({id:'dungeon'+(index+1),number:index+1,region,level,x,y,names:{ru:titles[index][0],en:titles[index][1],es:titles[index][2]},size:index<3?'small':index<7?'medium':'large',bossCount:index<3?1:index<7?2:3})));
export const LEGACY_DUNGEONS=Object.freeze([...RELEASE21_DUNGEONS,...DESERT_DUNGEONS]);
export const DUNGEONS=Object.freeze(LEGACY_DUNGEONS.map(overworldDungeonEntrance));
export const dungeonDefinition=id=>id===VIPER_KEEP.id?VIPER_KEEP:id===GALA_SANCTUM.id?GALA_SANCTUM:DUNGEONS.find(d=>d.id===id);
export const dungeonName=(d,language='ru')=>d?.names?.[language]||d?.names?.ru||d?.id||'';
// Two connections to the old route make the lower gallery an alternate
// route. A pocket chamber is a deliberate dead end off the gallery.
const SIDE_GALLERIES=Object.freeze([
 [0,1,118,176,96,.43],[0,2,148,220,110,.64],[1,2,128,192,132,.57],
 [0,2,180,254,116,.36],[1,2,162,210,144,.61],[0,1,136,182,156,.46],
 [0,2,190,228,122,.53],[0,2,142,234,160,.41],[0,2,165,204,140,.67],
 [0,1,160,216,108,.47],[1,2,128,184,114,.62],[0,2,192,266,158,.52],
]);
function addSideGallery(number,rooms,walkableRects,roads){
 const [first,last,drop,roomWidth,roomHeight,bias]=SIDE_GALLERIES[number-1],width=96,half=width/2;
 const center=r=>({x:r.x+r.width/2,y:r.y+r.height/2}),a=center(rooms[first]),b=center(rooms[last]);
 const base=Math.max(...rooms.map(room=>room.y+room.height)),y=base+drop;
 const junction={x:Math.round(a.x+(b.x-a.x)*bias),y};
 const chamber=(id,x,y,w,h)=>({id,x:x-w/2,y:y-h/2,width:w,height:h});
 const gallery=chamber('side-gallery',junction.x,y,roomWidth,roomHeight);
 const pocketWidth=number%2?124:154,pocketHeight=number%3===0?148:116,kind=number%4;
 const pocketY=y+roomHeight/2+68+pocketHeight/2;
 const pocketX=junction.x+(kind===2?(number%3===0?-152:152):kind===3?-126:0);
 const pocket=chamber('side-pocket',pocketX,pocketY,pocketWidth,pocketHeight);
 const second=kind===3?chamber('side-pocket-east',junction.x+129,pocketY,112,104):null;
 const sideRooms=second?[gallery,pocket,second]:[gallery,pocket];
 walkableRects.push(...sideRooms.map(room=>({...room})));
 const add=(id,points)=>{
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i];
   walkableRects.push({x:Math.min(a.x,b.x)-half,y:Math.min(a.y,b.y)-half,width:Math.abs(a.x-b.x)+width,height:Math.abs(a.y-b.y)+width});
  }
  roads.push({id,points,width});
 };
 add('side-link-west',[a,{x:a.x,y},junction]);
 add('side-link-east',[junction,{x:b.x,y},b]);
 if(kind===0){
  // Connect the middle chamber too: a junction with two independent loops.
  const c=center(rooms[first+1]);
  add('side-link-middle',[c,{x:c.x,y}]);
 }
 if(pocketX===junction.x)add('side-pocket-access',[junction,center(pocket)]);
 else {
  const cornerY=y+roomHeight/2+54;
  const fork={x:junction.x,y:cornerY};
  add('side-pocket-access',[junction,fork,{x:pocketX,y:cornerY},center(pocket)]);
  if(second){
   const east=center(second);
   add('side-pocket-east-access',[fork,{x:east.x,y:cornerY},east]);
  }
 }
 return {sideRooms,height:Math.max(...sideRooms.map(room=>room.y+room.height))+120};
}
export function createDungeonContent(id,difficulty='easy'){
 if(id===GALA_SANCTUM.id)return createGalaSanctum(difficulty);
 if(id===VIPER_KEEP.id)return createViperKeep(difficulty);
 const definition=LEGACY_DUNGEONS.find(d=>d.id===id),mode=DIFFICULTIES[difficulty];
 if(!definition||!mode)throw new RangeError('Unknown dungeon or difficulty');
 if(definition.region==='desert')return createDesertDungeonContent(definition,difficulty,mode,DUNGEON_MINION_RESPAWN_MS);
 const count=definition.bossCount+3+(definition.number%2),rooms=[];
 // A deliberate zigzag of separate chambers, linked by wide two-leg corridors.
 // Chamber positions and encounter locations vary with the dungeon number.
 for(let i=0;i<count;i++)rooms.push({id:'room'+i,x:100+i*440,y:160+(i%2)*(260+definition.number%3*35),width:320,height:280});
 const walkableRects=rooms.map(r=>({...r})),roads=[];
 for(let i=1;i<rooms.length;i++){
  const a={x:rooms[i-1].x+160,y:rooms[i-1].y+140},b={x:rooms[i].x+160,y:rooms[i].y+140},corner={x:b.x,y:a.y};
  walkableRects.push({x:Math.min(a.x,b.x)-50,y:a.y-50,width:Math.abs(a.x-b.x)+100,height:100},{x:b.x-50,y:Math.min(a.y,b.y)-50,width:100,height:Math.abs(a.y-b.y)+100});
  roads.push({id:'passage'+i,points:[a,corner,b],width:100});
 }
 const {sideRooms,height}=addSideGallery(definition.number,rooms,walkableRects,roads);
 const types=definition.region==='forest'?['forestRaider','spider','bear','skeleton']:definition.region==='north'?['iceWolf','skeleton','frostGolem']:['skeleton','arcaneWisp','ancientSentinel'];
 const camps=rooms.slice(0,-1).map((room,index)=>{const type=types[(index+definition.number)%types.length],center={x:room.x+160,y:room.y+140},campId=id+'-room-'+index;return {id:campId,type,region:id,level:definition.level,...center,spawns:Array.from({length:4+(index%2)},(_,i)=>({id:campId+'-mob-'+i,type,level:definition.level,x:center.x+(i%3-1)*55,y:center.y+(Math.floor(i/3)-.5)*65,hpMultiplier:mode.multiplier,damageMultiplier:mode.multiplier,respawnMs:DUNGEON_MINION_RESPAWN_MS}))};});
 const bosses=Array.from({length:definition.bossCount},(_,i)=>{const room=rooms[rooms.length-definition.bossCount+i];const bossId=id+'-boss-'+i;return {id:bossId,type:types[(definition.number+i+1)%types.length],region:id,level:definition.level,x:room.x+210,y:room.y+140,bossType:'dungeon',patterns:[['slam','charge'],['volley','slam'],['charge','volley','slam']][(definition.number+i)%3],names:{ru:['Смотритель','Палач','Хранитель'][i]+' · '+definition.names.ru,en:['Warden','Executioner','Keeper'][i]+' · '+definition.names.en,es:['Celador','Verdugo','Guardián'][i]+' · '+definition.names.es},hpMultiplier:mode.multiplier,damageMultiplier:mode.multiplier,respawnMs:3600000,dungeonId:id,difficulty};});
 const entry={x:rooms[0].x+70,y:rooms[0].y+140};
 return {id:`dungeon:${id}:${difficulty}`,region:definition.region,names:definition.names,name:definition.names.ru,width:rooms.at(-1).x+rooms.at(-1).width+120,height,dungeon:true,dungeonId:id,difficulty,definition,rooms,sideRooms,walkableRects,entry,exit:{...entry,radius:90},towns:[],npcs:[],camps,bosses,portals:[],roads,obstacles:[],landmarks:[],river:false,palette:{ground:definition.region==='north'?0x283d49:definition.region==='ancient'?0x24283a:0x282a23,detail:0x6f725f,road:0x847b65,water:0x34434b}};
}
