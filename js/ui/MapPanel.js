import {sarvelWaterPolygons} from '../world/sarvelTown.js';
import {citadelMapGeometry} from '../world/riverhavenCitadel.js';
import {bridgeLayout,channelOutline} from '../world/regionalBridges.js';
import {mapLegendEntries,mapLegendText} from './mapLegend.js';
import {regionRoads} from '../world/chunkGeometry.js';
import {roadDisplayWidth} from '../world/render/RoadCurves.js';
import {dungeonPerimeter} from '../world/render/DungeonInteriorArt.js';
import {mapPlaces,mapName,mapAreaLabels,mapSceneBearing} from '../world/mapPresentation.js';
import {atlasPalette} from './WorldAtlasArt.js';
import {RegionMapArt,makeMapProjection} from './RegionMapArt.js';
const labels={ru:{title:'Карта региона',open:'Карта',close:'Закрыть',town:'Поселение',portal:'Переход',arrival:'Прибытие',hidden:'Место охоты не отмечается на карте'},en:{title:'Region map',open:'Map',close:'Close',town:'Settlement',portal:'Passage',arrival:'Arrival',hidden:'Hunting locations are not marked on the map'},es:{title:'Mapa de la región',open:'Mapa',close:'Cerrar',town:'Poblado',portal:'Paso',arrival:'Llegada',hidden:'Las zonas de caza no se marcan en el mapa'}};
const ns='http://www.w3.org/2000/svg';
const create=(tag,attrs={},parent)=>{const n=document.createElementNS(ns,tag);for(const[k,v]of Object.entries(attrs))n.setAttribute(k,String(v));parent?.append(n);return n;};
function drawDungeonPlan(parent,content,scale){
 create('rect',{width:content.width,height:content.height,fill:'#9b896d'},parent);
 if(content.arenaFloor){
  const {x,y,radius}=content.arenaFloor;
  create('circle',{cx:x,cy:y,r:radius,fill:'#decca1',stroke:'#64503d','stroke-width':2/scale,'data-map-kind':'floor'},parent);
  return;
 }
 const rects=content.walkableRects||[];
 // The corridor rectangles are overlapping collision pieces, not individual
 // rooms to outline. A compound nonzero fill paints their union once. Only
 // the exposed edges get ink; the road centrelines are never drawn over it.
 const footprint=rects.map(({x,y,width,height})=>`M${x},${y}h${width}v${height}h${-width}Z`).join('');
 const edge=dungeonPerimeter(rects).map(([x,y,u,v])=>`M${x},${y}L${u},${v}`).join('');
 if(footprint)create('path',{d:footprint,fill:'#f2e3b9','fill-rule':'nonzero','data-map-kind':'floor'},parent);
 if(edge)create('path',{d:edge,fill:'none',stroke:'#80674a','stroke-width':.55/scale,'stroke-linecap':'round','data-map-floor-edge':''},parent);
}

