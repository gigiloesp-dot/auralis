import {REFINEMENT_SCROLL_IDS,refinementCategory} from '../equipment/refinement.js';
import {previewRefinement,commitRefinement} from '../systems/refinement.js';
import {itemDefinition,itemName} from '../equipment/items.js';
import {itemArt} from './itemPresentation.js';
import {gearRangeValue,gearStatLabel} from './gearLabels.js';

const copy={
 ru:{title:'Дарование',arm:'Выбери предмет для улучшения',equipped:'Надето на персонаже',cancel:'Отмена',close:'Закрыть',confirm:'Улучшить',again:'Следующая попытка',now:'Сейчас',next:'При успехе',chance:'Шанс успеха',failure:'При неудаче',same:'Уровень заточки сохранится',materials:'Нужно / В наличии',gold:'Золото',stone:'Счастливый камень',luck:'+10 процентных пунктов',ward:'Защита от понижения',incompatible:'Этот свиток не подходит для предмета.',cap:'Предмет уже заточен на +13.',unavailable:'Не хватает ресурсов или предмет больше недоступен.',save:'Не удалось сохранить. Ресурсы не потрачены.',success:'Дарование удалось',failed:'Дарование не удалось',rank:'Уровень заточки',spent:'Потрачено',empty:'Момент попытки расходует выбранные материалы.'},
 en:{title:'Refinement',arm:'Choose an item to refine',equipped:'Equipped gear',cancel:'Cancel',close:'Close',confirm:'Refine',again:'Next attempt',now:'Current',next:'On success',chance:'Success chance',failure:'On failure',same:'Refinement rank stays the same',materials:'Needed / Owned',gold:'Gold',stone:'Lucky stone',luck:'+10 percentage points',ward:'Prevent rank loss',incompatible:'This scroll does not match the item.',cap:'This item is already at +13.',unavailable:'Not enough resources or the item is no longer available.',save:'Save failed. No resources were spent.',success:'Refinement succeeded',failed:'Refinement failed',rank:'Refinement rank',spent:'Spent',empty:'Selected materials are spent when you confirm an attempt.'},
 es:{title:'Mejora de equipo',arm:'Elige un objeto para mejorar',equipped:'Equipo puesto',cancel:'Cancelar',close:'Cerrar',confirm:'Mejorar',again:'Siguiente intento',now:'Actual',next:'Si tiene éxito',chance:'Probabilidad de éxito',failure:'Si falla',same:'El rango de mejora no baja',materials:'Necesario / Disponible',gold:'Oro',stone:'Piedra de la suerte',luck:'+10 puntos porcentuales',ward:'Evitar pérdida de rango',incompatible:'Este pergamino no sirve para este objeto.',cap:'Este objeto ya está en +13.',unavailable:'Faltan recursos o el objeto ya no está disponible.',save:'No se guardó. No se gastaron recursos.',success:'Mejora lograda',failed:'Mejora fallida',rank:'Rango de mejora',spent:'Gastado',empty:'Los materiales seleccionados se gastan al confirmar el intento.'}
};

const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const button=(text,action,cls)=>{const b=node('button',text,cls);b.type='button';b.onclick=action;return b;};
const plus=rank=>'+'+rank;
const scrollIds=Object.values(REFINEMENT_SCROLL_IDS);
const scrollIdFor=item=>REFINEMENT_SCROLL_IDS[refinementCategory(itemDefinition(item))];
export const refinementScrollId=item=>{const id=item?.id;return scrollIds.includes(id)?id:null;};

