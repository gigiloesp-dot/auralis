import {affixFor,isJewelry,legendaryAffixStats} from '../equipment/rarity.js';
import {potionImage,potionName,potionDescription} from './potionPresentation.js';
import {normalizeQuickItemSlots,quickItemKind,WIND_POTION_ID} from '../systems/quickItems.js';
import {quickItemText,quickItemFailure} from './quickItemText.js';
import {equipFromBag,unequipFromSlot,commitEquipmentAction} from './equipmentUiActions.js';
import {className} from '../characters/classes.js';
import {uiText,uiLanguage} from '../i18n/uiText.js';
import {itemArt,itemSaleText} from './itemPresentation.js';
import {gearRows,gearRangeValue,itemUiRarity,itemRarityLabel} from './gearLabels.js';
import {RARITY_COLORS} from './itemIcons.js';
import {EQUIPMENT_SLOTS} from '../equipment/armor.js';
import {preferredEquipmentSlot,itemName,itemDefinition,jewelryBonusStats,itemCount} from '../equipment/items.js';
import {INVENTORY_CAPACITY,BAG_ROW_SLOTS,BAG_EXTRA_ROWS,bagExtraRows,inventoryCapacity,bagRowPrice,buyBagRow} from '../equipment/bagExpansion.js';
import {bagExpansionText} from './bagExpansionText.js';
import {TOWNS} from '../world/towns.js';
import {nextStarterGift,claimStarterGift} from '../systems/starterGift.js';
import {starterGiftIcon,starterGiftText} from './starterGiftPresentation.js';
import {RefinementPanel} from './RefinementPanel.js';
const SLOT_NAMES={weapon:'Оружие',helmet:'Шлем',chest:'Броня',gloves:'Перчатки',pants:'Штаны',boots:'Обувь',ring:'Кольцо',amulet:'Амулет',shield:'Щит'};
const RETURN_SCROLL_TEXT={
 ru:{type:'Расходник',destination:'Назначение',success:'Возврат: ',rules:'Одноразовый. Работает вне боя и только в открытом мире.',use:'Использовать',combat:'Нельзя использовать свиток в бою.',blocked:'Сейчас вернуться в этот город нельзя.',invalid:'Здесь нельзя использовать этот свиток.',instance:'Сначала покинь подземелье или арену.'},
 en:{type:'Consumable',destination:'Destination',success:'Returned to ',rules:'Single use. Works in the open world outside combat.',use:'Use',combat:'You cannot use a return scroll in combat.',blocked:'You cannot return to this town right now.',invalid:'You cannot use this scroll here.',instance:'Leave the dungeon or arena first.'},
 es:{type:'Consumible',destination:'Destino',success:'Regreso: ',rules:'De un solo uso. Funciona en el mundo abierto fuera de combate.',use:'Usar',combat:'No puedes usar un pergamino de regreso en combate.',blocked:'No puedes regresar a este poblado ahora.',invalid:'No puedes usar este pergamino aquí.',instance:'Sal primero de la mazmorra o de la arena.'}
};
const GOLD_LABEL={ru:'Золото',en:'Gold',es:'Oro'};
// The grid now has two larger rows per leaf. Only presentation changes:
// the actual inventory indices and ten-slot purchase steps remain fixed.
const BAG_ROWS_PER_PAGE=2,BAG_SLOTS_PER_PAGE=BAG_ROWS_PER_PAGE*BAG_ROW_SLOTS;
const FREE_BAG_PAGES=Math.ceil(INVENTORY_CAPACITY/BAG_SLOTS_PER_PAGE);
const BAG_PAGES=FREE_BAG_PAGES+Math.ceil(BAG_EXTRA_ROWS/BAG_ROWS_PER_PAGE);
const SORT_MODES=['type','rarity','level'];
const rarityRank={common:0,uncommon:1,rare:2,epic:3,legendary:4};
// Return the same item objects in a stable order; sorting never merges stacks.
export function sortedInventory(items,mode='type',language='ru'){
 if(!SORT_MODES.includes(mode))return [...items];
 const slot=item=>{const i=EQUIPMENT_SLOTS.indexOf(itemDefinition(item)?.slot);return i<0?EQUIPMENT_SLOTS.length:i;};
 const rarity=item=>rarityRank[itemUiRarity(item)]??0,level=item=>itemDefinition(item)?.level||1;
 return items.map((item,index)=>({item,index})).sort((a,b)=>{
  const x=a.item,y=b.item,type=slot(x)-slot(y),rare=rarity(y)-rarity(x),tier=level(y)-level(x);
  return (mode==='rarity'?rare||type||tier:mode==='level'?tier||type||rare:type||rare||tier)||itemName(x,language).localeCompare(itemName(y,language),language)||a.index-b.index;
 }).map(entry=>entry.item);
}
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const btn=(text,fn,cls)=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;};
export class InventoryPanel{
 constructor(scene,{root=null,bindButton=true}={}){
  this.scene=scene;this.root=root||document.getElementById('inventory-panel');this.button=bindButton?document.getElementById('inventory-btn'):null;
  this.opened=false;this.page='bag';this.bagPage=0;this.selected=null;this.anchor=null;this.refinement=new RefinementPanel(this);
  this.onButton=()=>this.toggle();this.button?.addEventListener('click',this.onButton);
  this.onEscape=e=>{if(e.key==='Escape'&&this.opened){if(this.closeBagPurchase())return;else if(this.refinement.active)this.refinement.leave();else if(this.selected||this.root.querySelector('.equipment-choice-popup'))this.closeDetail();else if(this.refinement.armed){this.refinement.cancel();this.render();}else this.close();}};
  this.onResize=()=>this.positionDetail();
  document.addEventListener('keydown',this.onEscape);window.addEventListener('resize',this.onResize);
 }
 get language(){return uiLanguage(this.scene);}
 t(key){return uiText(key,this.language);}
 toggle(){this.opened?this.close():this.show();}
 show(){this.scene.closePanels?.(this);this.scene.mapPanel?.close();this.scene.dungeonPanel?.close();this.scene.travelPanel?.close();this.scene.savePanel?.close();this.scene.storagePanel?.close();this.scene.npcPanel?.close();this.scene.controls?.reset?.();this.scene.skillsPanel?.close();this.scene.characterPanel?.close();this.opened=true;this.root.hidden=false;this.page='bag';this.bagPage=0;this.selected=null;this.render();}
 close(){this.closeBagPurchase(false);this.refinement.cancel();this.opened=false;this.selected=null;this.anchor=null;this.root.hidden=true;}
 closeDetail(){this.selected=null;this.anchor=null;this.root.querySelector('.item-detail')?.remove();this.root.querySelector('.equipment-choice-popup')?.remove();}
 sort(mode){
  const h=this.scene.hero,before=h.inventory;h.inventory=sortedInventory(before,mode,this.language);let saved=false;
  try{saved=this.scene.save()!==false;}catch{}
  if(!saved)h.inventory=before;this.selected=null;this.anchor=null;this.render();if(!saved)this.notice(this.t('Не удалось сохранить персонажа'));return saved;
 }
 changePage(page){if(page==='equipment'&&this.scene.equipmentPanel){this.close();this.scene.equipmentPanel.show();return;}this.page='bag';this.selected=null;this.anchor=null;this.render();}
 select(source,key,button){
  if(source==='bag'&&this.refinement.pick(source,this.scene.hero.inventory[key]))return;
  this.selected={source,key};this.anchor=button;this.renderDetail();
 }
 item(){const h=this.scene.hero;return this.selected?.source==='bag'?h.inventory[this.selected.key]:this.selected?.source==='equip'?h.equipment[this.selected.key]:null;}
 positionDetail(){
  const box=this.root.querySelector('.item-detail');if(!box||!this.anchor?.isConnected)return;
  const rect=this.anchor.getBoundingClientRect();
  const width=Math.min(300,Math.max(220,window.innerWidth-20));
  box.style.width=width+'px';
  const footer=this.root.querySelector('.bag-pagination');
  const bottom=footer?Math.min(window.innerHeight-8,footer.getBoundingClientRect().top-4):window.innerHeight-8;
  box.style.maxHeight=Math.max(0,bottom-8)+'px';
  const measured=box.getBoundingClientRect(),height=measured.height;
  const left=rect.right+width+10<=window.innerWidth-8?rect.right+8:rect.left-width-8>=8?rect.left-width-8:Math.max(8,Math.min(rect.left,window.innerWidth-width-8));
  const top=Math.max(8,Math.min(rect.top,Math.max(8,bottom-height)));
  box.style.left=left+'px';box.style.top=top+'px';
 }
 renderDetail(){
  this.root.querySelector('.item-detail')?.remove();
  if(this.selected?.source==='gift'){this.renderGiftDetail();return;}
  if(this.selected?.source==='potion'){this.renderPotionDetail();return;}
  const item=this.item();if(!item||!this.anchor?.isConnected)return;
  const def=itemDefinition(item);if(!def)return;const wearable=EQUIPMENT_SLOTS.includes(def.slot),town=TOWNS[def.returnTownId],scroll=RETURN_SCROLL_TEXT[this.language]||RETURN_SCROLL_TEXT.ru;
  const box=el('section',undefined,'item-detail');box.setAttribute('role','dialog');box.setAttribute('aria-label',this.t('Сведения о предмете'));this.root.append(box);
  box.append(el('div',this.selected.source==='equip'?this.t('ЭКИПИРОВАНО'):this.t('В РЮКЗАКЕ'),'detail-status'));
  const head=el('div',undefined,'detail-heading');head.append(itemArt(item,undefined,this.scene.hero.classId),el('h3',itemName(item,this.language)));box.append(head);
  const rarity=el('p',itemRarityLabel(item,this.language,def));rarity.style.color=RARITY_COLORS[itemUiRarity(item,def)]||'#fff';box.append(rarity);
  box.append(el('p',itemSaleText(item,this.language),'item-sale-value'));
  const props=[[this.t('Тип'),def.slot?this.t(SLOT_NAMES[def.slot]):town||item.id===WIND_POTION_ID||def.vipRefinementSupply?scroll.type:this.t('Материал')],[this.t('Требуемый уровень'),String(def.level||1)]];
  if(!def.slot)props.push([this.t('Количество'),itemCount(item)+' / '+(def.stackLimit||100)]);
  if(town)props.push([scroll.destination,town.names[this.language]||town.names.ru]);
  const itemRows=wearable?gearRows(item,this.scene.hero,this.language):[];
  const jewel=isJewelry(def.slot);
  for(const {key,label,value,max} of itemRows){
   const shown=jewel?(key==='attack'?def.attack:0):value;
   if(shown)props.push([label,gearRangeValue(key,shown,max,this.language,true)]);
  }
  const rolled=jewel?jewelryBonusStats(item,def):legendaryAffixStats(affixFor(item,def),def),bonusTitle={ru:'Доп. бонус',en:'Rolled bonus',es:'Bonificación adicional'}[this.language]||'Доп. бонус';
  for(const key of jewel?['attack','defense','attackSpeedBonus','criticalDamageBonus','lifeSteal']:['attack','defense','attackSpeedBonus'])if(rolled?.[key]){
   const label=itemRows.find(row=>row.key===key)?.label||key;
   props.push([bonusTitle,label+' '+gearRangeValue(key,rolled[key],rolled[key],this.language,true)]);
  }
  if(def.allowedClasses)props.push([this.t('Классы'),def.allowedClasses.map(id=>className(id,this.language)).join(', ')]);
  for(const [k,v] of props)box.append(el('p',k+': '+v));
  if(town)box.append(el('p',scroll.rules));
  if(item.id===WIND_POTION_ID)box.append(el('p',potionDescription('wind',this.language)));
  if(this.selected.source==='bag'&&wearable){const equipped=this.scene.hero.equipment?.[this.selected.equipmentSlot??preferredEquipmentSlot(this.scene.hero,def.slot)];const comparison=el('section',undefined,'item-comparison');comparison.append(el('h4',this.t('Сравнение · ')+this.t(SLOT_NAMES[def.slot])));if(equipped){comparison.append(el('div',this.t('ЭКИПИРОВАНО'),'detail-status'));const row=el('div',undefined,'detail-heading');row.append(itemArt(equipped,undefined,this.scene.hero.classId),el('strong',itemName(equipped,this.language)));comparison.append(row);const previous=Object.fromEntries(gearRows(equipped,this.scene.hero,this.language).map(stat=>[stat.key,stat]));for(const {key,label,value:newVal,max:newMax=newVal} of itemRows){const {value:oldVal=0,max:oldMax=oldVal}=previous[key]||{};if(oldVal||newVal){const diff=newVal-oldVal,diffMax=newMax-oldMax,fmt=(n,m,signed=false)=>gearRangeValue(key,n,m,this.language,signed);const line=el('p',label+': '+fmt(oldVal,oldMax)+' → '+fmt(newVal,newMax)+' ('+fmt(diff,diffMax,true)+')');line.className=diff>0?'compare-better':diff<0?'compare-worse':'compare-equal';comparison.append(line);}}}else comparison.append(el('p',this.t('Ничего не экипировано в этот слот')));box.append(comparison);}
  const actions=el('div',undefined,'item-actions');box.append(actions);
  const h=this.scene.hero;
  if(this.selected.source==='bag'&&wearable)actions.append(btn(this.t('Надеть'),()=>{const result=equipFromBag(h,this.selected.key,()=>this.scene.save(),this.selected.equipmentSlot);if(!result.ok){this.notice({level:this.t('Недостаточный уровень'),class:this.t('Не подходит классу'),save:this.t('Не удалось сохранить персонажа')}[result.reason]||this.t('Нельзя надеть'));return;}this.scene.refreshHud?.();this.selected=null;this.anchor=null;this.render();},'primary'));
  if(this.selected.source==='equip')actions.append(btn(this.t('Снять'),()=>{const result=unequipFromSlot(h,this.selected.key,()=>this.scene.save());if(!result.ok){this.notice(result.reason==='save'?this.t('Не удалось сохранить персонажа'):this.t('Сумка заполнена'));return;}this.scene.refreshHud?.();this.selected=null;this.anchor=null;this.render();},'primary'));
  if(this.selected.source==='bag'&&quickItemKind(item.id))this.renderQuickAssignment(actions,item.id);
  if(this.selected.source==='bag'&&item.id===WIND_POTION_ID)actions.append(this.quickUseButton(item.id,box));
  if(this.selected.source==='bag'&&town){const index=this.selected.key,use=btn(scroll.use,async()=>{
   if(this.scene.hero.inventory[index]!==item){this.closeDetail();return;}
   const result=await this.scene.withWorldLoading(town.region,()=>this.scene.world?.useReturnScroll?.(index));
   if(result?.ok){this.close();if(globalThis.Auralis?.pauseInterface?.active)globalThis.Auralis.pauseInterface.resume();this.scene.notify?.(scroll.success+(town.names[this.language]||town.names.ru));return;}
   const reason=result?.reason,inInstance=this.scene.hero.dungeonSession||this.scene.hero.region==='arena';
   const failure=reason==='storage'?this.t('Не удалось сохранить персонажа'):reason==='blocked'&&inInstance?scroll.instance:reason==='transition'?scroll.blocked:scroll[reason]||scroll.invalid;
   this.notice(failure);this.scene.notify?.(failure);
   this.root.querySelector('.item-use-error')?.remove();
   const feedback=el('p',failure,'item-use-error');feedback.setAttribute('role','alert');box.querySelector('.item-detail-body')?.append(feedback);
  },'primary');use.dataset.quickUse=item.id;actions.append(use);}
  if(this.selected.source==='bag')actions.append(btn(this.t('Выкинуть'),()=>this.confirmDiscard(),'danger'));
  this.extraDetailActions?.(actions,item);
  actions.append(btn(this.t('Закрыть'),()=>this.closeDetail()));
  this.wrapDetailContent(box,actions);this.positionDetail();
 }
 renderQuickAssignment(actions,id){
  const t=quickItemText(this.language),slots=normalizeQuickItemSlots(this.scene.hero);
  for(const [i,entry]of slots.entries()){
   const assigned=entry===id;
   const control=btn((assigned?t.clear:t.assign)+' '+(i+1),()=>{
    const result=this.scene.assignQuickItem(i,assigned?null:id);
    if(!result?.ok){this.notice(quickItemFailure(result?.reason,this.language));return;}
    this.renderDetail();this.notice((assigned?t.clear:t.set)+' '+(i+1));
    this.root.querySelector('[data-quick-assign="'+(i+1)+'"]')?.focus({preventScroll:true});
   });
   control.dataset.quickAssign=String(i+1);control.setAttribute('aria-pressed',String(assigned));actions.append(control);
  }
 }
 quickUseButton(id,box){
  const t=quickItemText(this.language),hero=this.scene.hero;
  const use=btn(t.use,async()=>{
   if(use.disabled||this.scene.hero!==hero)return;
   use.disabled=true;
   try{
    const result=await this.scene.useQuickItem(id);
    if(this.scene.hero!==hero||!this.opened)return;
    if(result?.ok){this.selected=null;this.anchor=null;this.render();this.notice(t.used);return;}
    const fail=quickItemFailure(result?.reason,this.language);
    const status=box.querySelector('.item-use-error')||el('p',undefined,'item-use-error');
    status.setAttribute('role','alert');status.textContent=fail;box.querySelector('.item-detail-body')?.append(status);
    this.positionDetail();
   }finally{if(use.isConnected)use.disabled=false;}
  },'primary');
  use.dataset.quickUse=id;return use;
 }
 renderPotionDetail(){
  const resource=this.selected.key,l=this.language,h=this.scene.hero,count=h.potions?.[resource]||0;
  if(!this.anchor?.isConnected||!['hp','mp'].includes(resource)||!count)return;
  const name=potionName(resource,l),box=el('section',undefined,'item-detail potion-item-detail');
  box.setAttribute('role','dialog');box.setAttribute('aria-label',name);this.root.append(box);
  const head=el('div',undefined,'detail-heading'),art=potionImage(resource);art.width=40;art.height=40;head.append(art,el('h3',name));box.append(head);
  box.append(el('p',potionDescription(resource,l)),el('p',this.t('Количество')+': '+count));
  const actions=el('div',undefined,'item-actions'),id='potion:'+resource;box.append(actions);
  this.renderQuickAssignment(actions,id);
  actions.append(this.quickUseButton(id,box),btn(this.t('Закрыть'),()=>this.closeDetail()));
  this.wrapDetailContent(box,actions);this.positionDetail();
 }
 renderGiftDetail(){
  const h=this.scene.hero,reward=nextStarterGift(h);if(!reward||!this.anchor?.isConnected)return;
  const t=starterGiftText(this.language),box=el('section',undefined,'item-detail starter-gift-detail');
  box.setAttribute('role','dialog');box.setAttribute('aria-label',t.name(reward.level));this.root.append(box);
  box.append(el('h3',t.name(reward.level)));
  for(const item of reward.items)box.append(el('p',itemName(item,this.language)));
  if(reward.gold)box.append(el('p',t.gold+': '+reward.gold.toLocaleString(this.language)));
  if(reward.potions)box.append(el('p',t.hp+' ×'+reward.potions+' · '+t.mp+' ×'+reward.potions));
  const status=el('p','','item-use-error');status.setAttribute('role','status');box.append(status);
  const actions=el('div',undefined,'item-actions');box.append(actions);
  const ready=h.level>=reward.level,open=btn(ready?t.open:t.locked+' '+reward.level,()=>{
   if(this.scene.hero!==h){this.closeDetail();return;}
   const result=claimStarterGift(h,reward.stage,()=>this.scene.save());
   if(!result.ok){
    status.textContent=result.reason==='bag'?t.bag+' '+Math.max(1,h.inventory.length+reward.items.length-inventoryCapacity(h)):
     result.reason==='potions'?t.potions+' '+reward.potions:result.reason==='level'?t.locked+' '+reward.level:t[result.reason]||t.invalid;
    this.positionDetail();return;
   }
   this.selected=null;this.anchor=null;this.render();
   const next=nextStarterGift(h);const message=next?t.earned+' · '+t.name(next.level):t.all;
   this.notice(message);this.scene.notify?.(message);this.scene.refreshHud?.();
  },'primary');
  open.dataset.starterGiftClaim=String(reward.level);open.disabled=!ready;
  actions.append(open,btn(this.t('Закрыть'),()=>this.closeDetail()));
  this.wrapDetailContent(box,actions);this.positionDetail();
 }
 wrapDetailContent(box,actions){const body=el('div',undefined,'item-detail-body');for(const child of [...box.childNodes])if(child!==actions)body.append(child);box.replaceChildren(body,actions);}
 confirmDiscard(){
  const item=this.item(),index=this.selected?.key;if(!item)return;
  const box=this.root.querySelector('.item-detail');if(!box)return;
  box.replaceChildren(el('h3',this.t('Выкинуть «')+itemName(item,this.language)+this.t('»?')),el('p',this.t('Предмет исчезнет без возможности вернуть его.')));
  const actions=el('div',undefined,'item-actions');box.append(actions);
  actions.append(btn(this.t('Да, выкинуть'),()=>{if(this.scene.hero.inventory[index]!==item){this.selected=null;this.render();return;}const result=commitEquipmentAction(this.scene.hero,()=>{this.scene.hero.inventory.splice(index,1);return {ok:true};},()=>this.scene.save());if(!result.ok){this.notice(this.t('Не удалось сохранить персонажа'));return;}this.selected=null;this.anchor=null;this.render();},'danger'));
  actions.append(btn(this.t('Отмена'),()=>this.renderDetail()));
  this.wrapDetailContent(box,actions);this.positionDetail();
 }
 refreshGold(){
  const badge=this.opened&&this.goldBadge;
  const gold=this.scene.hero.gold??0;
  if(badge&&gold!==this.displayedGold){badge.textContent=(GOLD_LABEL[this.language]||GOLD_LABEL.ru)+': '+gold.toLocaleString(this.language);this.displayedGold=gold;}
 }
 notice(message){const e=this.root.querySelector('.inventory-message');if(e)e.textContent=message;}
 render(){
  const h=this.scene.hero,r=this.root;r.replaceChildren();
  const header=el('header',undefined,'inventory-heading');this.goldBadge=el('span',undefined,'inventory-gold');this.displayedGold=null;this.refreshGold();header.append(el('strong',this.t('Рюкзак · ')+h.inventory.length+' / '+inventoryCapacity(h)+this.t(' ячеек')),this.goldBadge,btn('✕',()=>this.close()));r.append(header);
  const refinementStrip=this.refinement.strip();if(refinementStrip)r.append(refinementStrip);
  const content=el('main',undefined,'inventory-page');r.append(content);
  const supplies=el('div',undefined,'inventory-potions');
  for(const resource of ['hp','mp']){
   const count=h.potions?.[resource]||0;if(!count)continue;
   const name=potionName(resource,this.language),description=potionDescription(resource,this.language),tile=btn('',()=>this.select('potion',resource,tile),'inventory-potion');
   tile.dataset.resource=resource;tile.title=name+' · '+description;tile.setAttribute('aria-label',name+' ×'+count+' · '+description);tile.append(potionImage(resource),el('b','×'+count));supplies.append(tile);
  }
  const gift=nextStarterGift(h);
  if(gift){
   const t=starterGiftText(this.language);
   const button=btn('',()=>this.select('gift',0,button),'inventory-potion');
   button.dataset.starterGift=String(gift.level);button.setAttribute('aria-label',t.name(gift.level));
   button.innerHTML=starterGiftIcon;button.append(el('b',t.name(gift.level)));
   if(h.level<gift.level){button.style.opacity='.76';button.title=t.locked+' '+gift.level;}
   supplies.append(button);
  }
  if(supplies.childElementCount)content.append(supplies);
  this.renderBagRows(content,h);
  const t=bagExpansionText(this.language),footer=el('nav',undefined,'bag-pagination');footer.setAttribute('aria-label',t.page);
  const prev=btn('‹',()=>this.turnBagPage(-1),'bag-page-arrow'),next=btn('›',()=>this.turnBagPage(1),'bag-page-arrow');
  prev.setAttribute('aria-label',t.prev);next.setAttribute('aria-label',t.next);prev.dataset.bagTurn='previous';next.dataset.bagTurn='next';
  prev.disabled=this.bagPage===0;next.disabled=this.bagPage===BAG_PAGES-1;
  const position=el('div',undefined,'bag-page-label');position.append(el('strong',this.bagPage>=FREE_BAG_PAGES?t.extra:t.first),el('small',t.page+' '+(this.bagPage+1)+' / '+BAG_PAGES));position.setAttribute('aria-live','polite');
  footer.append(prev,position,next);r.append(footer);
  const message=el('p',undefined,'inventory-message');message.setAttribute('role','status');r.append(message);
  this.refinement.render();
 }
 turnBagPage(offset){
  const next=this.bagPage+offset;if(next<0||next>=BAG_PAGES||this.root.querySelector('.bag-buy-overlay'))return;
  this.closeDetail();this.bagPage=next;this.render();
  const same=this.root.querySelector(offset>0?'[data-bag-turn=next]':'[data-bag-turn=previous]');
  (same?.disabled?this.root.querySelector('[data-bag-turn]:enabled'):same)?.focus();
 }
 renderBagRows(content,h){
  const grid=el('div',undefined,'inventory-grid bag-row-grid');content.append(grid);
  const addCells=(start,count)=>{for(let i=start;i<start+count;i++){
   const item=h.inventory[i],b=btn('',()=>{if(item&&h.inventory[i]===item)this.select('bag',i,b);},'inventory-cell'+(item?' occupied':''));
   b.dataset.bagSlot=String(i);b.setAttribute('aria-label',item?itemName(item,this.language):this.t('Пустая ячейка ')+(i+1));
   if(item){b.append(itemArt(item,undefined,h.classId));if(!itemDefinition(item)?.slot&&itemCount(item)>1)b.append(el('span',String(itemCount(item)),'stack-count'));b.title=itemName(item,this.language);b.style.borderColor=RARITY_COLORS[item.rarity]||'#fff';this.refinement.decorate(b,item);}
   else b.append(el('span',undefined,'empty-cell'));grid.append(b);
  }};
  if(this.bagPage<FREE_BAG_PAGES){
   const start=this.bagPage*BAG_SLOTS_PER_PAGE;
   addCells(start,Math.min(BAG_SLOTS_PER_PAGE,INVENTORY_CAPACITY-start));return;
  }
  const t=bagExpansionText(this.language),unlocked=bagExtraRows(h),start=1+(this.bagPage-FREE_BAG_PAGES)*BAG_ROWS_PER_PAGE;
  for(let row=start;row<start+BAG_ROWS_PER_PAGE&&row<=BAG_EXTRA_ROWS;row++){
   if(row<=unlocked){addCells(INVENTORY_CAPACITY+(row-1)*BAG_ROW_SLOTS,BAG_ROW_SLOTS);continue;}
   const b=btn('',()=>this.confirmBagRow(row),'bag-locked-row');
   b.dataset.bagRow=String(row);b.disabled=row!==unlocked+1;
   if(b.disabled)b.title=t.order;
   const lock=el('span',undefined,'bag-lock');lock.setAttribute('aria-hidden','true');
   b.append(lock,el('span',t.row+' '+row+' · '+t.slots),el('strong',(b.disabled?'':t.buy+' · ')+bagRowPrice(row).toLocaleString(this.language)+' '+t.gold));
   grid.append(b);
  }
 }
 closeBagPurchase(restoreFocus=true){
  const overlay=this.root.querySelector('.bag-buy-overlay');if(!overlay)return false;
  overlay.remove();
  for(const element of this.root.children)element.inert=false;
  if(restoreFocus)this.root.querySelector('[data-bag-row]:enabled')?.focus();return true;
 }
 confirmBagRow(row){
  this.closeDetail();this.closeBagPurchase(false);
  const h=this.scene.hero,t=bagExpansionText(this.language),price=bagRowPrice(row);
  if(row!==bagExtraRows(h)+1||price===null)return;
  const overlay=el('div',undefined,'bag-buy-overlay'),dialog=el('section',undefined,'bag-buy-dialog');
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',t.question);
  const status=el('p','','bag-buy-status');status.setAttribute('role','alert');
  const actions=el('div',undefined,'bag-buy-actions'),cancel=btn(t.cancel,()=>this.closeBagPurchase()),buy=btn(t.buy,()=>{
   if(this.scene.hero!==h){this.closeBagPurchase();return;}
   const result=buyBagRow(h,row,()=>this.scene.save());
   if(!result.ok){status.textContent=t[result.reason]||t.order;return;}
   this.render();
   const next=this.root.querySelector('[data-bag-row]:enabled');if(next)next.focus({preventScroll:true});else this.root.querySelector('[data-bag-turn]:enabled')?.focus();
   this.notice(bagExtraRows(h)===BAG_EXTRA_ROWS?t.complete:t.success);
  },'active');
  buy.dataset.bagConfirm=String(row);cancel.dataset.bagCancel='';
  actions.append(cancel,buy);dialog.append(el('h3',t.question),el('p',t.row+' '+row+' · '+t.slots),el('strong',price.toLocaleString(this.language)+' '+t.gold),status,actions);
  overlay.append(dialog);for(const element of this.root.children)element.inert=true;this.root.append(overlay);cancel.focus();
  overlay.onkeydown=e=>{if(e.key!=='Tab')return;e.preventDefault();(document.activeElement===cancel?buy:cancel).focus();};
  overlay.onclick=e=>{if(e.target===overlay)this.closeBagPurchase();};
 }
 destroy(){this.button?.removeEventListener('click',this.onButton);document.removeEventListener('keydown',this.onEscape);window.removeEventListener('resize',this.onResize);this.close();}
}
