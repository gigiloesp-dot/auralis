import {GALA_KEY_TIERS} from '../equipment/galaKeys.js';
import {eldorasPoint} from '../world/eldorasTown.js';
import {CAPITAL_LOCATIONS} from '../world/capitalLocations.js';
import {itemCount,itemDefinition} from '../equipment/items.js';

const tr=(ru,en,es)=>({ru,en,es});
const at=(a,b)=>eldorasPoint(CAPITAL_LOCATIONS.ancient.center,a,b);
export const GALA_SANCTUM=Object.freeze({
 id:'gala-sanctum',region:'ancient',level:40,...at(-30,-624),radius:112,
 returnLocation:{region:'ancient',...at(-30,-585)},
 names:tr('Храм Гали','Sanctum of Gala','Santuario de Gala')
});
export const GALA_MODES=Object.freeze(Object.fromEntries(['easy','medium','hard'].map((id,i)=>[id,Object.freeze({
 id,...GALA_KEY_TIERS[i],packHp:[8100,11500,16400][i],bossHp:[196000,290000,410000][i],
 attack:[.70,.83,.94][i],defense:[24,36,49][i],xp:[155,250,370][i],
 theme:['galaStone','galaDeep','galaEmber'][i]
})])));
export const galaKeyCount=(hero,id)=>(hero?.inventory||[]).reduce((n,i)=>n+(i?.id===id?itemCount(i):0),0);
export function useGalaPass(hero,key){
 const inventory=hero.inventory||[],i=inventory.findIndex(item=>item?.id===key);
 if(i<0)return null;
 const next=inventory.slice(),count=itemCount(next[i]);
 if(count===1)next.splice(i,1);else next[i]={...next[i],quantity:count-1};
 return next;
}
export function tripleGalaLoot(drops){
 return drops.flatMap(item=>itemDefinition(item)?.slot
  ?Array.from({length:3},()=>({...item,quantity:1})): [{...item,quantity:(item.quantity||1)*3}]);
}
const ROUTES=[
 [[360,510],[1000,510],[1650,510],[1650,1090],[2280,1090],[2930,1090],[2930,500],[3560,500],[4280,500]],
 [[350,460],[970,460],[970,1050],[1610,1050],[1610,1670],[2290,1670],[2910,1670],[2910,1040],[3630,1040]],
 [[350,1160],[990,1160],[990,520],[1630,520],[1630,1160],[2260,1160],[2260,1810],[2910,1810],[3660,1810]]
];
export function createGalaSanctum(difficulty){
 const mode=Object.hasOwn(GALA_MODES,difficulty)&&GALA_MODES[difficulty];
 if(!mode)throw new RangeError('Unknown Sanctum of Gala difficulty');
 const index=Object.keys(GALA_MODES).indexOf(difficulty),route=ROUTES[index],id=GALA_SANCTUM.id;
 const names=Object.fromEntries(['ru','en','es'].map(lang=>[lang,GALA_SANCTUM.names[lang]+' · '+mode.level]));
 const rooms=route.map(([x,y],i)=>{const end=i===route.length-1,hw=end?355:i?192:186,hh=end?328:i?162:145;return {id:'gala-hall-'+i,x:x-hw,y:y-hh,width:2*hw,height:2*hh};});
 const walkableRects=rooms.map(r=>({...r})),roads=[];
 for(let i=1;i<route.length;i++){
  const [x,y]=route[i-1],[u,v]=route[i],r=75;
  walkableRects.push({x:Math.min(x,u)-r,y:Math.min(y,v)-r,width:Math.abs(u-x)+r*2,height:Math.abs(v-y)+r*2});
  roads.push({id:'gala-passage-'+i,width:r*2,points:[{x,y},{x:u,y:v}]});
 }
 // An arched procession gallery loops around a side chapel adjoining the
 // first passage. Its stepped bend keeps the main hall and final gate intact.
 const [a,b]=route.slice(0,2).map(([x,y])=>({x,y})),outer=[215,178,1508][index],normal=Math.sign(outer-a.y);
 const turn=Math.round(a.x+(b.x-a.x)*.58),inner=outer-normal*88,chapelX=turn+123,chapelY=outer+normal*86;
 const chapel={id:'gala-side-chapel',x:chapelX-100,y:chapelY-43,width:200,height:86},sideRooms=[chapel];
 const add=(id,points,width)=>{
  const pad=width/2;
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i];
   walkableRects.push({x:Math.min(a.x,b.x)-pad,y:Math.min(a.y,b.y)-pad,width:Math.abs(a.x-b.x)+width,height:Math.abs(a.y-b.y)+width});
  }
  roads.push({id,points,width});
 };
 walkableRects.push({...chapel});
 add('gala-procession-gallery',[a,{x:a.x,y:inner},{x:turn,y:inner},{x:turn,y:outer},{x:b.x,y:outer},b],108);
 add('gala-chapel-access',[{x:chapelX,y:outer},{x:chapelX,y:chapelY}],94);
 const types=['fallenKnight','arcaneWisp','ancientSentinel','scarab','ancientGargoyle'];
 const camps=route.slice(1,-1).map(([x,y],i)=>{
  const campId='gala-guard-'+i,type=types[(i+index)%types.length];
  const spawns=[[-100,45],[8,-73],[112,36],[-100,-64],[109,-71]].map(([u,v],j)=>({id:campId+'-'+j,
   type:j===2?'ancientSentinel':type,level:mode.level,x:x+u,y:y+v,region:id,
   maxHp:Math.round(mode.packHp*(1+((i%3)-1)*.07)/3),damageMultiplier:.97+index*.13,xp:mode.xp,gold:120+index*95,dungeonId:id}));
  return {id:campId,type,region:id,level:mode.level,x,y,radius:160,spawns};
 });
 const [x,y]=route.at(-1),entry={x:route[0][0]-81,y:route[0][1]};
 const bosses=[{id:'gala-ember-dragon',type:'aur203Desert077',bossType:'dungeon',bossTheme:'outcast',
  region:id,level:mode.level,x:x+56,y,maxHp:Math.round(mode.bossHp/10),damageMultiplier:mode.attack,
  defense:mode.defense,xp:mode.xp*13,gold:2200+index*1300,speed:94,leashRadius:435,projectileOriginHeight:52,
  abilityConfig:{abilityPattern:['fan','pounce','stomp'],projectileMagic:true,collisionRadius:28,windup:1120},
  patterns:['volley','charge','slam'],dungeonId:id,difficulty,respawnMs:8640000000000000,
  names:tr('Пеплогривый дракон','Cindercrest Dragon','Dragón de Cresta de Ceniza')}];
 return {id:'dungeon:'+id+':'+difficulty,region:'ancient',name:names.ru,names,width:Math.max(...route.map(p=>p[0]))+480,height:Math.max(...route.map(p=>p[1]))+440,
  dungeon:true,galaSanctum:true,galaTier:mode.level,theme:mode.theme,dungeonId:id,difficulty,definition:GALA_SANCTUM,
  rooms,sideRooms,walkableRects,entry,exit:{...entry,radius:88},towns:[],npcs:[],camps,bosses,roads,portals:[],obstacles:[],landmarks:[],river:false,
  palette:{ground:0x282425,detail:0x987c63,road:0x675448,water:0x37484e}};
}