export class RefinementPanel{
 constructor(panel){this.panel=panel;this.cancel();}
 get t(){return copy[this.panel.language]||copy.ru;}
 cancel(){this.armed=null;this.item=null;this.slot=null;this.result=null;this.error=null;this.options={};}
 arm(id){this.cancel();this.armed=id;}
 get active(){return !!this.item;}
 showGear(source,key,item){
  if(!this.armed||!item||scrollIdFor(item)!==this.armed){if(this.armed&&item)this.panel.notice(this.t.incompatible);return;}
  this.item=item;this.slot=source==='equip'?key:null;this.result=null;this.error=null;this.options={};this.panel.closeDetail();this.render();
 }
 number(n){return Number(n||0).toLocaleString(this.panel.language);}
 material(id){return itemName({id},this.panel.language);}
 target(){
  if(!this.item)return null;
  const h=this.panel.scene.hero;
  return this.slot?{source:'equip',slot:this.slot,expectedItem:this.item}:{source:'bag',index:h.inventory.indexOf(this.item),expectedItem:this.item};
 }
 leave(){
  this.item=null;this.slot=null;this.result=null;this.error=null;this.options={};
  const root=this.panel.root;
  root.querySelector('.refinement-overlay')?.remove();
  for(const entry of root.children)entry.inert=false;
  root.querySelector('.refinement-armed, .refinement-strip-header button')?.focus({preventScroll:true});
 }
 strip(){
  if(!this.armed)return null;
  const b=node('section',undefined,'refinement-strip');
  const line=node('div',undefined,'refinement-strip-header');
  line.append(node('strong',this.t.arm),button(this.t.cancel,()=>{this.cancel();this.panel.render();}));
  b.append(line);
  const h=this.panel.scene.hero;
  const equipped=Object.entries(h.equipment||{}).filter(([,item])=>item&&scrollIdFor(item)===this.armed);
  if(equipped.length){
   const list=node('div',undefined,'refinement-worn');
   list.append(node('span',this.t.equipped));
   for(const [slot,item] of equipped){
    const select=button('',()=>this.showGear('equip',slot,item));
    select.dataset.refinementSlot=slot;
    select.title=itemName(item,this.panel.language);select.setAttribute('aria-label',select.title);
    select.append(itemArt(item,undefined,h.classId));list.append(select);
   }
   b.append(list);
  }
  return b;
 }
 decorate(button,item){
  const scroll=refinementScrollId(item);
  if(scroll){
   button.dataset.refinementScroll=scroll;
   button.setAttribute('aria-pressed',String(this.armed===scroll));
   if(this.armed===scroll)button.classList.add('refinement-armed');
  }
  if(this.armed&&scrollIdFor(item)===this.armed)button.classList.add('refinement-compatible');
 }
 pick(source,key,item){
  if(source==='gift')return false;
  const id=source==='bag'&&refinementScrollId(item);
  if(id){
   const toggle=this.armed===id;
   this.panel.closeDetail();if(toggle)this.cancel();else this.arm(id);
   const scrollTop=this.panel.root.querySelector('.inventory-page')?.scrollTop||0;
   this.panel.render();
   const page=this.panel.root.querySelector('.inventory-page');
   if(page)page.scrollTop=scrollTop;
   return true;
  }
  if(!this.armed)return false;
  this.showGear(source,key,item);return true;
 }
 render({focus=true}={}){
  if(!this.active)return;
  const {root,scene,language}=this.panel,h=scene.hero,t=this.t,target=this.target();
  const old=root.querySelector('.refinement-overlay');
  const oldField=old?.contains(document.activeElement)?document.activeElement?.dataset.refinementField:null;
  const oldTop=old?.querySelector('.refinement-main')?.scrollTop||0;
  const p=previewRefinement(h,target,this.options);
  const overlay=node('div',undefined,'refinement-overlay'),dialog=node('section',undefined,'refinement-dialog');
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',t.title);
  overlay.append(dialog);
  dialog.addEventListener('keydown',e=>{
   if(e.key!=='Tab')return;
   const targets=[...dialog.querySelectorAll('button:not(:disabled), input:not(:disabled)')];
   if(e.shiftKey&&document.activeElement===targets[0]){
    e.preventDefault();targets.at(-1)?.focus();
   }else if(!e.shiftKey&&document.activeElement===targets.at(-1)){
    e.preventDefault();targets[0]?.focus();
   }
  });
  const head=node('header',undefined,'refinement-header'),title=node('div');
  title.append(node('div',t.title,'refinement-kicker'),node('h3',itemName(p.item||this.item,language)));
  const close=button('✕',()=>this.leave());close.setAttribute('aria-label',t.close);close.dataset.refinementField='close';
  head.append(itemArt(p.item||this.item,undefined,h.classId),title,close);dialog.append(head);
  const body=node('div',undefined,'refinement-main');dialog.append(body);
  const foot=node('footer',undefined,'refinement-actions');dialog.append(foot);
  if(this.result){
   const msg=node('p',(this.result.success?t.success:t.failed)+': '+plus(this.result.current)+' → '+plus(this.result.rank),'refinement-result '+(this.result.success?'is-success':'is-failure'));
   msg.setAttribute('role','status');body.append(msg);
   const r=this.result,used=[[this.material(r.scrollId),r.scrollsRequired]];
   if(r.useProtection)used.push([this.material(r.protectionId),r.protectionsRequired]);
   if(r.useLuckyStone)used.push([t.stone,1]);
   if(r.goldRequired)used.push([t.gold,this.number(r.goldRequired)]);
   body.append(node('p',t.spent+': '+used.map(([name,n])=>name+' ×'+n).join(' · ')));
   if(p.next!=null&&this.item===p.item){
    const again=button(t.again,()=>{this.result=null;this.options={};this.render();},'primary');again.dataset.refinementField='next';foot.append(again);
   }
  }else if(p.next!=null){
   const grid=node('div',undefined,'refinement-columns');body.append(grid);
   const stats=node('section',undefined,'refinement-stats');
   stats.append(node('h4',t.now+' '+plus(p.current)+' → '+t.next.toLocaleLowerCase(language)+' '+plus(p.next)));
   for(const [label,lo,hi] of [['attack','attackMin','attackMax'],['defense','defense'],['maxHpBonus','maxHpBonus']]){
    if(!(p.before?.[lo]||p.after?.[lo]||p.before?.[hi]||p.after?.[hi]))continue;
    const fmt=v=>gearRangeValue(label,v?.[lo],v?.[hi],language);
    const line=node('div',undefined,'refinement-line');line.append(node('span',gearStatLabel(label,language)),node('strong',fmt(p.before)+' → '+fmt(p.after)));stats.append(line);
   }
   const percentage=new Intl.NumberFormat(language,{style:'percent',maximumFractionDigits:2});
   const chance=percentage.format(p.chance),base=percentage.format(p.baseChance);
   const odds=node('p',t.chance+': '+(this.options.useLuckyStone&&base!==chance?base+' → ':'')+chance,'refinement-odds');
   odds.dataset.refinementChance=String(p.chance);
   stats.append(odds,node('p',t.failure+': '+(p.failureRank===p.current?t.same:plus(p.failureRank))));
   grid.append(stats);
   const costs=node('section',undefined,'refinement-costs');costs.append(node('h4',t.materials));
   const cost=(name,needed,owned)=>{
    const line=node('div',undefined,'refinement-line'+(owned<needed?' is-short':''));
    line.append(node('span',name),node('strong',this.number(needed)+' / '+this.number(owned)));
    return line;
   };
   costs.append(cost(this.material(p.scrollId),p.scrollsRequired,p.scrollsOwned));
   if(p.goldRequired)costs.append(cost(t.gold,p.goldRequired,p.goldOwned));
   const check=(field,label,description,needed,owned,enabled)=>{
    const wrap=node('label',undefined,'refinement-option'),input=node('input');input.type='checkbox';
    input.checked=!!this.options[field];input.disabled=!enabled;input.dataset.refinementField=field;
    input.onchange=()=>{this.options={...this.options,[field]:input.checked};this.error=null;this.render();};
    const detail=node('span');detail.append(cost(label,needed,owned));
    if(description)detail.append(node('small',description));
    wrap.append(input,detail);return wrap;
   };
   if(p.protectionsRequired)costs.append(check('useProtection',this.material(p.protectionId),t.ward,p.protectionsRequired,p.protectionsOwned,p.canUseProtection));
   costs.append(check('useLuckyStone',t.stone,t.luck,1,p.luckyOwned,p.canUseLuckyStone));
   grid.append(costs);
   body.append(node('p',t.empty,'refinement-help'));
   const confirm=button(t.confirm,()=>{
    if(!confirm.isConnected||confirm.disabled)return;
    confirm.disabled=true;
    const options={...this.options};
    const result=commitRefinement(h,this.target(),options,()=>scene.save());
    if(!result.ok){this.error=result.reason==='storage'?t.save:t.unavailable;this.render();return;}
    this.result={...result,...options};
    this.item=result.updatedItem||result.item;
    this.options={};scene.refreshHud?.();this.panel.render();
   },'primary');
   confirm.dataset.refinementField='confirm';confirm.disabled=!p.ok;foot.append(confirm);
   if(!p.ok&&!this.error){const alert=node('p',t.unavailable,'refinement-error');alert.setAttribute('role','status');body.append(alert);}
  }else{
   body.append(node('p',p.current>=13?t.cap:t.unavailable,'refinement-error'));
  }
  if(this.error){const alert=node('p',this.error,'refinement-error');alert.setAttribute('role','alert');body.append(alert);}
  foot.append(button(t.close,()=>this.leave()));
  if(old)old.replaceWith(overlay);else root.append(overlay);
  for(const entry of root.children)if(entry!==overlay)entry.inert=true;
  body.scrollTop=oldTop;
  if(focus)(oldField&&dialog.querySelector('[data-refinement-field="'+oldField+'"]:not(:disabled)')||close).focus({preventScroll:true});
 }
}
