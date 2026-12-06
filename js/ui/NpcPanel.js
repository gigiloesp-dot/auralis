import {getStoryQuestPages} from '../quests/storyQuestData.js';
import {isVipMerchant} from '../npc/settlementVipMerchants.js';
import {npcShopCategory} from '../npc/shopCategories.js';
import {npcDisplayName} from '../npc/npcNames.js';
import {questTurnInNpcId} from '../quests/questReturnNpc.js';
import {itemArt,itemSummary} from './itemPresentation.js';
import {itemRarityLabel} from './gearLabels.js';
import {text as message} from '../i18n/messages.js';
import {QUEST_TEXT,QUESTS,questProgress,questTitle,questDescription,questsForNpc,acceptQuestResult,claimQuest,recordEvent,dailyQuestViewKey} from '../quests/quests.js';
import {buyPotion,sellItem,materialPrice,equipmentPrice,merchantStock,buyEquipment,commitTrade,POTION_PRICE,POTION_LIMIT,CONSUMABLE_ORDER_LIMIT,merchantSellsPotions,merchantReturnScroll,buyReturnScroll,vipShopStock,buyVipItem,merchantRefinementScrolls,buyRefinementScroll,merchantWindPotion,buyWindPotion} from '../systems/trading.js';
import {refinementRank} from '../equipment/refinement.js';
import {itemCount,itemName,itemDefinition} from '../equipment/items.js';
import {NPCS} from '../npc/npcData.js';
import {REGIONS} from '../world/worldData.js';
import {NPC_UI_TEXT} from './npcText.js';
import {TASK10_QUEST_TEXT} from '../quests/task10QuestStrings.js';
import {npcTravelOptions,isNpcTeleporter} from '../world/npcTravel.js';
import {CraftingView} from './CraftingView.js';
import {craftingText} from './craftingText.js';
import {quickItemCount} from '../systems/quickItems.js';
import {potionDescription} from './potionPresentation.js';
const element=(tag,text,className)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(className)e.className=className;return e;};
const roles=npc=>npc.roles||[npc.role];
const TRADE_TABS={
 ru:{goods:'Товары',quests:'Задания',empty:'В сумке нет предметов для продажи.'},
 en:{goods:'Goods',quests:'Quests',empty:'There are no items to sell in your bag.'},
 es:{goods:'Productos',quests:'Misiones',empty:'No hay objetos para vender en la mochila.'},
};
const QUEST_KIND_COPY=Object.freeze({
 ru:{story:'Сюжет',repeat:'Повторяемое задание',daily:'Ежедневное задание',open:'Читать историю',skip:'Пропустить историю',done:'К заданию',prev:'Назад',next:'Дальше'},
 en:{story:'Story',repeat:'Repeatable quest',daily:'Daily quest',open:'Read the story',skip:'Skip story',done:'Back to quest',prev:'Previous',next:'Next'},
 es:{story:'Historia',repeat:'Misión repetible',daily:'Misión diaria',open:'Leer la historia',skip:'Omitir la historia',done:'Volver a la misión',prev:'Anterior',next:'Siguiente'},
});
const SHOP_DIALOG={
 ru:{buy:'Количество',total:'Итого',cancel:'Отмена',purchased:'Куплено',refined:'Продать улучшенный предмет?',warning:'Улучшения будут потеряны. Продажу нельзя отменить.',stale:'Предмет изменился. Открой продажу заново.'},
 en:{buy:'Quantity',total:'Total',cancel:'Cancel',purchased:'Purchased',refined:'Sell refined equipment?',warning:'Refinement will be lost. This sale cannot be undone.',stale:'The item changed. Open the sale again.'},
 es:{buy:'Cantidad',total:'Total',cancel:'Cancelar',purchased:'Comprado',refined:'¿Vender equipo mejorado?',warning:'Perderás las mejoras. No puedes deshacer esta venta.',stale:'El objeto cambió. Vuelve a abrir la venta.'}
};
// Keep the live hero identity used by combat, but make quest acceptance and
// rewards atomic with their durable save (including level-up side effects).
export function commitQuestChange(hero,operation,persist){
 let before;try{before=JSON.parse(JSON.stringify(hero));}catch{return {ok:false,reason:'storage'};}
 const rollback=()=>{for(const key of Object.keys(hero))if(!Object.hasOwn(before,key))delete hero[key];Object.assign(hero,before);};
 try{
  const changed=operation(),result=typeof changed==='boolean'?{ok:changed}:changed||{ok:false,reason:'state'};
  if(!result.ok){rollback();return result;}
  if(persist()!==false)return result;
 }catch{}
 rollback();return {ok:false,reason:'storage'};
}
export class NpcPanel{
 constructor(scene){
  this.scene=scene;this.opened=false;this.tab='quest';this.npc=null;this.messageUntil=0;this.crafting=new CraftingView(this);
  this.language=scene.language||document.documentElement.lang||'ru';this.text=QUEST_TEXT[this.language]||QUEST_TEXT.ru;this.t=NPC_UI_TEXT[this.language]||NPC_UI_TEXT.ru;
  this.button=element('button','','npc-interact');this.button.hidden=true;this.button.onclick=()=>this.show();
  this.journal=element('div','','quest-tracker');this.journal.hidden=true;this.journal.setAttribute('role','button');this.journal.tabIndex=0;this.journal.setAttribute('aria-label',message('questMap',this.language));this.journal.title=message('questMap',this.language);this.journal.onclick=()=>this.scene.mapPanel?.show();this.journal.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();this.scene.mapPanel?.show();}};
  this.root=element('section','','npc-panel');this.root.hidden=true;this.root.setAttribute('role','dialog');this.root.setAttribute('aria-modal','true');
  document.body.append(this.button,this.journal,this.root);
  this.onKey=e=>{if(e.key==='Escape'&&this.opened){if(this.tradeDialog)this.closeTradeDialog();else this.close();}};document.addEventListener('keydown',this.onKey);
 }
 name(npc){return npcDisplayName(npc,this.language);}
 residents(){return (this.scene.world?.npcResidents?.()||this.scene.regionContent?.npcs||NPCS).filter(n=>(!n.region||n.region===(this.scene.hero.region||'forest'))&&Math.hypot(this.scene.hero.x-n.x,this.scene.hero.y-n.y)<=150).sort((a,b)=>Math.hypot(this.scene.hero.x-a.x,this.scene.hero.y-a.y)-Math.hypot(this.scene.hero.x-b.x,this.scene.hero.y-b.y));}
 nearest(){return this.residents()[0];}
 nearby(){return !!this.nearest()&&this.scene.hero.hp>0;}
 update(){
  if(this.messageUntil&&Date.now()>=this.messageUntil){this.messageUntil=0;this.root.querySelectorAll('.npc-status,.npc-trade-feedback').forEach(node=>node.remove());this.root.querySelectorAll('.npc-purchased').forEach(node=>node.classList.remove('npc-purchased'));}
  if(this.opened&&this.dailyViewKey!==dailyQuestViewKey(this.scene.hero))this.render();
  const blocked=['storagePanel','inventoryPanel','characterPanel','skillsPanel','savePanel','mapPanel','dungeonPanel','travelPanel','gameChat'].some(key=>this.scene[key]?.opened);
  const npc=this.nearest();this.button.hidden=this.opened||blocked||!npc||this.scene.hero.hp<=0;
  if(npc)this.button.textContent=this.t.talk+': '+this.name(npc);
  if(this.opened&&!this.residents().some(n=>n.id===this.npc?.id))this.close();
  if(this.scene.questTracker)this.scene.questTracker.update();
  else{const active=QUESTS.filter(q=>['active','completed'].includes(questProgress(this.scene.hero,q.id).state));this.journal.hidden=blocked||this.opened||!active.length;this.journal.textContent=active.slice(0,3).map(q=>{const p=questProgress(this.scene.hero,q.id);return `${questTitle(q,this.language)}: ${p.progress}/${p.required}`;}).join(' · ');}
 }
 show(npc=this.nearest()){
  if(!npc||this.scene.hero.hp<=0)return;
  npc=this.residents().find(n=>n.id===npc.id);if(!npc)return;
  this.scene.closePanels?.(this);this.scene.interactions?.hide();this.scene.savePanel?.close();this.scene.storagePanel?.close();this.scene.mapPanel?.close();this.scene.dungeonPanel?.close();this.scene.controls?.reset?.();
  this.scene.inventoryPanel?.close();this.scene.characterPanel?.close();this.scene.skillsPanel?.close();this.npc=npc;this.crafting.reset();
  const vip=isVipMerchant(npc),openShop=!!npcShopCategory(npc);this.tab=isNpcTeleporter(npc)?'travel':vip||openShop?'services':npc.appearanceId&&!roles(npc).includes('questGiver')?'info':'quest';this.opened=true;this.button.hidden=true;this.journal.hidden=true;this.root.hidden=false;
  if(!vip&&recordEvent(this.scene.hero,'talk',{npcId:npc.id,region:this.scene.hero.region}))this.scene.save();if(!vip&&!openShop&&!isNpcTeleporter(npc)&&questsForNpc(this.scene.hero,npc.id).some(q=>questProgress(this.scene.hero,q.id).state==='completed'&&questTurnInNpcId(q)===npc.id))this.tab='quest';this.renderFromTop();
 }
 renderFromTop(){this.render();this.root.scrollTop=0;}
 close(){this.closeTradeDialog(false);this.opened=false;this.root.scrollTop=0;this.messageUntil=0;this.root.hidden=true;}
 action(label,fn){const button=element('button',label);button.type='button';button.onclick=fn;return button;}
 render(message=''){
  if(!this.npc)return;this.closeTradeDialog(false);this.dailyViewKey=dailyQuestViewKey(this.scene.hero);
  const t=this.t,npc=this.npc,vip=isVipMerchant(npc),isShop=Boolean(npcShopCategory(npc)),merchant=vip||isShop,travel=isNpcTeleporter(npc),copy=craftingText(this.language);
  const hasQuests=!travel&&questsForNpc(this.scene.hero,npc.id).length>0;
  if(merchant&&this.tab==='quest'&&!hasQuests)this.tab='services';
  const hasLore=Boolean(npc.dialogue?.[this.language]?.trim());
  const canStore=!travel&&roles(npc).includes('storage');
  const simple=!travel&&!merchant&&!hasQuests&&!hasLore;
  if(!travel&&!merchant){
   if(this.tab==='quest'&&!hasQuests)this.tab=hasLore?'info':'resident';
   if(this.tab==='info'&&!hasLore)this.tab=hasQuests?'quest':'resident';
  }
  this.root.className='npc-panel'+(travel?' npc-travel-only':vip&&this.tab==='shop'?' npc-vip-shop':'')+(this.tab==='services'||simple?' npc-services':this.tab==='craft'?' npc-craft-panel':'');
  this.root.replaceChildren();this.root.setAttribute('aria-label',this.name(npc));
  const heading=element('div','','npc-heading');heading.append(element('h2',this.name(npc)));
  if(merchant&&this.tab!=='services'){
   const back=this.action(copy.back,()=>{this.tab='services';this.renderFromTop();});
   back.dataset.npcBack='';heading.append(back);
  }
  const close=this.action(t.close,()=>this.close());close.dataset.npcClose='';heading.append(close);this.root.append(heading);
  if(merchant&&this.tab==='services'){this.renderServices(hasQuests);return;}
  if(merchant&&this.tab==='craft'){this.crafting.render();return;}
  if(vip&&this.tab==='shop'){this.renderVipShop(message);return;}
  if(merchant&&this.tab==='quest'){this.renderQuests(message);return;}
  const tabs=element('div','','npc-tabs'),tradeTabs=TRADE_TABS[this.language]||TRADE_TABS.ru;
  const available=travel?[['travel',t.travel]]:isShop?[['shop',tradeTabs.goods],['sell',t.sell]]:[
   ...(hasQuests?[['quest',this.text.questsTab]]:[]),
   ...(hasLore?[['info',t.info]]:[]),
  ];
  for(const [id,label]of available){
   const button=this.action(label,()=>{this.tab=id;this.renderFromTop();});button.dataset.npcTab=id;
   if(isShop&&id==='quest')button.dataset.npcQuests='';
   button.setAttribute('aria-pressed',String(this.tab===id));tabs.append(button);
  }
  if(available.length>1||travel||isShop)this.root.append(tabs);
  if(canStore){
   const actions=element('div','','npc-services-actions'),storage=this.action(t.storage,()=>{this.close();this.scene.storagePanel?.show(npc);});
   storage.dataset.npcStorage='';actions.append(storage);this.root.append(actions);
  }
  if(simple)return;
  if(isNpcTeleporter(npc))this.tab='travel';
  if(this.tab==='shop')this.renderShop(message);else if(this.tab==='sell')this.renderSell(message);else if(this.tab==='travel')this.renderTravel(message);else if(this.tab==='info')this.renderInfo();else this.renderQuests(message);
 }
 renderServices(hasQuests){
  const copy=craftingText(this.language),actions=element('div','','npc-services-actions');
  const services=[['shop',copy.shop,true],['quest',copy.quests,hasQuests],['craft',copy.craft,true]];
  for(const [tab,label,enabled] of services){
   const b=this.action(label,()=>{
    this.tab=tab;
    this.renderFromTop();
   });
   b.dataset.npcService=tab;b.disabled=!enabled;
   if(tab==='quest'&&enabled)b.dataset.npcQuests='';
   if(tab==='shop')b.classList.add('primary');
   if(tab==='quest'&&!enabled)b.title=copy.noQuests;
   actions.append(b);
  }
  this.root.append(actions);
 }
 renderQuests(message=''){
  const h=this.scene.hero,t=this.t,npc=this.npc,quests=questsForNpc(h,npc.id),extra=TASK10_QUEST_TEXT[this.language]||TASK10_QUEST_TEXT.ru;
  if(!quests.length){this.root.append(element('p',t.empty));return;}
  for(const quest of quests){
   const p=questProgress(h,quest.id),card=element('article','','npc-quest');card.dataset.questId=quest.id;
   const copy=QUEST_KIND_COPY[this.language]||QUEST_KIND_COPY.ru;
   card.dataset.questKind=quest.daily?'daily':quest.repeat==='unlimited'?'repeat':'story';
   card.append(element('span',copy[card.dataset.questKind],'npc-quest-kind'),element('h3',questTitle(quest,this.language)));
   const details=element('div','','npc-quest-details');
   if(card.dataset.questKind==='story')this.renderStory(card,details,getStoryQuestPages(quest,this.language),copy);
   card.append(details);
   details.append(element('p',questDescription(quest,this.language)),element('p',`${t.level}: ${quest.level||1}${quest.repeat==='unlimited'&&quest.maxLevel&&quest.maxLevel!==quest.level?`–${quest.maxLevel}`:''} · ${p.progress}/${p.required}`));
   if(quest.location){const region=REGIONS[quest.location.region];details.append(element('p',`${t.target}: ${region?.names?.[this.language]||quest.location.region} · X ${Math.round(quest.location.x)} / Y ${Math.round(quest.location.y)}`,'npc-target'));}
   const reward=[`${quest.xp||0} ${t.xp}`,`${quest.gold||0} ${t.gold}`];if(quest.daily)reward.push(extra.potionReward);if(quest.reward)reward.push(`${itemName(quest.reward,this.language)} ×${quest.reward.quantity||1}`);details.append(element('p',t.reward+': '+reward.join(' · ')));
   if(p.state==='available'&&quest.npcId===npc.id){const button=this.action(this.text.accept,()=>{const result=commitQuestChange(h,()=>acceptQuestResult(h,quest.id,npc.id),()=>this.scene.save());if(result.ok){this.scene.questTracker?.update(true);this.render();}else this.render(result.reason==='storage'?t.storageFailure:result.reason==='activeLimit'?extra.activeLimit:t.invalid);});button.dataset.questAccept='';if(quest.id!=='forestWolves')button.setAttribute('aria-label',this.text.accept+': '+questTitle(quest,this.language));details.append(button);}
   else if(p.state==='completed'&&questTurnInNpcId(quest)===npc.id){const button=this.action(this.text.claim,()=>{const result=commitQuestChange(h,()=>claimQuest(h,quest.id,npc.id),()=>this.scene.save());this.scene.refreshHud();if(result.ok){this.scene.onQuestAward?.(quest,result.xpAwarded);this.scene.refreshPotions?.();this.scene.questTracker?.update(true);this.render();}else this.render(result.reason==='storage'?t.storageFailure:result.reason==='potionCapacity'?extra.potionCapacity:t.full);});button.dataset.questClaim='';if(quest.id!=='forestWolves')button.setAttribute('aria-label',this.text.claim+': '+questTitle(quest,this.language));details.append(button);}
   else{details.append(element('p',p.state==='queued'?extra.queued:quest.daily&&p.state==='claimed'?extra.todayClaimed:t[p.state]||t.active));if(p.state==='locked'&&quest.requires?.length)details.append(element('p',t.requires+': '+quest.requires.map(id=>questTitle(QUESTS.find(q=>q.id===id)||{id},this.language)).join(', ')));if(['active','completed'].includes(p.state)){const target=NPCS.find(n=>n.id===questTurnInNpcId(quest));if(target)details.append(element('p',`${t.returnTo}: ${this.name(target)} · X ${target.x} / Y ${target.y}`));}}
   this.root.append(card);
  }
  if(message)this.root.append(element('p',message,'npc-status'));
 }
 renderStory(card,details,pages,copy){
  if(!pages.length)return;
  const intro=element('p',pages[0].split(/(?<=[.!?…])\s+/u)[0],'npc-story-teaser');
  const read=this.action(copy.open,()=>{page=0;showPage();intro.hidden=true;read.hidden=true;details.hidden=true;reader.hidden=false;body.focus();});
  read.dataset.questStoryOpen='';read.className='npc-story-open';
  const reader=element('section','','npc-story-reader');reader.hidden=true;reader.setAttribute('aria-label',copy.story);
  const body=element('p','','npc-story-page');body.tabIndex=-1;body.setAttribute('aria-live','polite');
  const controls=element('div','','npc-story-controls'),counter=element('span','','npc-story-counter');
  let page=0;
  const leave=()=>{reader.hidden=true;intro.hidden=false;read.hidden=false;details.hidden=false;(details.querySelector('button')||read).focus();};
  const previous=this.action(copy.prev,()=>{if(page>0){page--;showPage();}});
  const next=this.action(copy.next,()=>{if(page<pages.length-1){page++;showPage();}else leave();});
  const skip=this.action(copy.skip,leave);skip.dataset.questStorySkip='';next.dataset.questStoryNext='';
  function showPage(){body.textContent=pages[page];counter.textContent=`${page+1} / ${pages.length}`;previous.disabled=page===0;next.textContent=page===pages.length-1?copy.done:copy.next;}
  controls.append(previous,counter,next,skip);reader.append(body,controls);
  card.append(intro,read,reader);
 }
 renderInfo(){
  const dialogue=this.npc.dialogue?.[this.language];
  if(dialogue)this.root.append(element('p',dialogue,'npc-dialogue'));
 }
 renderTravel(message=''){
  const npc=this.npc,t=this.t,h=this.scene.hero,body=element('div','','npc-travel-body'),dialogue=npc.dialogue?.[this.language];if(dialogue){const intro=element('p',dialogue.split(/(?<=[.!?])\s+/)[0],'npc-dialogue');intro.title=dialogue;body.append(intro);}body.append(element('p',t.arrivalOnly,'npc-travel-hint'));
  const options=npcTravelOptions(h,npc);
  for(const [scope,title]of [['regions',t.otherRegions],['local',t.localZones]]){
   const destinations=options.filter(r=>scope==='local'?r.region===h.region:r.region!==h.region);if(!destinations.length)continue;
   const section=element('section','','npc-travel-group');section.dataset.travelGroup=scope;section.append(element('h3',title));
   const list=element('div','','npc-travel-list');
   for(const receiver of destinations){const full=receiver.region===h.region?receiver.names[this.language]:REGIONS[receiver.region].names[this.language],label=full.length>30?full.slice(0,29)+'…':full,button=this.action(label,async()=>{
    const result=await this.scene.withWorldLoading(receiver.region,()=>this.scene.world.travelFromNpc(npc.id,receiver.id));
    if(!result.ok){this.npc=npc;this.tab='travel';this.opened=true;this.root.hidden=false;this.render(result.reason==='storage'?t.storageFailure:result.reason==='transition'?t.travelFailure:result.reason==='blocked'?t.arrivalBlocked:t.invalid);}
   });button.title=full;button.setAttribute('aria-label',full);button.dataset.travelReceiver=receiver.id;button.dataset.travelScope=scope;list.append(button);}
   section.append(list);body.append(section);
  }
  if(message)body.append(element('p',message,'npc-status'));this.root.append(body);
 }
 renderVipShop(message=''){
  const h=this.scene.hero,npc=this.npc,t=this.t,copy=this.text,format=new Intl.NumberFormat(this.language),stock=vipShopStock(npc);
  this.root.append(element('p',copy.gold+': '+format.format(h.gold||0),'npc-vip-balance'));
  this.root.append(element('p',t.vipRefinementHint,'npc-dialogue npc-vip-hint'));
  const list=element('div','','npc-vip-stock');this.root.append(list);
  for(const id of new Set(stock.map(o=>o.id))){
   const offers=stock.filter(o=>o.id===id),item=offers[0],name=itemName(item,this.language);
   const card=element('section','','npc-vip-card'),heading=element('div','','npc-vip-title');
   card.dataset.vipItem=id;heading.append(itemArt(item),element('strong',name));card.append(heading);
   const actions=element('div','','npc-vip-actions');
   for(const offer of offers){
    const button=this.action('',()=>{
     const live=this.residents().find(n=>n.id===npc.id);
     const result=commitTrade(h,()=>buyVipItem(h,live,offer.offerId),()=>this.scene.save());
     if(result.ok)this.persistTrade(this.tradeCopy.purchased,'vip:'+offer.offerId);
     else this.render(result.reason==='storage'?t.storageFailure:t[result.reason]||t.invalid);
    });
    button.dataset.vipOffer=offer.offerId;button.dataset.npcBuyFeedback='vip:'+offer.offerId;
    button.setAttribute('aria-label',copy.buy+': '+name+' ×'+offer.quantity+' · '+format.format(offer.price)+' '+t.gold);
    button.append(element('strong','×'+offer.quantity),element('small',format.format(offer.price)+' '+t.gold));
    button.disabled=(h.gold||0)<offer.price;actions.append(button);
   }
   card.append(actions);list.append(card);
  }
  if(message){const status=element('p',message,'npc-status');status.setAttribute('role','status');this.root.append(status);}
 }
 get tradeCopy(){return SHOP_DIALOG[this.language]||SHOP_DIALOG.ru;}
 tradeText(result){return result.reason==='storage'?this.t.storageFailure:result.reason==='stale'?this.tradeCopy.stale:this.t[result.reason]||this.t.invalid;}
 closeTradeDialog(restoreFocus=true){
  if(!this.tradeDialog)return;
  this.tradeViewportCleanup?.();this.tradeViewportCleanup=null;
  this.tradeDialog.remove();this.tradeDialog=null;this.root.inert=false;
  if(restoreFocus&&this.tradeOpener?.isConnected)this.tradeOpener.focus({preventScroll:true});
  this.tradeOpener=null;
 }
 openTradeDialog({title,name,opener,onConfirm,confirmText,warning,price,max,formatFailure}){
  this.closeTradeDialog(false);
  const c=this.tradeCopy,localNumber=new Intl.NumberFormat(this.language),overlay=element('div','','npc-trade-overlay'),box=element('section','','npc-trade-modal');
  box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label',title);
  box.append(element('h3',title),element('p',name,'npc-trade-item'));
  if(warning)box.append(element('p',warning,'npc-trade-warning'));
  let input;
  const total=element('p','','npc-trade-total');total.setAttribute('aria-live','polite');
  const error=element('p','','npc-trade-error');error.setAttribute('role','status');
  const read=()=>input&&/^\d+$/.test(input.value)?Number(input.value):input?0:1;
  const valid=amount=>Number.isSafeInteger(amount)&&amount>0&&amount<=(max??1);
  const confirm=this.action(confirmText,()=>{
   if(!overlay.isConnected||confirm.disabled)return;
   const amount=read();if(!valid(amount))return;
   confirm.disabled=true;
   const result=onConfirm(amount);
   if(result?.ok||!overlay.isConnected)return;
   error.textContent=(formatFailure||((failure)=>this.tradeText(failure)))(result||{reason:'invalid'});confirm.disabled=false;
  });
  confirm.dataset.npcTradeConfirm='';
  if(max!==undefined){
   const label=element('label',c.buy,'npc-trade-quantity');input=element('input');
   input.type='text';input.inputMode='numeric';input.enterKeyHint='done';input.pattern='[0-9]*';input.maxLength=String(CONSUMABLE_ORDER_LIMIT).length;input.value='1';
   input.dataset.npcBuyQuantity='';
   const sync=()=>{
    const amount=read();error.textContent='';confirm.disabled=!valid(amount);
    total.textContent=c.total+': '+(valid(amount)?localNumber.format(amount*price)+' '+this.t.gold:'—');
   };
   input.addEventListener('input',sync);
   input.addEventListener('focus',()=>input.select());
   input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();confirm.click();}});
   label.append(input);box.append(label);sync();
  }else total.textContent=c.total+': '+localNumber.format(price)+' '+this.t.gold;
  const actions=element('div','','npc-trade-actions'),cancel=this.action(c.cancel,()=>this.closeTradeDialog());
  cancel.dataset.npcTradeCancel='';
  actions.append(cancel,confirm);box.append(total,error,actions);overlay.append(box);
  overlay.addEventListener('click',e=>{if(e.target===overlay)this.closeTradeDialog();});
  box.addEventListener('keydown',e=>{
   if(e.key!=='Tab')return;
   const choices=[...box.querySelectorAll('input:not(:disabled),button:not(:disabled)')];
   if(e.shiftKey&&document.activeElement===choices[0]){e.preventDefault();choices.at(-1)?.focus();}
   else if(!e.shiftKey&&document.activeElement===choices.at(-1)){e.preventDefault();choices[0]?.focus();}
  });
  this.tradeOpener=opener;this.tradeDialog=overlay;this.root.inert=true;document.body.append(overlay);cancel.focus({preventScroll:true});
  // Android's numeric keyboard can shrink the visible viewport without
  // changing layout viewport units. Keep the dialog scrollable above it.
  const viewport=input&&window.visualViewport;
  if(viewport){
   const fit=()=>{
    if(!overlay.isConnected)return;
    const px=n=>Math.round(n)+'px';
    Object.assign(overlay.style,{inset:'auto',left:px(viewport.offsetLeft),top:px(viewport.offsetTop),width:px(viewport.width),height:px(viewport.height)});
    overlay.style.setProperty('--npc-trade-height',px(viewport.height));
   };
   viewport.addEventListener('resize',fit);viewport.addEventListener('scroll',fit);fit();
   this.tradeViewportCleanup=()=>{viewport.removeEventListener('resize',fit);viewport.removeEventListener('scroll',fit);};
  }
 }
 buyConsumable(id,name,price,max,operation){
  const npc=this.npc,h=this.scene.hero,t=this.text,c=this.tradeCopy;
  const buy=this.action(t.buy,()=>{
   this.openTradeDialog({title:c.buy,name,opener:buy,price,max,confirmText:t.buy,onConfirm:amount=>{
    const live=this.residents().find(n=>n.id===npc.id);
    if(this.scene.hero!==h||this.npc?.id!==npc.id||this.tab!=='shop'||!merchantSellsPotions(live)||!(h.hp>0))return {ok:false,reason:'invalid'};
    const result=commitTrade(h,()=>operation(h,live,amount),()=>this.scene.save());
    if(result.ok)this.persistTrade(c.purchased,'consumable:'+id);
    return result;
   }});
  });
  buy.dataset.npcConsumableBuy=id;buy.dataset.npcBuyFeedback='consumable:'+id;buy.setAttribute('aria-label',t.buy+': '+name);
  buy.disabled=(h.gold||0)<price||max<1;
  return buy;
 }
 renderShop(message=''){
  const h=this.scene.hero,t=this.text,u=this.t;this.root.append(element('h3',`${t.gold}: ${h.gold||0}`));
  for(const resource of merchantSellsPotions(this.npc)?['hp','mp']:[]){
   const row=element('div','','npc-shop-row'),id=resource+'Potion',name=resource==='hp'?t.hpPotion:t.mpPotion;
   row.append(itemSummary({id,rarity:'common'},{language:this.language,definition:{level:1},name,quantity:h.potions?.[resource]||0,price:POTION_PRICE,currency:t.gold}));
   row.append(this.buyConsumable(id,name,POTION_PRICE,POTION_LIMIT,(hero,npc,amount)=>buyPotion(hero,resource,npc,amount)));
   row.lastChild.removeAttribute('aria-label');
   if((h.potions?.[resource]||0)>=POTION_LIMIT)row.lastChild.disabled=true;
   this.root.append(row);
  }
  const wind=merchantWindPotion(this.npc);
  if(wind){
   const row=element('div','','npc-shop-row'),name=itemName(wind,this.language);
   row.dataset.windPotion=wind.id;row.title=name;
   const summary=itemSummary(wind,{language:this.language,name,quantity:quickItemCount(h,wind.id),price:wind.price,currency:t.gold});
   summary.querySelector('.item-summary-copy')?.append(element('small',potionDescription('wind',this.language),'item-summary-meta'));
   row.append(summary,this.buyConsumable(wind.id,name,wind.price,CONSUMABLE_ORDER_LIMIT,buyWindPotion));this.root.append(row);
  }
  const scroll=merchantReturnScroll(this.npc);
  if(scroll){
   const row=element('div','','npc-shop-row'),name=itemName(scroll,this.language);
   row.dataset.returnScroll=scroll.id;row.title=name;
   row.append(itemSummary(scroll,{language:this.language,name,quantity:1,price:scroll.price,currency:t.gold}));
   row.append(this.buyConsumable(scroll.id,name,scroll.price,CONSUMABLE_ORDER_LIMIT,buyReturnScroll));this.root.append(row);
  }
  for(const offer of merchantRefinementScrolls(this.npc)){
   const row=element('div','','npc-shop-row'),name=itemName(offer,this.language);
   row.dataset.refinementScroll=offer.id;
   row.append(itemSummary(offer,{language:this.language,name,quantity:1,price:offer.price,currency:t.gold}));
   row.append(this.buyConsumable(offer.id,name,offer.price,CONSUMABLE_ORDER_LIMIT,(hero,npc,amount)=>buyRefinementScroll(hero,npc,offer.id,amount)));
   this.root.append(row);
  }
  const stock=merchantStock(h,this.npc);
  if(stock.length)this.root.append(element('h3',u.goods));
  for(const offer of stock){
   const row=element('div','','npc-shop-row'),definition=itemDefinition(offer);row.append(itemSummary(offer,{language:this.language,definition,classId:h.classId,quantity:1,price:offer.price,currency:t.gold}));
   const button=this.action(t.buy,()=>{const result=commitTrade(h,()=>buyEquipment(h,this.npc,offer.offerId),()=>this.scene.save());if(result.ok)this.persistTrade(this.tradeCopy.purchased,'gear:'+offer.offerId);else this.render(result.reason==='storage'?u.storageFailure:u[result.reason]||u.invalid);});button.dataset.npcBuyFeedback='gear:'+offer.offerId;button.setAttribute('aria-label',t.buy+': '+itemName(offer,this.language)+' · '+itemRarityLabel(offer,this.language,definition));button.disabled=(h.gold||0)<offer.price||(h.level||1)<offer.minLevel;row.append(button);this.root.append(row);
  }
  if(message)this.root.append(element('p',message,'npc-status'));
 }
 renderSell(message=''){
  const h=this.scene.hero,t=this.text,u=this.t;
  this.root.append(element('h3',`${t.gold}: ${h.gold||0}`));
  let count=0;
  (h.inventory||[]).forEach((item,index)=>{
   const price=itemDefinition(item)?.slot?Math.max(1,Math.floor(equipmentPrice(item)*.25)):materialPrice(item);
   if(!price)return;
   count++;
   const quantity=itemCount(item),rank=refinementRank(item),row=element('div','','npc-shop-row');
   const summary=itemSummary(item,{language:this.language,classId:h.classId,quantity,price,currency:t.gold});
   if(rank>0){
    const title=summary.querySelector('.item-summary-name'),prefix='+'+rank+' ';
    if(title?.textContent.startsWith(prefix))title.replaceChildren(element('span',prefix.trim(),'npc-refinement-badge'),' '+title.textContent.slice(prefix.length));
   }
   row.append(summary);
   const npc=this.npc;
   const runSale=(options,confirming=false)=>{
    if(this.scene.hero!==h||this.npc?.id!==npc.id||this.tab!=='sell'||!(h.hp>0)||!this.residents().some(n=>n.id===npc.id))return {ok:false,reason:'invalid'};
    const result=commitTrade(h,()=>sellItem(h,index,quantity,options),()=>this.scene.save());
    if(result.ok)this.persistTrade(u.sold);
    else if(!confirming)this.render(this.tradeText(result));
    return result;
   };
   const sell=this.action(`${t.sell} ×${quantity} (+${price*quantity})`,()=>{
    const c=this.tradeCopy;
    if(rank>0){
     this.openTradeDialog({title:c.refined,name:itemName(item,this.language),opener:sell,price:price*quantity,
      warning:c.warning,confirmText:t.sell,onConfirm:()=>runSale({expectedItem:item,confirmedRank:rank},true)});
    }else runSale({expectedItem:item});
   });
   sell.dataset.npcSellIndex=String(index);
   row.append(sell);this.root.append(row);
  });
  if(!count)this.root.append(element('p',(TRADE_TABS[this.language]||TRADE_TABS.ru).empty));
  this.root.append(element('p',u.equipped));
  if(message)this.root.append(element('p',message,'npc-status'));
 }
 persistTrade(message,purchasedId){
  this.scene.refreshHud();this.scene.refreshPotions?.();this.messageUntil=Date.now()+3000;
  if(!purchasedId){this.scene.notify?.(message);this.render(message);return;}
  const top=this.root.scrollTop;
  this.render();this.root.scrollTop=top;
  this.root.querySelector('[data-npc-buy-feedback="'+purchasedId+'"]')?.classList.add('npc-purchased');
  const feedback=element('p',message,'npc-trade-feedback');feedback.setAttribute('role','status');this.root.append(feedback);
 }
 destroy(){this.closeTradeDialog(false);document.removeEventListener('keydown',this.onKey);this.button.remove();this.journal.remove();this.root.remove();this.opened=false;}
}
