import {questNavigation,trackedQuest,setTrackedQuest,synchronizeTrackedQuest,isQuestObjectiveReached,QUEST_NAV_TEXT} from '../quests/questNavigation.js';
import {QuestRouteGuide} from '../quests/questPathfinding.js';
import {projectSurface} from '../world/surface.js';
import {questDefinition,questTitle,questProgress} from '../quests/quests.js';

const RECHECK_MS=360;
const RECHECK_LABEL={ru:'Уточняется маршрут',en:'Rechecking route',es:'Recalculando la ruta'};
const COMPASS_LABEL={ru:'Цель в этом направлении; маршрут уточняется',en:'Objective bearing only; calculating route',es:'Dirección del objetivo; calculando la ruta'};
// Reuses NpcPanel's one existing HUD target. No independent animation loop,
// world marker, texture or gameplay object is created by quest navigation.
export class QuestTracker{
 constructor(scene){
  this.scene=scene;this.closed=false;this.lastQuery=-Infinity;this.navigation=null;this.hudRoot=null;this.hudKey='';this.headingKey=null;this.lastRouteAngle=null;this.routeLostAt=null;this.routeGuide=new QuestRouteGuide();
  this.arrow=document.createElement('div');this.arrow.className='quest-navigation-arrow';this.arrow.hidden=true;this.arrow.setAttribute('aria-hidden','true');
  const ns='http://www.w3.org/2000/svg';this.glyph=document.createElementNS(ns,'svg');this.glyph.setAttribute('viewBox','0 0 28 28');const path=document.createElementNS(ns,'path');path.setAttribute('d','M24 14L5 5L10 14L5 23Z');this.glyph.append(path);this.arrival=document.createElement('span');this.arrival.textContent='✓';this.arrival.className='quest-arrival-mark';this.wait=document.createElement('span');this.wait.className='quest-route-wait';this.wait.textContent='…';this.arrow.append(this.glyph,this.arrival,this.wait);document.body.append(this.arrow);
  this.onResize=()=>this.positionHud();window.addEventListener('resize',this.onResize);this.onPostUpdate=()=>this.update();scene.events.on('postupdate',this.onPostUpdate);
 }
 positionHud(){
  const hud=this.hud,xp=document.getElementById('experience')?.getBoundingClientRect(),labels=document.querySelector('#hud .hud-bottom')?.getBoundingClientRect();
  if(hud&&xp?.width){hud.style.left=xp.left+'px';hud.style.top=(Math.max(xp.bottom,labels?.bottom||0)+4)+'px';}
 }
 get hud(){return this.scene.npcPanel?.journal||null;}
 select(id){const result=setTrackedQuest(this.scene.hero,id,{persist:()=>this.scene.save()});if(!result.ok)this.scene.notify?.(QUEST_NAV_TEXT[this.scene.language]?.storage||QUEST_NAV_TEXT.ru.storage);this.update(true);return result;}
 createButton(id,onChange){
  // Only accepted live journal entries can expose a selector. A selected radio
  // stays selected when tapped again; selecting another replaces it atomically.
  if(!['active','completed'].includes(questProgress(this.scene.hero,id)?.state))return null;
  const t=QUEST_NAV_TEXT[this.scene.language]||QUEST_NAV_TEXT.ru,selected=trackedQuest(this.scene.hero)?.id===id,button=document.createElement('button');button.type='button';button.className='quest-track-button quest-track-dot';button.dataset.trackQuest=id;button.setAttribute('role','radio');button.setAttribute('aria-checked',String(selected));button.setAttribute('aria-pressed',String(selected));button.setAttribute('aria-label',t.track+': '+this.questTitle(id));button.title=selected?t.tracked:t.track;button.onclick=()=>{if(this.select(id).ok)onChange?.();};return button;
 }
 questTitle(id){return questTitle(questDefinition(id)||{id},this.scene.language);}
 blocked(){const s=this.scene;return this.closed||!s.hero||s.hero.hp<=0||s.closed||document.hidden||innerHeight>innerWidth||window.Auralis?.pauseInterface?.active||s.panelsOpen?.()||document.body.classList.contains('menu-open');}
 update(force=false){
  const s=this.scene,hud=this.hud;if(!s.hero||this.closed)return;
  const now=performance.now();if(force||now-this.lastQuery>=100){this.lastQuery=now;synchronizeTrackedQuest(s.hero,{persist:()=>s.save()});this.navigation=questNavigation(s.hero,{content:s.regionContent,language:s.language,liveMonsters:s.monsters?.monsters||[]});}
  const nav=this.navigation,blocked=this.blocked();if(hud){const wasHidden=hud.hidden;hud.hidden=blocked||!nav;if(wasHidden&&!hud.hidden)this.positionHud();if(nav){const key=nav.questId+'|'+s.language+'|'+nav.title+'|'+nav.objectiveText+'|'+nav.routeText+'|'+nav.progress+'|'+nav.required+'|'+nav.ready;
    if(hud!==this.hudRoot||key!==this.hudKey){this.hudRoot=hud;this.hudKey=key;const title=document.createElement('strong'),row=document.createElement('span'),goal=document.createElement('span'),progress=document.createElement('b');title.className='quest-tracker-title';row.className='quest-tracker-detail';goal.className='quest-tracker-goal';progress.className='quest-tracker-progress';title.textContent=nav.title;goal.textContent=(nav.routeText?nav.routeText+' · ':'')+nav.objectiveText;goal.title=goal.textContent;progress.textContent=nav.progress+'/'+nav.required;progress.dataset.trackProgress='true';row.append(goal,progress);hud.replaceChildren(title,row);hud.dataset.questId=nav.questId;this.positionHud();hud.title=nav.title+' · '+goal.textContent+' · '+progress.textContent;}
   }}
  this.arrow.hidden=blocked||!nav;if(!nav){if(this.routeGuide.key!==null)this.routeGuide.clear();this.headingKey=null;this.lastRouteAngle=null;this.routeLostAt=null;return;}
  const c=s.regionContent,hero=projectSurface(s.hero.x,s.hero.y,c),target=projectSurface(nav.waypoint.x,nav.waypoint.y,c),camera=s.cameras.main,view=camera.worldView,zoom=camera.zoom||1,entry=s.rig?.painted?.entry,sprite=s.rig?.painted?.sprite,top=(entry?.annotationHeight||sprite?.displayHeight*sprite?.originY||84)*zoom;
  const x=(hero.x-view.x)*zoom+(camera.x||0),y=(hero.y-view.y)*zoom+(camera.y||0)-top-18;this.arrow.style.left=x+'px';this.arrow.style.top=y+'px';
  const distance=Math.hypot(s.hero.x-nav.waypoint.x,s.hero.y-nav.waypoint.y),arrived=isQuestObjectiveReached(nav.waypoint,nav.objective,distance);
  const wp=nav.waypoint,routeKey=[nav.questId,nav.ready,wp.kind,wp.region,wp.id,wp.nextRegion,nav.objective.waitingUntil??''].join('|');
  const aim=!blocked&&!arrived?this.routeGuide.aim(c,s.hero,wp,routeKey,now):null;
  this.arrow.dataset.arrived=String(arrived);this.arrival.title=arrived?(QUEST_NAV_TEXT[s.language]||QUEST_NAV_TEXT.ru).arrived:'';
  // The straight-line objective bearing may be on the opposite side of the
  // road's next turn. Do not swivel to it during a one-frame corridor loss.
  // Keep the outline oriented during the short recheck, but publish no
  // steering point or angle unless routeGuide still verifies the step.
  if(this.headingKey!==routeKey||blocked||arrived||!this.routeGuide.hasSteered){
   this.headingKey=routeKey;this.lastRouteAngle=null;this.routeLostAt=null;
  }
  if(aim){
   const next=projectSurface(aim.x,aim.y,c),angle=Math.atan2(next.y-hero.y,next.x-hero.x);
   this.lastRouteAngle=angle;this.routeLostAt=null;this.glyph.style.transform=`rotate(${angle}rad)`;
   this.arrow.dataset.steeringAngle=String(angle);this.arrow.dataset.steerX=String(aim.x);this.arrow.dataset.steerY=String(aim.y);
  }else if(!blocked&&!arrived&&this.lastRouteAngle!==null){
   this.routeLostAt??=now;
  }
  const rechecking=!aim&&this.routeLostAt!==null&&now-this.routeLostAt<RECHECK_MS;
  const compass=!blocked&&!arrived&&!aim&&!rechecking&&distance>1700&&!c.dungeon&&this.routeGuide.hasSteered;
  this.arrow.dataset.routeState=arrived?'arrived':aim?'direction':rechecking?'rechecking':compass?'compass':'waiting';
  this.glyph.style.visibility=!arrived&&!aim&&!compass&&!rechecking?'hidden':'';
  this.arrow.title=rechecking?(RECHECK_LABEL[s.language]||RECHECK_LABEL.ru):compass?(COMPASS_LABEL[s.language]||COMPASS_LABEL.ru):'';
  if(rechecking)this.glyph.style.transform=`rotate(${this.lastRouteAngle}rad)`;
  if(compass)this.glyph.style.transform=`rotate(${Math.atan2(target.y-hero.y,target.x-hero.x)}rad)`;
  if(!aim){delete this.arrow.dataset.steeringAngle;delete this.arrow.dataset.steerX;delete this.arrow.dataset.steerY;}
  this.arrow.dataset.questId=nav.questId;this.arrow.dataset.targetRegion=wp.region;this.arrow.dataset.targetKind=wp.kind;this.arrow.dataset.targetX=String(wp.x);this.arrow.dataset.targetY=String(wp.y);this.arrow.dataset.worldDistance=String(distance);this.arrow.dataset.angle=String(Math.atan2(target.y-hero.y,target.x-hero.x));
 }
 destroy(){if(this.closed)return;this.closed=true;this.scene.events.off('postupdate',this.onPostUpdate);window.removeEventListener('resize',this.onResize);this.arrow.remove();const hud=this.hud;if(hud){hud.hidden=true;delete hud.dataset.questId;}this.navigation=null;this.hudRoot=null;this.routeGuide.reset(null);}
}
