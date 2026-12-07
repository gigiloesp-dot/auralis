import {itemDefinition} from '../equipment/items.js';
import {REFINEMENT_SCROLL_IDS} from '../equipment/refinement.js';

const label=(ru,en,es)=>({ru,en,es});
export const VIPER_KEEP=Object.freeze({
 id:'viper-keep',region:'forest',x:8163,y:12539,level:35,radius:118,
 names:label('Змеиные залы Веларона','Viper Halls of Velaron','Salones de la Víbora de Velaron'),
 returnLocation:{region:'forest',x:8197,y:12539}
});
export const VIPER_RUN_LIMIT=3;
const KEY='viper-keep-daily';
const gameDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'});
const dayOf=now=>gameDay.format(now);
export function viperRunsLeft(hero,now=Date.now()){
 const saved=hero?.dungeonProgress?.[KEY],day=dayOf(now);
 if(!saved||typeof saved.day!=='string'||saved.day<day)return VIPER_RUN_LIMIT;
 return Math.max(0,VIPER_RUN_LIMIT-Math.max(0,Math.trunc(Number(saved.used)||0)));
}
export function consumeViperRun(hero,now){
 const left=viperRunsLeft(hero,now);if(!left)return false;
 hero.dungeonProgress??={};const day=dayOf(now),previous=hero.dungeonProgress[KEY]?.day;
 hero.dungeonProgress[KEY]={day:previous>day?previous:day,used:VIPER_RUN_LIMIT-left+1};
 return true;
}
export const VIPER_MODES=Object.freeze({
 easy:{id:'easy',level:35,names:label('Зелёный','Green','Verde'),css:'#91eea1',tint:0x73f894,theme:'viperGreen',packHp:7800,bossHp:219000,attack:.74,xp:175},
 medium:{id:'medium',level:45,names:label('Жёлтый','Yellow','Amarillo'),css:'#ffe083',tint:0xffe251,theme:'viperYellow',packHp:12600,bossHp:355000,attack:.86,xp:550},
 hard:{id:'hard',level:55,names:label('Красный','Red','Rojo'),css:'#ff8981',tint:0xff695c,theme:'viperRed',packHp:18200,bossHp:518000,attack:.95,xp:780},
});
const routes=[
 [[300,650],[1060,650],[1060,1330],[1820,1330],[1820,680],[2570,680],[2570,1360],[3340,1360],[3340,690],[4090,690],[4800,690]],
 [[300,900],[1060,900],[1060,300],[1860,300],[1860,1010],[2600,1010],[2600,1710],[3360,1710],[3360,980],[4110,980],[4850,980]],
 [[300,450],[1030,450],[1030,1160],[1740,1160],[1740,1800],[2490,1800],[2490,1100],[3270,1100],[3270,390],[4030,390],[4800,390]]
];
export function createViperKeep(difficulty){
 const mode=Object.hasOwn(VIPER_MODES,difficulty)&&VIPER_MODES[difficulty];
 if(!mode)throw new RangeError('Unknown Viper Keep tier');
 const index=Object.keys(VIPER_MODES).indexOf(difficulty),route=routes[index],id=VIPER_KEEP.id,names=Object.fromEntries(['ru','en','es'].map(lang=>[lang,VIPER_KEEP.names[lang]+' · '+mode.names[lang]]));
 const rooms=route.map(([x,y],i)=>{const end=i===route.length-1,hw=end?320:i?200:195,hh=end?300:i?153:145;return {id:'viper-room-'+i,x:x-hw,y:y-hh,width:2*hw,height:2*hh};});
 const walkableRects=rooms.map(r=>({...r})),roads=[];
 for(let i=1;i<route.length;i++){
  const [x,y]=route[i-1],[u,v]=route[i],r=72;
  walkableRects.push({x:Math.min(x,u)-r,y:Math.min(y,v)-r,width:Math.abs(u-x)+r*2,height:Math.abs(v-y)+r*2});
  roads.push({id:'viper-corridor-'+i,width:r*2,points:[{x,y},{x:u,y:v}]});
 }
 // The guard hall has an outer gallery returning to its own west/east
 // doors. It is longer than the old passage and does not bypass guard rooms.
 const [a,b]=route.slice(0,2).map(([x,y])=>({x,y})),outer=[316,1275,178][index],wardX=Math.round((a.x+b.x)/2),wardY=outer+(index===1?150:-85);
 const ward={id:'viper-side-ward',x:wardX-106,y:wardY-48,width:212,height:96},sideRooms=[ward];
 const add=(id,points,width)=>{
  const pad=width/2;
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i];
   walkableRects.push({x:Math.min(a.x,b.x)-pad,y:Math.min(a.y,b.y)-pad,width:Math.abs(a.x-b.x)+width,height:Math.abs(a.y-b.y)+width});
  }
  roads.push({id,points,width});
 };
 walkableRects.push({...ward});
 add('viper-outer-gallery',[a,{x:a.x,y:outer},{x:b.x,y:outer},b],118);
 add('viper-ward-access',[{x:wardX,y:outer},{x:wardX,y:wardY}],100);
 const types=['desertSnake','scarab','fallenKnight','thornSnake','ancientSentinel'];
 const offsets=[[-108,-54],[-5,72],[104,-52],[108,74],[-106,62]];
 const camps=route.slice(1,-1).map(([x,y],i)=>{
  const campId='viper-guard-'+i,type=types[(i+index)%types.length];
  const spawns=offsets.map(([dx,dy],j)=>({id:campId+'-'+j,type:j%3===0?'desertSnake':type,level:mode.level,x:x+dx,y:y+dy,
   maxHp:Math.round(mode.packHp*(1+((i%3)-1)*.08)/3),damageMultiplier:.92+index*.17,xp:mode.xp,gold:90+index*115,dungeonId:id}));
  return {id:campId,type,region:id,level:mode.level,x,y,radius:156,spawns};
 });
 const [x,y]=route.at(-1),entry={x:route[0][0]-93,y:route[0][1]};
 const bosses=[{id:'viper-warden',type:'desertSnake',bossType:'dungeon',bossTheme:'venom',region:id,level:mode.level,x:x+59,y,
  maxHp:Math.round(mode.bossHp/10),damageMultiplier:mode.attack,xp:mode.xp*15,gold:1800+index*1500,
  bodyTint:mode.tint,leashRadius:385,patterns:index===0?['volley','slam']:index===1?['charge','volley','slam']:['charge','slam','volley','slam'],
  dungeonId:id,difficulty,respawnMs:8640000000000000,names:label(mode.names.ru+' змей',mode.names.en+' serpent','Serpiente '+mode.names.es.toLowerCase())}];
 return {id:'dungeon:'+id+':'+difficulty,region:'forest',name:names.ru,names,width:Math.max(...route.map(p=>p[0]))+480,height:Math.max(...route.map(p=>p[1]))+440,
  dungeon:true,viperKeep:true,theme:mode.theme,dungeonId:id,difficulty,definition:VIPER_KEEP,rooms,sideRooms,walkableRects,entry,exit:{...entry,radius:86},towns:[],npcs:[],camps,bosses,roads,portals:[],obstacles:[],landmarks:[],river:false,
  palette:{ground:0x282522,detail:0x846d55,road:0x645147,water:0x34434b}};
}
export function viperLoot(drops,boss){
 const rewards=boss?[...drops,{id:REFINEMENT_SCROLL_IDS.weapon,rarity:'common',quantity:1},{id:REFINEMENT_SCROLL_IDS.armor,rarity:'common',quantity:1}]:drops;
 // Gear remains individual items with the original affix; stackable
 // resources are consolidated before the normal bag/ground-loot path.
 return rewards.flatMap(item=>itemDefinition(item)?.slot
  ?[1,2,3].map(()=>({...item,quantity:1})):[{...item,quantity:(item.quantity||1)*3}]);
}
