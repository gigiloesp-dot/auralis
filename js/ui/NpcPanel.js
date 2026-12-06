import {isVipMerchant} from '../npc/settlementVipMerchants.js';
import {npcShopCategory} from '../npc/shopCategories.js';
import {npcDisplayName} from '../npc/npcNames.js';
import {questTurnInNpcId} from '../quests/questReturnNpc.js';
import {itemArt,itemSummary} from './itemPresentation.js';
import {itemRarityLabel} from './gearLabels.js';
import {text as message} from '../i18n/messages.js';
import {QUEST_TEXT,QUESTS,questProgress,questTitle,questDescription,questsForNpc,acceptQuestResult,claimQuest,recordEvent,dailyQuestViewKey} from '../quests/quests.js';
import {buyPotion,sellItem,materialPrice,equipmentPrice,merchantStock,buyEquipment,commitTrade,POTION_PRICE,merchantSellsPotions,merchantReturnScroll,buyReturnScroll,vipShopStock,buyVipItem,merchantRefinementScrolls,buyRefinementScroll} from '../systems/trading.js';
import {itemCount,itemName,itemDefinition} from '../equipment/items.js';
import {NPCS} from '../npc/npcData.js';
import {REGIONS} from '../world/worldData.js';
import {NPC_UI_TEXT} from './npcText.js';
import {TASK10_QUEST_TEXT} from '../quests/task10QuestStrings.js';
import {npcTravelOptions,isNpcTeleporter} from '../world/npcTravel.js';
const element=(tag,text,className)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(className)e.className=className;return e;};
const roles=npc=>npc.roles||[npc.role];
const TRADE_TABS={
 ru:{goods:'Товары',quests:'Задания',empty:'В сумке нет предметов для продажи.'},
 en:{goods:'Goods',quests:'Quests',empty:'There are no items to sell in your bag.'},
 es:{goods:'Productos',quests:'Misiones',empty:'No hay objetos para vender en la mochila.'},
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
  this.scene=scene;this.opened=false;this.tab='quest';this.npc=null;this.messageUntil=0;
  this.language=scene.language||document.documentElement.lang||'ru';this.text=QUEST_TEXT[this.language]||QUEST_TEXT.ru;this.t=NPC_UI_TEXT[this.language]||NPC_UI_TEXT.ru;
  this.button=element('button','','npc-interact');this.button.hidden=true;this.button.onclick=()=>this.show();
  this.journal=element('div','','quest-tracker');this.journal.hidden=true;this.journal.setAttribute('role','button');this.journal.tabIndex=0;this.journal.setAttribute('aria-label',message('questMap',this.language));this.journal.title=message('questMap',this.language);this.journal.onclick=()=>this.scene.mapPanel?.show();this.journal.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();this.scene.mapPanel?.show();}};
  this.root=element('section','','npc-panel');this.root.hidden=true;this.root.setAttribute('role','dialog');this.root.setAttribute('aria-modal','true');
  document.body.append(this.button,this.journal,this.root);
  this.onKey=e=>{if(e.key==='Escape'&&this.opened)this.close();};document.addEventListener('keydown',this.onKey);
 }
 name(npc){return npcDisplayName(npc,this.language);}
 residents(){return (this.scene.world?.npcResidents?.()||this.scene.regionContent?.npcs||NPCS).filter(n=>(!n.region||n.region===(this.scene.hero.region||'forest'))&&Math.hypot(this.scene.hero.x-n.x,this.scene.hero.y-n.y)<=150).sort((a,b)=>Math.hypot(this.scene.hero.x-a.x,this.scene.hero.y-a.y)-Math.hypot(this.scene.hero.x-b.x,this.scene.hero.y-b.y));}
 nearest(){return this.residents()[0];}
 nearby(){return !!this.nearest()&&this.scene.hero.hp>0;}
 update(){
  if(this.messageUntil&&Date.now()>=this.messageUntil){this.messageUntil=0;this.root.querySelectorAll('.npc-status').forEach(node=>node.remove());}
  if(this.opened&&this.dailyViewKey!==dailyQuestViewKey(this.scene.hero))this.render();
  const blocked=['storagePanel','inventoryPanel','characterPanel','skillsPanel','savePanel','mapPanel','dungeonPanel','travelPanel'].some(key=>this.scene[key]?.opened);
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
  this.scene.inventoryPanel?.close();this.scene.characterPanel?.close();this.scene.skillsPanel?.close();this.npc=npc;
  const vip=isVipMerchant(npc),openShop=!!npcShopCategory(npc);this.tab=vip?'vip':isNpcTeleporter(npc)?'travel':openShop?'shop':npc.appearanceId&&!roles(npc).includes('questGiver')?'info':'quest';this.opened=true;this.button.hidden=true;this.journal.hidden=true;this.root.hidden=false;
  if(!vip&&recordEvent(this.scene.hero,'talk',{npcId:npc.id,region:this.scene.hero.region}))this.scene.save();if(!vip&&!openShop&&!isNpcTeleporter(npc)&&questsForNpc(this.scene.hero,npc.id).some(q=>questProgress(this.scene.hero,q.id).state==='completed'&&questTurnInNpcId(q)===npc.id))this.tab='quest';this.renderFromTop();
 }
 renderFromTop(){this.render();this.root.scrollTop=0;}
 close(){this.opened=false;this.root.scrollTop=0;this.messageUntil=0;this.root.hidden=true;}
 action(label,fn){const button=element('button',label);button.type='button';button.onclick=fn;return button;}
 render(message=''){
  if(!this.npc)return;this.dailyViewKey=dailyQuestViewKey(this.scene.hero);const t=this.t,npc=this.npc;this.root.className='npc-panel'+(isNpcTeleporter(npc)?' npc-travel-only':isVipMerchant(npc)?' npc-vip-shop':'');this.root.replaceChildren();this.root.setAttribute('aria-label',this.name(npc));
  const heading=element('div','','npc-heading');heading.append(element('h2',this.name(npc)),this.action(t.close,()=>this.close()));this.root.append(heading);
  if(isVipMerchant(npc)){
   this.renderVipShop(message);
   return;
  }
  const residents=this.residents();if(residents.length>1&&!isNpcTeleporter(npc)){const label=element('label',t.nearby,'npc-selector'),select=element('select');for(const resident of residents){const option=element('option',this.name(resident));option.value=resident.id;select.append(option);}select.value=npc.id;select.onchange=()=>this.show(residents.find(n=>n.id===select.value));label.append(select);this.root.append(label);}
  const tabs=element('div','','npc-tabs'),tradeTabs=TRADE_TABS[this.language]||TRADE_TABS.ru;
  const isShop=!!npcShopCategory(npc),hasQuests=!isNpcTeleporter(npc)&&questsForNpc(this.scene.hero,npc.id).length>0;
  if(isShop&&this.tab==='quest'&&!hasQuests){this.tab='shop';this.root.scrollTop=0;}
  const available=isNpcTeleporter(npc)?[['travel',t.travel]]:isShop?[
   ['shop',tradeTabs.goods],['sell',t.sell],...(hasQuests?[['quest',tradeTabs.quests]]:[])
  ]:[
   ...(!npc.appearanceId||roles(npc).includes('questGiver')||hasQuests?[['quest',this.text.questsTab]]:[]),
   ['info',t.info],
  ];
  for(const [id,label]of available){
   const button=this.action(label,()=>{this.tab=id;this.renderFromTop();});button.dataset.npcTab=id;
   if(isShop&&id==='quest')button.dataset.npcQuests='';
   button.setAttribute('aria-pressed',String(this.tab===id));tabs.append(button);
  }
  this.root.append(tabs);
  if(!isNpcTeleporter(npc)&&roles(npc).includes('storage'))this.root.append(this.action(t.storage,()=>{this.close();this.scene.storagePanel?.show(npc);}));
  if(isNpcTeleporter(npc))this.tab='travel';
  if(this.tab==='shop')this.renderShop(message);else if(this.tab==='sell')this.renderSell(message);else if(this.tab==='travel')this.renderTravel(message);else if(this.tab==='info')this.renderInfo();else this.renderQuests(message);
 }
 renderQuests(message=''){
  const h=this.scene.hero,t=this.t,npc=this.npc,quests=questsForNpc(h,npc.id),extra=TASK10_QUEST_TEXT[this.language]||TASK10_QUEST_TEXT.ru;
  if(!quests.length){this.root.append(element('p',t.empty));this.renderInfo();return;}
  for(const quest of quests){
   const p=questProgress(h,quest.id),card=element('article','','npc-quest');card.dataset.questId=quest.id;
   card.append(element('h3',questTitle(quest,this.language)),element('p',questDescription(quest,this.language)),element('p',`${t.level}: ${quest.level||1} · ${p.progress}/${p.required}`));
   if(quest.location){const region=REGIONS[quest.location.region];card.append(element('p',`${t.target}: ${region?.names?.[this.language]||quest.location.region} · X ${Math.round(quest.location.x)} / Y ${Math.round(quest.location.y)}`,'npc-target'));}
   const reward=[`${quest.xp||0} ${t.xp}`,`${quest.gold||0} ${t.gold}`];if(quest.daily)reward.push(extra.potionReward);if(quest.reward)reward.push(`${itemName(quest.reward,this.language)} ×${quest.reward.quantity||1}`);card.append(element('p',t.reward+': '+reward.join(' · ')));
   if(p.state==='available'&&quest.npcId===npc.id){const button=this.action(this.text.accept,()=>{const result=commitQuestChange(h,()=>acceptQuestResult(h,quest.id,npc.id),()=>this.scene.save());if(result.ok){this.scene.questTracker?.update(true);this.render();}else this.render(result.reason==='storage'?t.storageFailure:result.reason==='activeLimit'?extra.activeLimit:t.invalid);});if(quest.id!=='forestWolves')button.setAttribute('aria-label',this.text.accept+': '+questTitle(quest,this.language));card.append(button);}
   else if(p.state==='completed'&&questTurnInNpcId(quest)===npc.id){const button=this.action(this.text.claim,()=>{const result=commitQuestChange(h,()=>claimQuest(h,quest.id,npc.id),()=>this.scene.save());this.scene.refreshHud();if(result.ok){this.scene.refreshPotions?.();this.scene.questTracker?.update(true);this.render();}else this.render(result.reason==='storage'?t.storageFailure:result.reason==='potionCapacity'?extra.potionCapacity:t.full);});if(quest.id!=='forestWolves')button.setAttribute('aria-label',this.text.claim+': '+questTitle(quest,this.language));card.append(button);}
   else{card.append(element('p',p.state==='queued'?extra.queued:quest.daily&&p.state==='claimed'?extra.todayClaimed:t[p.state]||t.active));if(p.state==='locked'&&quest.requires?.length)card.append(element('p',t.requires+': '+quest.requires.map(id=>questTitle(QUESTS.find(q=>q.id===id)||{id},this.language)).join(', ')));if(['active','completed'].includes(p.state)){const target=NPCS.find(n=>n.id===questTurnInNpcId(quest));if(target)card.append(element('p',`${t.returnTo}: ${this.name(target)} · X ${target.x} / Y ${target.y}`));}}
   this.root.append(card);
  }
  if(message)this.root.append(element('p',message,'npc-status'));
 }
 renderInfo(){
  const content=this.scene.regionContent,t=this.t,npc=this.npc,region=REGIONS[npc.region];
  this.root.append(element('p',`${t.region}: ${region?.names?.[this.language]||npc.region} · X ${npc.x} / Y ${npc.y}`));
  this.root.append(element('p',npc.roleNames?.[this.language]||roles(npc).map(role=>t[role==='storage'?'storageRole':role]||role).join(' · ')));
  if(npc.dialogue?.[this.language])this.root.append(element('p',npc.dialogue[this.language],'npc-dialogue'));
  if(content?.towns?.length){this.root.append(element('h3',t.roads));for(const town of content.towns)this.root.append(element('p',`${town.names?.[this.language]||town.name}: X ${town.x??town.spawn.x} / Y ${town.y??town.spawn.y}`));}
  if(content?.portals?.length){this.root.append(element('h3',t.portals));for(const portal of content.portals)this.root.append(element('p',`${REGIONS[portal.toRegion]?.names?.[this.language]||portal.toRegion}: X ${portal.x} / Y ${portal.y}`));}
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
     if(result.ok)this.persistTrade(t.bought);
     else this.render(result.reason==='storage'?t.storageFailure:t[result.reason]||t.invalid);
    });
    button.dataset.vipOffer=offer.offerId;
    button.setAttribute('aria-label',copy.buy+': '+name+' ×'+offer.quantity+' · '+format.format(offer.price)+' '+t.gold);
    button.append(element('strong','×'+offer.quantity),element('small',format.format(offer.price)+' '+t.gold));
    button.disabled=(h.gold||0)<offer.price;actions.append(button);
   }
   card.append(actions);list.append(card);
  }
  if(message){const status=element('p',message,'npc-status');status.setAttribute('role','status');this.root.append(status);}
 }
 renderShop(message=''){
  const h=this.scene.hero,t=this.text,u=this.t;this.root.append(element('h3',`${t.gold}: ${h.gold||0}`));
  for(const resource of merchantSellsPotions(this.npc)?['hp','mp']:[]){const row=element('div','','npc-shop-row');row.append(itemSummary({id:resource+'Potion',rarity:'common'},{language:this.language,definition:{level:1},name:resource==='hp'?t.hpPotion:t.mpPotion,quantity:h.potions?.[resource]||0,price:POTION_PRICE,currency:t.gold}));const buy=this.action(t.buy,()=>{const result=commitTrade(h,()=>buyPotion(h,resource,this.npc),()=>this.scene.save());if(result.ok)this.persistTrade(u.bought);else this.render(result.reason==='storage'?u.storageFailure:result.reason==='funds'?u.funds:u.limit);});buy.disabled=(h.gold||0)<POTION_PRICE||(h.potions?.[resource]||0)>=99;row.append(buy);this.root.append(row);}
  const scroll=merchantReturnScroll(this.npc);
  if(scroll){
   const row=element('div','','npc-shop-row'),name=itemName(scroll,this.language);
   row.dataset.returnScroll=scroll.id;row.title=name;
   row.append(itemSummary(scroll,{language:this.language,name,quantity:1,price:scroll.price,currency:t.gold}));
   const buy=this.action(t.buy,()=>{
    const result=commitTrade(h,()=>buyReturnScroll(h,this.npc),()=>this.scene.save());
    if(result.ok)this.persistTrade(u.bought);
    else this.render(result.reason==='storage'?u.storageFailure:u[result.reason]||u.invalid);
   });
   buy.setAttribute('aria-label',t.buy+': '+name);buy.disabled=(h.gold||0)<scroll.price;row.append(buy);this.root.append(row);
  }
  for(const offer of merchantRefinementScrolls(this.npc)){
   const row=element('div','','npc-shop-row');
   row.dataset.refinementScroll=offer.id;
   const name=itemName(offer,this.language);
   row.append(itemSummary(offer,{language:this.language,name,quantity:1,price:offer.price,currency:t.gold}));
   const buy=this.action(t.buy,()=>{
    const live=this.residents().find(n=>n.id===this.npc.id);
    const result=commitTrade(h,()=>buyRefinementScroll(h,live,offer.id),()=>this.scene.save());
    if(result.ok)this.persistTrade(u.bought);
    else this.render(result.reason==='storage'?u.storageFailure:u[result.reason]||u.invalid);
   });
   buy.setAttribute('aria-label',t.buy+': '+name);buy.disabled=(h.gold||0)<offer.price;
   row.append(buy);this.root.append(row);
  }
  const stock=merchantStock(h,this.npc);
  if(stock.length)this.root.append(element('h3',u.goods));
  for(const offer of stock){
   const row=element('div','','npc-shop-row'),definition=itemDefinition(offer);row.append(itemSummary(offer,{language:this.language,definition,classId:h.classId,quantity:1,price:offer.price,currency:t.gold}));
   const button=this.action(t.buy,()=>{const result=commitTrade(h,()=>buyEquipment(h,this.npc,offer.offerId),()=>this.scene.save());if(result.ok)this.persistTrade(u.bought);else this.render(result.reason==='storage'?u.storageFailure:u[result.reason]||u.invalid);});button.setAttribute('aria-label',t.buy+': '+itemName(offer,this.language)+' · '+itemRarityLabel(offer,this.language,definition));button.disabled=(h.gold||0)<offer.price||(h.level||1)<offer.minLevel;row.append(button);this.root.append(row);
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
   const quantity=itemCount(item),row=element('div','','npc-shop-row');
   row.append(itemSummary(item,{language:this.language,classId:h.classId,quantity,price,currency:t.gold}));
   const sell=this.action(`${t.sell} ×${quantity} (+${price*quantity})`,()=>{
    const result=commitTrade(h,()=>sellItem(h,index,quantity),()=>this.scene.save());
    if(result.ok)this.persistTrade(u.sold);
    else this.render(result.reason==='storage'?u.storageFailure:u.invalid);
   });
   row.append(sell);this.root.append(row);
  });
  if(!count)this.root.append(element('p',(TRADE_TABS[this.language]||TRADE_TABS.ru).empty));
  this.root.append(element('p',u.equipped));
  if(message)this.root.append(element('p',message,'npc-status'));
 }
 persistTrade(message){this.scene.refreshHud();this.scene.refreshPotions?.();this.scene.notify?.(message);this.messageUntil=Date.now()+3000;this.render(message);}
 destroy(){document.removeEventListener('keydown',this.onKey);this.button.remove();this.journal.remove();this.root.remove();this.opened=false;}
}
