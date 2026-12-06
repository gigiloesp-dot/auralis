import {citadelMapGeometry} from '../world/riverhavenCitadel.js';
import {bridgeLayout,channelOutline} from '../world/regionalBridges.js';
import {text} from '../i18n/messages.js';
import {regionRoads} from '../world/chunkGeometry.js';
import {roadDisplayWidth} from '../world/render/RoadCurves.js';
import {climateAt} from '../world/climate.js';
import {project} from '../world/projection.js';
import {mapPlaces,mapName,currentMapArea,nearbyMapMonsters,mapSceneBearing} from '../world/mapPresentation.js';
// Match the camera's ground projection for both the scrolling map and
// the avatar. CSS aspect compensation also applies to the actual terrain.
export function minimapPoint(point,hero,aspect=1){
 const p=project(point.x-hero.x,point.y-hero.y);
 return {x:60+p.x/15,y:60+p.y*aspect/15};
}
export function minimapBearing(x,y,aspect=1){const p=project(x,y);return Math.atan2(p.y*aspect,p.x);}
function fillPolygon(ctx,points,projectPoint){
 ctx.beginPath();for(const [i,point] of points.entries()){const p=projectPoint(point);if(i)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);}
 ctx.closePath();ctx.fill();
}
const colors={town:'#91d6a2',landmark:'#c6c5a1',portal:'#72ccdd',dungeon:'#d3a9ff',catacomb:'#abffe5','catacomb-floor':'#f4df9f',receiver:'#8ad5c2',teleporter:'#72ccdd',exit:'#d3a9ff'};
export class Minimap{
 constructor(scene){this.scene=scene;this.canvas=document.createElement('canvas');this.canvas.id='minimap';this.canvas.width=240;this.canvas.height=240;this.canvas.setAttribute('aria-label',text('minimap',scene.language));this.canvas.onclick=()=>scene.mapPanel.show();this.canvas.style.pointerEvents='auto';document.body.append(this.canvas);this.context=this.canvas.getContext('2d');}
 update(){
  const c=this.context,s=this.scene,h=s.hero,content=s.regionContent;if(!c)return;
  c.clearRect(0,0,240,240);c.save();c.scale(2,2);c.beginPath();c.arc(60,60,59,0,Math.PI*2);c.clip();
  const ground=climateAt(content,h.x,h.y)?.color||content.palette?.ground||0x10291e;c.fillStyle='#'+ground.toString(16).padStart(6,'0');c.fillRect(0,0,120,120);
  const {clientWidth:w,clientHeight:hgt}=this.canvas,aspect=w>0&&hgt>0?w/hgt:1;
  const xy=p=>minimapPoint(p,h,aspect);
  if(content.arenaFloor){
  c.fillStyle='#171821';c.fillRect(0,0,120,120);
  const a=content.arenaFloor,at=xy(a);c.fillStyle='#62594d';c.strokeStyle='#c8ae7d';c.lineWidth=1;
  c.beginPath();c.ellipse(at.x,at.y,a.radius/15,a.radius*aspect/30,0,0,Math.PI*2);c.fill();c.stroke();
 }else if(content.dungeon){c.fillStyle='#74705a';for(const {x,y,width,height} of content.walkableRects||[]){
   fillPolygon(c,[{x,y},{x:x+width,y},{x:x+width,y:y+height},{x,y:y+height}],xy);
  }}
  else{const water=channelOutline(content,Math.max(0,h.y-1500),Math.min(content.height,h.y+1500),32,8);if(water.length){c.fillStyle='#4b8cad';fillPolygon(c,water,xy);}}
  c.lineCap='round';c.lineJoin='round';for(const road of regionRoads(content)){const a=xy(road.from),b=xy(road.to);if(Math.max(a.x,b.x)<0||Math.min(a.x,b.x)>120||Math.max(a.y,b.y)<0||Math.min(a.y,b.y)>120)continue;c.strokeStyle=road.accessTrail?'#d5bb86':road.secondary?'#e4c898':'#ffe1a0';c.globalAlpha=road.accessTrail?.65:.9;c.lineWidth=Math.max(1,roadDisplayWidth(road)/15);c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();}c.globalAlpha=1;
  if(content.riverhavenCitadel&&Math.hypot(h.x-content.riverhavenCitadel.x,h.y-content.riverhavenCitadel.y)<2100){
   const citadel=citadelMapGeometry(content);
   for(const [part,fill] of [['moat','#4b8cad'],['island','#9d9378'],['bridge','#d9c596']]){c.fillStyle=fill;fillPolygon(c,citadel[part],xy);}
  }
  if(content.id!=='desert')for(const b of bridgeLayout(content)){
   const at=xy(b);if(Math.hypot(at.x-60,at.y-60)>64)continue;
   c.save();c.translate(at.x,at.y);c.rotate(minimapBearing(b.ux,b.uy,aspect));c.strokeStyle='#ffdf9f';c.lineWidth=1;c.beginPath();c.moveTo(-4,-2);c.lineTo(4,-2);c.moveTo(-4,2);c.lineTo(4,2);c.moveTo(-3,-3);c.lineTo(-3,3);c.moveTo(3,-3);c.lineTo(3,3);c.stroke();c.restore();
  }
  const point=(p,r,color)=>{const at=xy(p);if(Math.hypot(at.x-60,at.y-60)>61+r)return;c.fillStyle=color;c.beginPath();c.arc(at.x,at.y,r,0,Math.PI*2);c.fill();};
  const places=mapPlaces(content,h);for(const p of places){
   if(!['teleporter','receiver','catacomb','catacomb-floor'].includes(p.mapKind)){point(p,p.mapKind==='landmark'?3:4,colors[p.mapKind]);continue;}
   const at=xy(p);if(Math.hypot(at.x-60,at.y-60)>64)continue;c.save();c.translate(at.x,at.y);c.strokeStyle=colors[p.mapKind];c.lineWidth=1.7;
   c.beginPath();if(p.mapKind==='catacomb'||p.mapKind==='catacomb-floor'){c.moveTo(-4,4);c.lineTo(-4,-1);c.quadraticCurveTo(0,-9,4,-1);c.lineTo(4,4);c.closePath();c.fillStyle='#153f3d';c.fill();}else if(p.mapKind==='teleporter'){c.moveTo(0,-5);c.lineTo(4,0);c.lineTo(0,5);c.lineTo(-4,0);c.closePath();c.fillStyle='#234954';c.fill();}else{c.moveTo(-4,-3);c.lineTo(0,2);c.lineTo(4,-3);c.moveTo(-4,5);c.lineTo(4,5);}c.stroke();c.restore();
  }
  this.canvas.dataset.senderIds=JSON.stringify(places.filter(p=>p.mapKind==='teleporter').map(p=>p.id));this.canvas.dataset.receiverIds=JSON.stringify(places.filter(p=>p.mapKind==='receiver').map(p=>p.id));
  const enemies=nearbyMapMonsters(h,s.monsters?.monsters);for(const m of enemies)point(m,m.kind?.boss?3:2,'#e17d65');
  // Expose the exact drawn identifiers for accessibility and automated QA;
  // neither camps nor unloaded descriptors are discoverable on either map.
  this.canvas.dataset.monsterIds=JSON.stringify(enemies.map(m=>m.id));this.canvas.dataset.placeIds=JSON.stringify(places.map(p=>p.id));
  // Label the nearest visible settlement separately from the current area.
  const town=places.filter(p=>p.mapKind==='town'&&Math.hypot(p.x-h.x,p.y-h.y)<700).sort((a,b)=>Math.hypot(a.x-h.x,a.y-h.y)-Math.hypot(b.x-h.x,b.y-h.y))[0];
  if(town){const at=xy(town),name=mapName(town,s.language),label=name.length>18?name.slice(0,17)+'…':name,y=at.y<=65?42:80;c.save();c.font='700 9px system-ui';c.textAlign='center';c.lineWidth=2;c.strokeStyle='#21180fe8';c.fillStyle='#fff0c9';c.strokeText(label,60,y,100);c.fillText(label,60,y,100);c.restore();this.canvas.dataset.town=name;}else delete this.canvas.dataset.town;
  const area=currentMapArea(content,h,s.language);this.canvas.dataset.area=area;this.canvas.setAttribute('aria-label',text('minimap',s.language)+' · '+area);
  c.save();c.font='700 9px system-ui';c.textAlign='center';c.textBaseline='bottom';c.lineWidth=2;c.strokeStyle='#21180fe8';c.fillStyle='#fff0c9';const short=area.length>25?area.slice(0,24)+'…':area;c.strokeText(short,60,97,86);c.fillText(short,60,97,86);c.restore();
  // The rectangular CSS viewport stretches the otherwise square canvas;
  // compensate for that stretch on the screen-facing player symbol only.
  const angle=mapSceneBearing(s);
  c.save();c.translate(60,60);c.scale(1,aspect);c.rotate(angle);c.shadowColor='#062b35';c.shadowBlur=3;c.fillStyle='#34edeb';c.strokeStyle='#072e3c';c.lineWidth=1.7;c.beginPath();c.moveTo(9,0);c.lineTo(-6,-5.5);c.lineTo(-3,0);c.lineTo(-6,5.5);c.closePath();c.fill();c.stroke();c.restore();c.restore();
 }
 destroy(){this.canvas.remove();}
}
