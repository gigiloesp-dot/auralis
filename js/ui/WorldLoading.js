import {REGIONS} from '../world/worldData.js';

const COPY={
 ru:{route:'Ауралис · Путевые заметки',assets:'Загружаем ресурсы',land:'Готовим место прибытия',hero:'Готовим персонажа и окружение',ready:'Всё готово',tip:'Совет в дорогу',
  forest:['Доброй дороги, путник!','Отмечай активное задание: стрелка покажет направление к цели.','Развилки хорошо видны на карте. Заглядывай в лес, если ищешь вход в подземелье.'],
  north:['Пусть Север встретит тебя попутным ветром.','Проверь запас зелий перед выходом из поселения.','Возьми свиток возврата, если хочешь быстро вернуться в город.'],
  ancient:['Удачи среди древних руин!','Перед встречей с мини-боссом проверь экипировку и запас зелий.','Подземелья отмечены на карте мира. Посмотри требуемый уровень у входа.'],
  desert:['Пусть пески будут к тебе благосклонны.','Отдохни в городе перед дорогой и пополни припасы.','Проверь описание свитка возврата: на нём написано, в какой город он ведёт.']},
 en:{route:'Auralis · Field notes',assets:'Loading assets',land:'Preparing your arrival',hero:'Preparing your character and surroundings',ready:'Ready',tip:'Travel tip',
  forest:['Safe travels, adventurer!','Track a quest to see an arrow pointing toward its objective.','Road junctions are marked on the map. Search the woods for dungeon entrances.'],
  north:['May a tailwind meet you in the north.','Check your potions before leaving a settlement.','Pack a return scroll to make the journey back to town quicker.'],
  ancient:['Good luck in the ancient ruins!','Check your equipment and potions before facing a miniboss.','Dungeon entrances are marked on the world map. Check the required level before entering.'],
  desert:['May the sands be kind to you.','Rest in town and replenish your supplies before setting out.','A return scroll’s description tells you which city it leads to.']},
 es:{route:'Auralis · Cuaderno de viaje',assets:'Cargando recursos',land:'Preparando la llegada',hero:'Preparando el personaje y el entorno',ready:'Todo listo',tip:'Consejo de viaje',
  forest:['¡Buen viaje, aventurero!','Sigue una misión para ver una flecha que señala su objetivo.','Los cruces aparecen en el mapa. Busca en el bosque las entradas a las mazmorras.'],
  north:['Que el viento del norte sople a tu favor.','Revisa tus pociones antes de salir del poblado.','Lleva un pergamino de regreso para volver pronto a la ciudad.'],
  ancient:['¡Buena suerte entre las ruinas antiguas!','Revisa tu equipo y tus pociones antes de enfrentarte a un minijefe.','Las mazmorras están en el mapa del mundo. Comprueba el nivel requerido antes de entrar.'],
  desert:['Que las arenas sean benévolas contigo.','Descansa en la ciudad y repón tus suministros antes de partir.','La descripción del pergamino de regreso indica a qué ciudad te lleva.']},
};
const el=(tag,cls)=>Object.assign(document.createElement(tag),{className:cls});
const seen=new Map();
let active=null,view=null,serial=0;
export function loadingRegion(hero){
 for(const candidate of [hero?.region,hero?.returnLocation?.region,hero?.dungeonSession?.returnLocation?.region]){
  if(Object.hasOwn(REGIONS,candidate))return candidate;
 }
 return 'forest';
}
function getView(){
 if(view)return view;
 const screen=el('section','world-loading');
 screen.id='world-loading';screen.hidden=true;screen.tabIndex=-1;
 screen.setAttribute('role','dialog');screen.setAttribute('aria-modal','true');screen.setAttribute('aria-labelledby','world-loading-region');
 const card=el('div','world-loading-card'),copy=el('div','world-loading-copy'),art=el('div','world-loading-art'),castle=el('img','world-loading-castle');
 castle.alt='';castle.decoding='async';art.setAttribute('aria-hidden','true');art.append(castle);
 const route=el('div','world-loading-route'),title=el('h1','world-loading-region'),wish=el('p','world-loading-wish');
 title.id='world-loading-region';
 const status=el('div','world-loading-state'),phase=el('span','world-loading-phase'),percent=el('strong','world-loading-percent');
 phase.id='world-loading-phase';status.append(phase,percent);
 const bar=el('div','world-loading-bar'),fill=el('div','world-loading-fill');bar.setAttribute('role','progressbar');bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');bar.setAttribute('aria-labelledby',phase.id);bar.append(fill);
 const note=el('div','world-loading-note'),tip=el('span','world-loading-tip-label'),details=el('p','world-loading-tip');note.append(tip,details);
 copy.append(route,title,wish,status,bar,note);card.append(copy,art);screen.append(card);document.body.append(screen);
 screen.addEventListener('keydown',event=>{event.preventDefault();event.stopPropagation();});
 view={screen,castle,route,title,wish,phase,percent,bar,fill,tip,details};return view;
}
export function beginWorldLoading(region,language,stage='assets'){
 if(active)hideWorldLoading(active);
 if(!Object.hasOwn(REGIONS,region))region='forest';
 if(!Object.hasOwn(COPY,language))language='ru';
 const v=getView(),t=COPY[language],count=seen.get(region)||0;
 seen.set(region,count+1);
 const ticket={id:++serial,region,language,last:0,stage};
 active=ticket;v.screen.dataset.region=region;v.screen.dataset.ticket=String(ticket.id);
 v.screen.dataset.stage=stage;v.screen.classList.remove('world-loading-leaving');
 v.route.textContent=t.route;v.title.textContent=REGIONS[region].names[language];v.wish.textContent=t[region][0];
 v.tip.textContent=t.tip;
 const tipAt=(index)=>{v.details.textContent=t[region][1+index%2];};
 tipAt(count);let tipIndex=count;
 v.castle.src='./assets/world/capitals/'+region+'-castle.webp';
 v.screen.hidden=false;document.body.classList.add('world-loading-open');v.screen.focus({preventScroll:true});
 setWorldLoadProgress(ticket,stage,stage==='assets'?0:8);
 ticket.tips=setInterval(()=>{if(active===ticket)tipAt(++tipIndex);},4300);
 return ticket;
}
export function worldLoadingActive(ticket){return !!active&&(!ticket||active===ticket);}
export function setWorldLoadProgress(ticket,stage,value){
 if(active!==ticket)return;
 const v=getView(),n=Math.max(ticket.last,Math.min(100,Math.round(Number(value)||0)));
 ticket.last=n;ticket.stage=stage;
 v.screen.dataset.stage=stage;v.screen.dataset.progress=String(n);
 v.phase.textContent=COPY[ticket.language][stage];v.percent.textContent=n+'%';
 v.bar.setAttribute('aria-valuenow',String(n));v.fill.style.setProperty('--progress',String(n/100));
}
export function hideWorldLoading(ticket){
 if(!active||ticket&&active!==ticket)return;
 clearInterval(active.tips);active=null;
 const v=getView();v.screen.hidden=true;v.screen.classList.remove('world-loading-leaving');document.body.classList.remove('world-loading-open');
}
export const afterLoadingPaint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
export async function revealLoadedWorld(ticket){
 if(active!==ticket)return;
 setWorldLoadProgress(ticket,'ready',100);
 // Show even 100% as a real painted frame before dropping the cover.
 await afterLoadingPaint();
 if(active!==ticket)return;
 const screen=getView().screen;screen.classList.add('world-loading-leaving');
 const animations=screen.getAnimations?.()||[];
 await Promise.allSettled(animations.map(a=>a.finished));
 if(active===ticket)hideWorldLoading(ticket);
}