function drawAtlasRoadNetwork(parent,content,scale,atlas){
 // Opacity belongs to the whole layer, not its crossing segments. Put every
 // outline underneath every fill so a branch never draws a line over a road.
 const edges=create('g',{opacity:.42,'data-map-road-layer':'outline','pointer-events':'none'},parent);
 const surface=create('g',{opacity:.87,'data-map-road-layer':'surface','pointer-events':'none'},parent);
 const draw=(r,vertices,minWidth)=>{
  const points=vertices.map(p=>p.x+','+p.y).join(' '),
   width=Math.max(roadDisplayWidth(r),minWidth/scale);
  const base={points,fill:'none','stroke-linecap':'round','stroke-linejoin':'round'};
  create('polyline',{...base,stroke:atlas.shore,'stroke-width':width+1.3/scale},edges);
  create('polyline',{...base,stroke:'#fff0c8','stroke-width':width,'data-road-access':r.accessTrail?'true':'false','data-map-kind':'road','data-map-id':r.id},surface);
 };
 for(const r of regionRoads(content))if(r.goalKind!=='catacomb')draw(r,[r.from,r.to],.85);
 for(const r of content.accessPaths||[])if(r.goalKind==='catacomb')draw(r,r.points,1.25);
}
function atlasFrame(svg,w,h,view,content,lang){
 const g=create('g',{'pointer-events':'none','aria-hidden':'true',class:'atlas-frame'},svg);
 for(const inset of [5,9])create('rect',{x:inset,y:inset,width:w-2*inset,height:h-2*inset,rx:inset===5?4:1},g);
 for(const [x,y,a] of [[12,12,0],[w-12,12,90],[w-12,h-12,180],[12,h-12,270]])create('path',{d:'M0 24V10Q2 2 10 0H24M3 9Q8 9 9 3M5 5q2 5 7 6M2 14l5 4',transform:`translate(${x} ${y}) rotate(${a})`},g);
 const size=w<600?.76:1,rose=create('g',{transform:`translate(${w-49} ${Math.round(h*.58)}) scale(${size})`,class:'atlas-compass'},g);
 const angle=Math.atan2(-view.d,-view.c)*180/Math.PI;
 for(const r of [17,21])create('circle',{r},rose);
 const needle=create('g',{transform:`rotate(${angle})`},rose);
 for(const deg of [0,90,180,270]){
  create('path',{d:'M0-3L26 0L0 3L-2 0Z',fill:deg===0?'#874f32':'#e9dcb5',transform:`rotate(${deg})`},needle);
  create('path',{d:'M0 0L24 0L0 3L-2 0Z',fill:'#675336',transform:`rotate(${deg})`},needle);
 }
 for(const deg of [45,135,225,315])create('path',{d:'M3 0H14',transform:`rotate(${deg})`},needle);
 create('circle',{r:3,fill:'#765132'},rose);
 const theta=angle*Math.PI/180,n=create('text',{x:Math.cos(theta)*33,y:Math.sin(theta)*33+3,'text-anchor':'middle'},rose);n.textContent=lang==='ru'?'С':'N';
 const caption=create('text',{x:19,y:h*.56,'text-anchor':'start',class:'atlas-edition'},g);caption.textContent=content.dungeon?({ru:'ПЛАН ПОДЗЕМЕЛЬЯ',es:'PLANO SUBTERRÁNEO',en:'DUNGEON PLAN'}[lang]):({ru:'АТЛАС АУРАЛИСА',es:'ATLAS DE AURALIS',en:'ATLAS OF AURALIS'}[lang]);
 create('path',{d:`M19 ${h*.56+7}h85m-85 3h54`},g);
}
const atlasTerrain={
 grove:'M-17 6h32M-9 5v-6m-5 0c-6-4 1-8 3-7 2-7 9-4 8 0 6 1 4 7 0 7Zm15 6v-8m-4 0c-4-3 0-5 2-6 0-4 5-6 7-2 4-1 7 6 3 8Z',
 pinewood:'M-18 6h38M-11 6V3h-5l4-5h-3l4-7 4 7h-3l4 5h-5m13 3V2h-6l4-5h-3l5-9 5 9H4l4 5H2m12 4V3h-3l4-8 4 8h-4',
 hills:'M-19 6Q-13 1-9-3T2 2 17 6M2 2Q7-6 12 0l8 6M-12 0l-2 3m6-4-3 5m8-3-3 5m16-3-2 3',
 mountainpass:'M-20 8l13-16 7 9 8-15 13 22H-20Zm10-13 3 1 2-2m8 1 5 2 4-2m-6 5-4 6m8-7 4 6m-22-9 4 7',
 icebasin:'M-18 6q18 5 36 0M-13 3l5-10 5 10m-3 0L2-13 9 3m-3 0 6-7 5 8M2-13v16',
 ruinfield:'M-16 7h32M-10 7V-7h4V7m9 0V-7h4V7m-18-15h20l-4-4H-7ZM-3 7V1Q0-3 3 1v6',
 dunes:'M-21 7q8-11 17-11 9 0 11 8m-10 0q11-11 21-1m-28 3 4-4m-1 4 4-4m4-1 5 4',
 oasis:'M-14 8q18 5 32 0m-20 0-1-12m0 1q-3-6-11-3m11 2q-7-10-10-6m10 5q2-9 11-7m-11 9q6-5 13-1M7 6q4 2 8 0',
 volcanic:'M-20 7l13-15h7l5 4 13 11Zm12-15 2 6 5 3 2 6M-3-10q-4-2-2-5m6 5q3-3 1-6',
 marsh:'M-20 6q8-3 16 0 8 3 15 0m-17-1-2-9m4 10V-6m13 11 3-7m-1 7 5-5m-35 3q4 0 6-2',
};
function atlasZonePrints(svg,areas,places,point){
 const printed=[];
 for(const a of areas){
  const type=({abandonedCity:'ruinfield',mystic:'grove',wastes:'hills',dryground:'hills'}[a.type])||a.type,art=atlasTerrain[type];
  if(!art)continue;
  const at=point(a);
  if(places.some(p=>{const b=point(p);return Math.hypot(at.x-b.x,at.y-b.y)<27;})||printed.some(b=>Math.hypot(at.x-b.x,at.y-b.y)<40))continue;
  printed.push(at);
  create('path',{d:art,transform:`translate(${at.x} ${at.y})`,class:'atlas-terrain-mark','aria-hidden':'true','pointer-events':'none'},svg);
 }
}
const dungeonLabels={
 ru:{hint:'Входы в подземелья',level:'Уровень входа'},
 en:{hint:'Dungeon entrances',level:'Entry level'},
 es:{hint:'Entradas a mazmorras',level:'Nivel de entrada'}
};
const dungeonIcon=(parent,{interactive=false}={})=>{
 if(interactive)create('circle',{r:20,fill:'transparent','class':'map-dungeon-hit'},parent);
 create('path',{d:'M0-12L10-6V6L0 12L-10 6V-6Z',fill:'#1b2034',stroke:'#e8c8a4','stroke-width':1.4,'class':'map-dungeon-frame'},parent);
 create('path',{d:'M-7 6L-7-2L-3-7L2-8L7-3V6H3V0Q0-5-3 0V6Z',fill:'#bfa7e5',stroke:'#efdfff','stroke-width':.85,'stroke-linejoin':'round'},parent);
 create('path',{d:'M0-3L2 1L0 5L-2 1Z',fill:'#8cf4fb'},parent);
};
function catacombIcon(parent,p){
 const floor=p.mapKind==='catacomb-floor',ink=floor?(p.direction==='quick'?'#ffda78':'#bdf9dc'):({north:'#b8eeff',ancient:'#e4c4ff',desert:'#b7f4d0'}[p.region]||'#b7f4d0');
 create('circle',{r:20,fill:'transparent','class':'map-dungeon-hit'},parent);
 create('path',{d:floor?'M0-9L9 0L0 9L-9 0Z':'M0-12L10-6V6L0 12L-10 6V-6Z',fill:'#193039',stroke:ink,'stroke-width':1.4,'class':'map-dungeon-frame'},parent);
 if(floor)create('path',{d:p.direction==='up'?'M-4 2L0-3L4 2':p.direction==='down'?'M-4-2L0 3L4-2':'M1-4L-3 0L1 4M-2 0H5',fill:'none',stroke:ink,'stroke-width':1.75,'stroke-linecap':'round','stroke-linejoin':'round'},parent);
 else{
  create('path',{d:'M-7 6V-1L-4-6L1-8L6-4L7 6H2V-1L0-3L-2-1V6Z',fill:ink,stroke:'#22454c','stroke-width':.85,'stroke-linejoin':'round'},parent);
  create('path',{d:'M0-1L2 2L0 5L-2 2Z',fill:'#e5fff2'},parent);
 }
}
function capitalIcon(parent){
 create('path',{d:'M-16 10L0 16L16 10L0 3Z',fill:'#b19061',stroke:'#65482c','stroke-width':1},parent);
 create('path',{d:'M-12 9V-3H-10V-6H-8V-3H-6V-11H-3V-15H0V-11H3V-15H6V-11H8V-2H10V-7H12V-3H14V8L5 12V6Q2 1-1 6V12Z',fill:'#efca7c',stroke:'#5b4227','stroke-width':1,'stroke-linejoin':'round'},parent);
 create('path',{d:'M-8 1V5M0-8V-3M5-8V-3M10 1V5',fill:'none',stroke:'#fff0af','stroke-width':.85},parent);
}
export class MapPanel{
 constructor(scene){this.scene=scene;this.opened=false;this.button=document.createElement('button');this.button.className='map-open';this.button.type='button';this.button.textContent=(labels[scene.language]||labels.ru).open;this.button.onclick=()=>this.opened?this.close():this.show();document.querySelector('.rpg-toolbar').append(this.button);this.root=document.createElement('section');this.root.className='world-map';this.root.hidden=true;this.root.setAttribute('role','dialog');this.root.setAttribute('aria-modal','true');document.body.append(this.root);this.escape=e=>{if(e.key==='Escape')this.close();};document.addEventListener('keydown',this.escape);
  this.onUpdate=now=>{if(!this.opened||now-(this.lastUpdate||-Infinity)<100)return;this.lastUpdate=now;if(this.stateKey()!==this.renderedKey)this.render();else this.updatePlayer();};scene.events.on('update',this.onUpdate);
 }
 stateKey(){const s=this.scene,v=visualViewport;return s.regionContent.id+'|'+Boolean(s.hero.dungeonSession?.quickExit)+'|'+s.language+'|'+Math.round(v?.width||innerWidth)+'x'+Math.round(v?.height||innerHeight);}
 show(){this.scene.closePanels(this);this.opened=true;this.root.hidden=false;this.scene.minimap?.update();this.render();}
 render(){
  this.art?.destroy();const s=this.scene,c=s.regionContent,t=labels[s.language]||labels.ru;this.renderedKey=this.stateKey();this.root.replaceChildren();this.root.dataset.atlasRegion=c.dungeon?'cave':c.id;this.root.setAttribute('aria-label',t.title+' · '+mapName(c,s.language));
  const canvas=document.createElement('canvas');canvas.className='region-map-art';canvas.setAttribute('aria-hidden','true');this.root.append(canvas);this.art=new RegionMapArt(canvas);const W=this.root.clientWidth,H=this.root.clientHeight,view=this.projection=makeMapProjection(c,W,H),{point,scale}=view;this.width=W;this.height=H;this.art.load(c,W,H,view);
  const header=document.createElement('header'),title=document.createElement('h2'),close=document.createElement('button');title.textContent=mapName(c,s.language)+(c.minLevel?` · ${c.minLevel}–${c.maxLevel}`:'');close.type='button';close.textContent='×';// The shared medieval skin applies important background rules to modal buttons.
  close.style?.setProperty('background','var(--atlas-paper)','important');close.style?.setProperty('color','var(--atlas-ink)','important');close.setAttribute('aria-label',t.close);close.title=t.close;close.onclick=()=>this.close();header.append(title,close);this.root.append(header);
  const svg=create('svg',{viewBox:`0 0 ${W} ${H}`,'aria-label':t.title},this.root);atlasFrame(svg,W,H,view,c,s.language);const geography=create('g',{transform:view.svg},svg);this.svg=svg;
  const atlas=atlasPalette(c.id,c.dungeon);
  create('rect',{width:c.width,height:c.height,fill:'none',stroke:atlas.shore,opacity:.67,'stroke-width':1.4/scale,'pointer-events':'none'},geography);
  if(c.dungeon)drawDungeonPlan(geography,c,scale);
  // The raster and every vector share this exact affine world projection.
  const water=channelOutline(c,0,c.height,40,0.5/scale);if(water.length)create('polygon',{points:water.map(p=>p.x+','+p.y).join(' '),fill:atlas.water,stroke:atlas.waterEdge,'stroke-width':.7/scale,opacity:.85,'data-map-kind':'river'},geography);
  if(c.sarvel)for(const poly of sarvelWaterPolygons(c.sarvel))create('polygon',{points:poly.map(p=>p.x+','+p.y).join(' '),fill:'#438b89',stroke:'#76bbb5','stroke-width':.45/scale,opacity:.93,'data-map-kind':'oasis-water','pointer-events':'none'},geography);
  if(!c.dungeon)drawAtlasRoadNetwork(geography,c,scale,atlas);
  const citadel=citadelMapGeometry(c);
  if(citadel)for(const [part,fill] of [['moat','#427e94'],['island','#b8a887'],['bridge','#dac596']])
   create('polygon',{points:citadel[part].map(p=>p.x+','+p.y).join(' '),fill,'data-map-kind':'citadel-'+part},geography);
  if(c.id!=='desert')for(const b of bridgeLayout(c)){
   const at=point(b),end=point({x:b.x+b.ux,y:b.y+b.uy}),angle=Math.atan2(end.y-at.y,end.x-at.x)*180/Math.PI;
   create('path',{d:'M-5-2H5M-5 2H5M-4-4V4M4-4V4',transform:`translate(${at.x} ${at.y}) rotate(${angle})`,fill:'none',stroke:'#ffdf9f','stroke-width':1.25,'data-map-crossing':b.id,'pointer-events':'none'},svg);
  }
  const places=mapPlaces(c,s.hero),capital=places.find(p=>p.capital),capitalText=mapLegendText(s.language).capital,entryText=dungeonLabels[s.language]||dungeonLabels.ru;
  const dungeonPins=create('g',{},svg),info=document.createElement('div'),detail=document.createElement('span'),entryName=document.createElement('strong'),entryLevel=document.createElement('small');let selected=null;
  info.className='map-dungeon-info';info.dataset.selected='false';info.setAttribute('role','status');
  const legendIcon=create('svg',{viewBox:'-14 -14 28 28','aria-hidden':'true'});dungeonIcon(legendIcon);
  info.append(legendIcon,detail);detail.append(entryName,entryLevel);entryName.textContent=entryText.hint;
  const selectDungeon=(p,icon)=>{
   if(selected===icon){icon.setAttribute('aria-pressed','false');selected=null;info.dataset.selected='false';entryName.textContent=entryText.hint;entryLevel.textContent='';return;}
   selected?.setAttribute('aria-pressed','false');selected=icon;icon.setAttribute('aria-pressed','true');info.dataset.selected='true';
   entryName.textContent=mapName(p,s.language);entryLevel.textContent=Number.isFinite(p.level)?entryText.level+' '+p.level:'';
  };
  const capitalPins=create('g',{},svg);
  const marker=(p,kind)=>{
   const isDungeon=['dungeon','catacomb','catacomb-floor'].includes(kind);
   const color=kind==='town'?'#eacf91':kind==='dungeon'||kind==='exit'?'#d7b6ff':kind==='receiver'?'#9de4b5':'#75e9fa';
   const anchor=create('circle',{cx:p.x,cy:p.y,r:4/scale,fill:color,opacity:isDungeon?0:1,stroke:'#192b2c','stroke-width':1.3/scale,'data-map-kind':kind,'data-map-id':p.id,'data-world-x':p.x,'data-world-y':p.y},geography);if(p.arrivalOnly)anchor.dataset.mapArrival=p.id;const tooltip=create('title',{},anchor);tooltip.textContent=mapName(p,s.language);
   const at=point(p);
   if(isDungeon){
    const name=mapName(p,s.language),lvl=Number.isFinite(p.level)?', '+entryText.level+' '+p.level:'';
    const icon=create('g',{transform:`translate(${at.x} ${at.y})`,'class':'map-dungeon-pin',...(kind==='dungeon'?{'data-dungeon-pin':p.id}:kind==='catacomb'?{'data-catacomb-pin':p.id}:kind==='catacomb-floor'?{'data-catacomb-floor-pin':p.direction}:{}),role:'button',tabindex:0,'aria-label':name+lvl,'aria-pressed':'false'},dungeonPins);
    if(kind==='dungeon')dungeonIcon(icon,{interactive:true});else catacombIcon(icon,p);const hint=create('title',{},icon);hint.textContent=name+lvl;
    icon.addEventListener('click',()=>selectDungeon(p,icon));icon.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectDungeon(p,icon);}});
    return anchor;
   }
   if(p.capital){
    const name=capitalText+': '+mapName(p,s.language);
    const icon=create('g',{transform:`translate(${at.x} ${at.y})`,'pointer-events':'none','data-capital-marker':p.id,role:'img','aria-label':name},capitalPins);
    capitalIcon(icon);create('title',{},icon).textContent=name;
    return anchor;
   }
   const icon=create('g',{transform:`translate(${at.x} ${at.y})`,'pointer-events':'none'},svg);
   if(kind==='town'){create('path',{d:'M-7 1L0-6L7 1V8H-7ZM-2 8V3H2V8',fill:'#cba873',stroke:'#30291b','stroke-width':1.2},icon);create('path',{d:'M-9 1L0-8L9 1',fill:'none',stroke:'#fff0c0','stroke-width':2},icon);}
   else if(['portal','teleporter'].includes(kind)){create('path',{d:'M0-9L6 0L0 9L-6 0Z',fill:'#5be6ff',stroke:'#d5fbff','stroke-width':1.5},icon);create('path',{d:'M-9 7Q0 12 9 7',fill:'none',stroke:'#61d6ed','stroke-width':2},icon);}
   else if(kind==='landmark')create('path',{d:'M-8 5L-4-1L-2 1L2-7L8 5ZM2-7L3 0L5-1',fill:'#ab9a79',stroke:'#655139','stroke-width':1},icon);
   else if(kind==='receiver'){create('circle',{cy:-2,r:3.3,fill:'#c6dfaf',stroke:'#4f694c','stroke-width':1},icon);create('path',{d:'M-6 4H6',fill:'none',stroke:'#4f694c','stroke-width':1.4,'stroke-linecap':'round'},icon);}
   else if(kind==='exit')create('path',{d:'M-7 7V-2Q0-13 7-2V7H2V-1Q0-5-2-1V7Z',fill:'#d3b3eb',stroke:'#281e31','stroke-width':1.3},icon);
   return anchor;
  };
  const areas=mapAreaLabels(c),lettering=[];
  atlasZonePrints(svg,areas,places,point);
  const coversPlace=(a,p)=>mapName(a,s.language)===mapName(p,s.language)&&Math.hypot(a.x-p.x,a.y-p.y)<80;
  const capitalArea=capital&&areas.find(a=>coversPlace(a,capital));
  if(capital)lettering.push(capitalArea?{...capitalArea,kind:'area',capitalId:capital.id,x:capital.x,y:capital.y}:{...capital,kind:'place-label',capitalId:capital.id});
  for(const p of places){
   marker(p,p.mapKind);
   const colocatedArrival=capital&&p.mapKind==='receiver'&&Math.hypot(p.x-capital.x,p.y-capital.y)<(c.riverhavenCitadel?130:1);
   if(p!==capital&&!colocatedArrival&&['town','portal','receiver','teleporter'].includes(p.mapKind)&&!areas.some(a=>coversPlace(a,p)))lettering.push({...p,kind:'place-label'});
  }
  for(const a of areas)if(a!==capitalArea)lettering.push({...a,kind:'area'});
  this.playerLayer=create('g',{'pointer-events':'none'},svg);this.player=create('g',{'data-map-kind':'player'},this.playerLayer);create('circle',{r:11,fill:'#152929bb',stroke:'#f5eac9','stroke-width':1.3},this.player);create('path',{d:'M11 0L-7-6L-4 0L-7 6Z',fill:'#34edeb',stroke:'#072e3c','stroke-width':1.5},this.player);
  const legend=document.createElement('details');legend.className='map-legend';const summary=document.createElement('summary');summary.textContent='?';summary.setAttribute('aria-label',mapLegendText(s.language).legend);summary.title=mapLegendText(s.language).legend;const legendItems=document.createElement('ul');for(const entry of mapLegendEntries(c,s.language)){const row=document.createElement('li'),icon=document.createElement('span'),label=document.createElement('span');row.dataset.legendKind=entry.kind;icon.textContent=entry.icon;icon.setAttribute('aria-hidden','true');label.textContent=entry.label;row.append(icon,label);legendItems.append(row);}legend.append(summary,legendItems);this.root.append(legend);this.coordinates=document.createElement('span');this.coordinates.className='map-coordinates';this.root.append(this.coordinates);if(places.some(p=>['dungeon','catacomb','catacomb-floor'].includes(p.mapKind)))this.root.append(info);this.layoutLabels(lettering,places);svg.append(capitalPins,dungeonPins,this.playerLayer);this.updatePlayer();
 }
 layoutLabels(points,places){
  const svg=this.svg,c=this.scene.regionContent,W=this.width,H=this.height,point=this.projection.point,hero=point(this.scene.hero),occupied=[{x:hero.x-15,y:hero.y-15,width:30,height:30},{x:0,y:0,width:Math.min(W/2-24,260),height:36},{x:W-59,y:0,width:59,height:55},{x:0,y:H-55,width:W*.68,height:55},{x:W-140,y:H-24,width:140,height:24},{x:W-91,y:H*.58-40,width:82,height:80},{x:14,y:H*.56-15,width:103,height:29}];
  for(const p of places){const at=point(p),r=p.capital||['dungeon','catacomb','catacomb-floor'].includes(p.mapKind)?13:9;occupied.push({x:at.x-r,y:at.y-r,width:2*r,height:2*r});}
  const fits=r=>r.x>=3&&r.y>=3&&r.x+r.width<=W-3&&r.y+r.height<=H-3&&!occupied.some(b=>r.x<b.x+b.width&&r.x+r.width>b.x&&r.y<b.y+b.height&&r.y+r.height>b.y);
  for(const p of points){const at=point(p),font=p.capitalId?13:p.kind==='area'?11:10.5,full=mapName(p,this.scene.language),text=p.capitalId?full:full.length>29?full.slice(0,28)+'…':full,label=create('text',{'font-size':font,'text-anchor':'middle','data-map-kind':p.kind,'data-map-id':p.id,'data-world-x':p.x,'data-world-y':p.y},svg);label.textContent=text;label.setAttribute('aria-label',full);if(p.capitalId){label.dataset.capitalLabel=p.capitalId;label.setAttribute('font-weight','bold');}const w=label.getComputedTextLength()+8,h=font+6;let chosen;
   search:for(const dy of (p.capitalId?[32,-16,48,-34,64,-50,80,-66]:[21,-13,36,-29,52,-45,68,-61]))for(const dx of [0,-40,40,-80,80,-120,120]){const r={x:Math.max(3,Math.min(W-w-3,at.x+dx-w/2)),y:Math.max(3,Math.min(H-h-3,at.y+dy-h)),width:w,height:h};if(fits(r)){chosen=r;break search;}}
   if(!chosen){const candidates=[];for(let y=4;y+h<H-3;y+=h+3)for(let x=4;x+w<W-3;x+=16){const r={x,y,width:w,height:h};if(fits(r))candidates.push(r);}candidates.sort((a,b)=>Math.hypot(a.x+w/2-at.x,a.y+h/2-at.y)-Math.hypot(b.x+w/2-at.x,b.y+h/2-at.y));chosen=candidates[0];}
   if(!chosen){label.remove();continue;}occupied.push(chosen);label.setAttribute('x',chosen.x+w/2);label.setAttribute('y',chosen.y+font+1);if(Math.hypot(chosen.x+w/2-at.x,chosen.y+font-at.y)>22){const line=create('line',{x1:at.x,y1:at.y,x2:chosen.x+w/2,y2:chosen.y+font,stroke:'#57452e','stroke-width':.7,opacity:.53},null);svg.insertBefore(line,label);}
  }
 }
 updatePlayer(){const s=this.scene,h=s.hero;if(!this.player)return;const angle=mapSceneBearing(s),at=this.projection.point(h);this.player.setAttribute('transform',`translate(${at.x} ${at.y}) rotate(${angle*180/Math.PI})`);this.player.dataset.worldX=h.x;this.player.dataset.worldY=h.y;this.coordinates.textContent=`X ${Math.round(h.x)} / Y ${Math.round(h.y)}`;}
 close(){this.opened=false;this.root.hidden=true;this.art?.release();}
 destroy(){this.art?.destroy();this.scene.events.off('update',this.onUpdate);this.root.remove();this.button.remove();document.removeEventListener('keydown',this.escape);}
}
