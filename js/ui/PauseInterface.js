import {isGearTestHost} from '../systems/testGear.js';
import {buildTestGearSettings} from './TestGearSettings.js';
import {PAUSE_ACTIONS,pauseText} from './pauseText.js';
import {QUEST_TEXT,questTitle,questDescription} from '../quests/quests.js';
import {accordJournal,activeJournalEntries,queuedJournalEntries} from '../quests/journal.js';
import {TASK10_QUEST_TEXT} from '../quests/task10QuestStrings.js';
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
export class PauseInterface{
 constructor(game,menu){this.game=game;this.menu=menu;this.active=false;this.panelOpened=false;menu.pauseAction=action=>this.open(action);menu.backupAction=()=>this.openBackup();this.root=el('section');this.root.className='pause-panel';this.root.hidden=true;this.root.setAttribute('role','dialog');this.root.setAttribute('aria-modal','true');document.body.append(this.root);
  menu.testGearPanel=()=>{
   const scene=this.scene(),active=()=>this.active&&this.menu.page==='settings'&&this.menu.settingsReturn==='pause'&&this.game.scene.isPaused('world')&&this.scene()===scene;
   return isGearTestHost()&&scene?.hero&&active()?buildTestGearSettings(scene,menu.lang,active):null;
  };
  this.observer=new MutationObserver(()=>{if(this.active&&menu.root.hidden&&!this.panelOpened&&!this.scene()?.panelsOpen())this.back();});this.observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:['hidden']});
  document.addEventListener('fullscreenchange',()=>{menu.fullscreenError=false;menu.updateFullscreen();});
  this.escape=e=>{if(e.key!=='Escape'||!this.active||document.fullscreenElement)return;if(this.panelOpened){e.preventDefault();this.back();}else if(!this.menu.root.hidden&&this.menu.page==='settings'){e.preventDefault();this.back();}else if(!this.menu.root.hidden&&this.menu.page==='pause'){e.preventDefault();this.resume();}};document.addEventListener('keydown',this.escape);
 }
 scene(){return this.game.scene.getScene('world');}
 openBackup(){if(!this.active)return false;this.menu.hide();this.scene().savePanel.show();return true;}
 t(key){return pauseText(key,this.menu.lang);}
 pause(){const s=this.scene();if(!s?.hero||!this.game.scene.isActive('world'))return;this.active=true;s.save();s.closePanels();s.controls.reset();s.input.enabled=false;this.game.scene.pause('world');document.body.classList.add('pause-open');this.menu.pauseError='';this.menu.fullscreenError=false;this.menu.show('pause');}
 onSceneReady(s){if(this.active){s.controls.reset();s.input.enabled=false;this.game.scene.pause('world');this.back();}}
 resume(){const s=this.scene();this.active=false;this.panelOpened=false;this.root.hidden=true;s?.closePanels();s?.controls.reset();if(s?.input)s.input.enabled=true;document.body.classList.remove('pause-open');this.menu.hide();s?.targetPanel?.position();s?.minimap?.update();if(this.game.scene.isPaused('world'))this.game.scene.resume('world');}
 back(){if(!this.active)return;this.panelOpened=false;this.root.hidden=true;this.scene()?.closePanels();this.menu.show('pause');}
 exit(){const s=this.scene();if(s?.hero&&!s.save()){this.menu.pauseError=true;this.menu.show('pause');return false;}this.active=false;this.panelOpened=false;this.root.hidden=true;s?.controls.reset();this.game.scene.stop('world');document.body.classList.remove('pause-open');this.menu.show('slots');return true;}
 async toggleFullscreen(){
  // Call the native method in the click handler's turn, before any await.
  // Use the entire document so the canvas, HUD and all dialogs stay visible.
  if(this.fullscreenPending)return;
  this.fullscreenPending=true;
  this.menu.fullscreenError=false;
  this.menu.updateFullscreen();
  try {
   if(document.fullscreenElement)await document.exitFullscreen();
   else if(document.fullscreenEnabled&&document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();
   else this.menu.fullscreenError=true;
  }catch{this.menu.fullscreenError=true;}
  finally{this.fullscreenPending=false;this.menu.updateFullscreen();}
 }
 open(action){if(!this.active||!PAUSE_ACTIONS.includes(action))return;if(action==='fullscreen')return this.toggleFullscreen();const s=this.scene();if(action==='main'){this.exit();return;}if(action==='settings'){this.menu.settingsReturn='pause';this.menu.show('settings');return;}
  this.menu.hide();const target={inventory:'inventoryPanel',equipment:'equipmentPanel',skills:'skillsPanel',character:'characterPanel',backups:'savePanel'}[action];if(target){s[target].show();return;}this.showReadOnly(action);
 }
 showReadOnly(action){this.panelOpened=true;this.root.replaceChildren();const head=el('header'),close=el('button',this.t('close'));close.type='button';close.onclick=()=>this.back();head.append(el('h2',this.t(action)),close);const body=el('div');body.className='pause-panel-body';this.root.append(head,body);this.root.setAttribute('aria-label',this.t(action));
  if(action==='quests'){body.setAttribute('role','radiogroup');body.setAttribute('aria-label',this.t('quests'));const hero=this.scene().hero,list=activeJournalEntries(hero),queued=queuedJournalEntries(hero),extra=TASK10_QUEST_TEXT[this.menu.lang]||TASK10_QUEST_TEXT.ru;
   const guide=accordJournal(hero,this.menu.lang),summary=el('aside');summary.className='quest-journal-entry';summary.dataset.campaignJournal='accord';
   const guideText=el('div');guideText.className='quest-journal-content';guideText.append(el('h3',guide.title+' · '+guide.count));
   if(guide.act)guideText.append(el('strong',guide.act));guideText.append(el('p',guide.body));summary.append(guideText);body.append(summary);
   if(!list.length)body.append(el('p',this.t('empty')));for(const {quest:q,progress:p} of list){const card=el('article');card.className='quest-journal-entry';card.dataset.questId=q.id;const content=el('div');content.className='quest-journal-content';content.append(el('h3',questTitle(q,this.menu.lang)),el('p',questDescription(q,this.menu.lang)),el('p',(p.state==='completed'?(QUEST_TEXT[this.menu.lang]||QUEST_TEXT.ru).claim:this.t(p.state))+' · '+p.progress+' / '+p.required));const track=this.scene().questTracker?.createButton(q.id,()=>this.showReadOnly('quests'));if(track)card.append(track);card.append(content);body.append(card);}if(queued.length){const queue=el('section');queue.dataset.questQueue='legacy';queue.append(el('h3',extra.queueTitle),el('p',extra.queueBody));for(const {quest:q,progress:p}of queued){const card=el('article');card.dataset.queuedQuestId=q.id;card.append(el('h4',questTitle(q,this.menu.lang)),el('p',extra.queued+' · '+p.progress+' / '+p.required));queue.append(card);}body.append(queue);}body.append(el('p',this.t('return')));}
  else for(const [heading,description]of [['movement','movementBody'],['skills','skillsBody'],['loot','lootBody'],['saves','savesBody']])body.append(el('h3',this.t(heading)),el('p',this.t(description)));
  this.root.hidden=false;
 }
 destroy(){this.observer.disconnect();document.removeEventListener('keydown',this.escape);this.root.remove();}
}
