import {GAME_CHAT_CHANNELS,GAME_CHAT_NAME_MAX,GAME_CHAT_TEXT_MAX,GameChatLog} from '../systems/gameChat.js';
import {gameChatLine,gameChatText} from './gameChatText.js';
import {worldLoadingActive} from './WorldLoading.js';
const channels=Object.keys(GAME_CHAT_CHANNELS),messageGlyph='◇';
const node=(tag,cls,label)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(label!==undefined)n.textContent=label;return n;};
const button=(cls,label)=>{const n=node('button',cls,label);n.type='button';return n;};
const intersects=(a,b)=>a.x<b.right+4&&a.x+a.width>b.left-4&&a.y<b.bottom+4&&a.y+a.height>b.top-4;
// Prefer the upper HUD zone without covering resource bars, a quest tracker,
// target stats, minimap or buttons. Very tight layouts retain just the opener.
export function gameChatPlacement(width,height,obstacles,left=8,top=6){
 const maxY=Math.max(top,height*.66),right=Math.max(left,width-8),full=Math.min(284,Math.max(156,width*.36));
 for(const [w,h,iconOnly] of [[full,54,false],[Math.min(full,186),54,false],[Math.min(full,137),54,false],[44,44,true]]){
  const xs=[left,...obstacles.flatMap(b=>[b.right+6,b.left-w-6]),(width-w)/2,right-w],
   ys=[top,top+51,top+97,...obstacles.map(b=>b.bottom+5)].filter(y=>y+h<=maxY+1);
  const candidates=[];
  for(const x of xs)for(const y of ys){
   const a={x,y,width:w,height:h,iconOnly};
   if(x>=left&&x+w<=right&&y>=top&&!obstacles.some(b=>intersects(a,b)))candidates.push(a);
  }
  candidates.sort((a,b)=>(a.y+a.x*.12)-(b.y+b.x*.12));
  if(candidates.length)return candidates[0];
 }
 return null;
}
export class GameChat{
 constructor(scene){
  this.scene=scene;this.log=new GameChatLog();this.channel='local';this.opened=false;this.dirty=true;
  this.preview=button('game-chat-preview');this.preview.hidden=true;this.preview.setAttribute('aria-expanded','false');
  this.previewMark=node('span','chat-preview-mark',messageGlyph);this.previewMark.setAttribute('aria-hidden','true');
  this.previewRows=node('span','chat-preview-rows');this.previewRows.setAttribute('aria-hidden','true');this.preview.append(this.previewMark,this.previewRows);
  this.preview.onclick=()=>this.show();
  this.root=node('section','game-chat-dialog');this.root.id='game-chat-dialog';this.root.hidden=true;this.root.setAttribute('role','dialog');this.root.setAttribute('aria-modal','true');
  this.preview.setAttribute('aria-controls',this.root.id);
  const head=node('header','game-chat-head');this.title=node('h2','game-chat-heading');this.mode=node('p','game-chat-mode');this.closeButton=button('game-chat-close','×');this.closeButton.onclick=()=>this.close(true);head.append(this.title,this.mode,this.closeButton);
  this.tabs=node('nav','game-chat-tabs');this.tabs.setAttribute('role','group');this.tabButtons={};
  for(const key of channels){const tab=button('game-chat-tab');tab.style.setProperty('--chat-color',GAME_CHAT_CHANNELS[key].color);tab.dataset.chatChannel=key;tab.onclick=()=>this.select(key);this.tabs.append(tab);this.tabButtons[key]=tab;}
  this.history=node('div','game-chat-history');this.history.setAttribute('role','log');this.history.setAttribute('aria-live','polite');this.history.tabIndex=0;
  this.form=node('form','game-chat-form');this.to=node('input','game-chat-recipient');this.draft=node('input','game-chat-input');this.send=button('game-chat-send');this.send.type='submit';this.status=node('span','game-chat-status');this.status.setAttribute('role','status');
  this.draft.type=this.to.type='text';this.to.maxLength=GAME_CHAT_NAME_MAX;this.draft.maxLength=GAME_CHAT_TEXT_MAX;
  for(const input of [this.to,this.draft]){input.autocomplete='off';input.spellcheck=false;}
  this.draft.enterKeyHint='send';this.form.append(this.to,this.draft,this.send,this.status);
  this.form.onsubmit=event=>{event.preventDefault();this.submit();};
  this.root.append(head,this.tabs,this.history,this.form);document.body.append(this.preview,this.root);
  this.onKey=event=>{if(this.opened&&event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();this.close(true);}};
  this.onResize=()=>{this.positionKey=null;this.updateViewport();this.update(true);};
  this.watch=null;this.geometry=typeof ResizeObserver==='function'?new ResizeObserver(()=>{this.positionKey=null;}):null;
  document.addEventListener('keydown',this.onKey,true);window.addEventListener('resize',this.onResize);
  document.addEventListener('fullscreenchange',this.onResize);window.visualViewport?.addEventListener('resize',this.onResize);window.visualViewport?.addEventListener('scroll',this.onResize);
  this.updateViewport();this.renderLabels();this.flush();
 }
 get t(){return gameChatText(this.scene.language);}
 otherPanel(){const s=this.scene;return s.panelsOpen?.()&&!this.opened;}
 canOpen(){const s=this.scene;return !s.closed&&s.hero?.hp>0&&!document.hidden&&innerWidth>=innerHeight&&!document.body.classList.contains('menu-open')&&!window.Auralis?.pauseInterface?.active&&!this.otherPanel()&&!worldLoadingActive();}
 show(){
  if(!this.canOpen())return false;
  this.scene.closePanels?.(this);this.scene.controls?.reset();
  this.opened=true;this.root.hidden=false;this.preview.hidden=true;this.preview.setAttribute('aria-expanded','true');
  this.renderLabels();this.renderHistory(true);this.closeButton.focus({preventScroll:true});
  return true;
 }
 close(refocus=false){
  if(!this.opened)return;
  this.opened=false;this.root.hidden=true;this.preview.setAttribute('aria-expanded','false');this.draft.blur();this.to.blur();
  this.update(true);
  if(refocus&&!this.preview.hidden)this.preview.focus({preventScroll:true});
 }
 select(key){
  if(!Object.hasOwn(GAME_CHAT_CHANNELS,key)||key===this.channel)return;
  this.channel=key;this.status.textContent='';this.renderLabels();this.renderHistory(true);
 }
 submit(){
  if(!this.opened||this.root.hidden)return;
  const h=this.scene.hero;
  const result=this.log.echo(this.channel,{text:this.draft.value,author:h.name,recipient:this.to.value,map:this.scene.regionContent?.id,x:h.x,y:h.y});
  if(!result.ok){this.status.textContent=result.reason==='recipient'?this.t.needRecipient:this.t.emptyDraft;return;}
  this.status.textContent='';this.draft.value='';this.dirty=true;this.flush(true);
 }
 event(type,amount,source){
  if(this.log.event(type,amount,source))this.dirty=true;
 }
 renderLabels(){
  const t=this.t,info=GAME_CHAT_CHANNELS[this.channel].readOnly;
  this.lastLanguage=this.scene.language;this.title.textContent=t.title;this.root.setAttribute('aria-label',t.title);this.mode.textContent=info?t.infoNotice:t.notice;
  this.preview.setAttribute('aria-label',t.open);this.preview.title=t.preview;this.closeButton.setAttribute('aria-label',t.close);
  this.tabs.setAttribute('aria-label',t.channelLabel);this.history.setAttribute('aria-label',t.history);
  for(const key of channels){const tab=this.tabButtons[key];tab.textContent=t.channels[key];tab.setAttribute('aria-pressed',String(key===this.channel));}
  this.form.hidden=!!info;this.to.hidden=this.channel!=='whisper';this.to.setAttribute('aria-label',t.recipient);this.to.placeholder=t.recipient;this.draft.setAttribute('aria-label',t.prompt);this.draft.placeholder=t.prompt;this.send.textContent=t.send;
 }
 row(message){
  const {channel,author,body}=gameChatLine(message,this.scene.language),line=node('span','game-chat-line');
  line.style.setProperty('--chat-color',GAME_CHAT_CHANNELS[message.channel].color);line.dataset.chatMessage=String(message.id);
  line.append(node('b','game-chat-line-prefix','['+channel+'] '+author+': '),node('span','game-chat-line-body',body));return line;
 }
 renderHistory(forceBottom=false){
  const atBottom=forceBottom||this.history.scrollHeight-this.history.scrollTop-this.history.clientHeight<30,priorTop=this.history.scrollTop;
  const entries=this.log.entries(this.channel);
  this.history.replaceChildren(...(entries.length?entries.map(m=>this.row(m)):[node('p','game-chat-empty',this.t.empty)]));
  this.renderedMessage=entries.at(-1)?.id??null;
  this.history.scrollTop=atBottom?this.history.scrollHeight:priorTop;
 }
 flush(forceBottom=false){
  if(!this.dirty)return;
  this.dirty=false;const entries=this.log.recent(3);
  this.previewRows.replaceChildren(...(entries.length?entries.map(m=>this.row(m)):[node('span','game-chat-idle',this.t.preview)]));
  if(this.opened){const rows=this.log.entries(this.channel),last=rows.at(-1)?.id??null;
   if(last!==this.renderedMessage||forceBottom)this.renderHistory(forceBottom);
  }
 }
 updateViewport(){
  const vv=window.visualViewport;
  this.root.style.setProperty('--chat-view-height',Math.floor(vv?.height||innerHeight)+'px');
  this.root.style.setProperty('--chat-view-offset',Math.floor(vv?.offsetTop||0)+'px');
 }
 resetLayout(){
  this.geometry?.disconnect();this.watch=null;this.positionKey=null;this.update(true);
 }
 position(){
  if(!this.watch){
   this.watch=[...document.querySelectorAll('#hud,#active-effects,#minimap,#pause-btn,.rpg-toolbar,#target-panel,.quest-tracker,.npc-interact,#joy,#actions button')];
   if(this.geometry)for(const n of this.watch)this.geometry.observe(n);
  }
  const watched=this.watch,width=innerWidth,height=innerHeight;
  const key=width+'x'+height+'|'+watched.map(n=>String(Number(n.hidden))).join('')+'|'+(this.scene.questTracker?.navigation?.questId||'');
  if(key===this.positionKey)return this.placement;
  this.positionKey=key;
  const obstacles=watched.filter(n=>!n.hidden&&n.getClientRects().length).map(n=>n.getBoundingClientRect()).filter(r=>r.width>0&&r.height>0);
  this.placement=gameChatPlacement(width,height,obstacles);
  if(this.placement){const a=this.placement;Object.assign(this.preview.style,{left:a.x+'px',top:a.y+'px',width:a.width+'px',height:a.height+'px'});this.preview.classList.toggle('icon-only',a.iconOnly);}
  return this.placement;
 }
 update(force=false){
  const now=performance.now();
  if(!force&&now<(this.nextUpdate||0))return;
  this.nextUpdate=now+100;
  if(this.lastLanguage!==this.scene.language){this.renderLabels();this.renderHistory();this.dirty=true;}
  this.flush();
  this.preview.hidden=this.opened||!this.canOpen()||!this.position();
 }
 destroy(){
  this.close();document.removeEventListener('keydown',this.onKey,true);window.removeEventListener('resize',this.onResize);document.removeEventListener('fullscreenchange',this.onResize);
  window.visualViewport?.removeEventListener('resize',this.onResize);window.visualViewport?.removeEventListener('scroll',this.onResize);
  this.geometry?.disconnect();this.preview.remove();this.root.remove();
 }
}
