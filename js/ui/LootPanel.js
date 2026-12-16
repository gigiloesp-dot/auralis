import {itemCount} from '../equipment/items.js';
import {groundDropDefinition,groundDropName} from '../loot/groundConsumables.js';
import {itemArt} from './itemPresentation.js';
import {RARITY_COLORS} from './itemIcons.js';
import {gearRows,gearRangeValue,itemUiRarity,itemRarityLabel} from './gearLabels.js';
import {className} from '../characters/classes.js';
const COPY={
 ru:{title:'Добыча',close:'Закрыть',pickup:'Взять',all:'Забрать всё',level:'Ур.',classes:'Класс',quantity:'Количество',picked:'Подобрано',full:'Инвентарь заполнен',potionCapacity:'Можно нести не более 99 зелий каждого вида',save:'Не удалось сохранить подбор',distance:'Предмет слишком далеко',missing:'Предмет уже подобран',expired:'Время подбора истекло',busy:'Подбор выполняется',blocked:'Подбор недоступен',common:'Обычный',uncommon:'Необычный',rare:'Редкий',epic:'Эпический',legendary:'Легендарный'},
 en:{title:'Loot',close:'Close',pickup:'Take',all:'Take all',level:'Lv.',classes:'Class',quantity:'Quantity',picked:'Picked up',full:'Inventory full',potionCapacity:'You can carry up to 99 potions of each kind',save:'Could not save pickup',distance:'Item is too far away',missing:'Item already collected',expired:'Loot has expired',busy:'Pickup in progress',blocked:'Pickup unavailable',common:'Common',uncommon:'Uncommon',rare:'Rare',epic:'Epic',legendary:'Legendary'},
 es:{title:'Botín',close:'Cerrar',pickup:'Tomar',all:'Recoger todo',level:'Nv.',classes:'Clase',quantity:'Cantidad',picked:'Recogido',full:'Inventario lleno',potionCapacity:'Puedes llevar hasta 99 pociones de cada tipo',save:'No se pudo guardar',distance:'El objeto está demasiado lejos',missing:'Objeto ya recogido',expired:'El botín ha caducado',busy:'Recogida en curso',blocked:'Recogida no disponible',common:'Común',uncommon:'Inusual',rare:'Raro',epic:'Épico',legendary:'Legendario'}
};
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
export class LootPanel{
 constructor(scene,loot){
  this.scene=scene;this.loot=loot;this.opened=false;this.selectedId=null;this.signature='';this.root=el('section',undefined,'loot-panel auralis-panel');this.root.id='loot-panel';this.root.hidden=true;this.root.setAttribute('role','region');
  this.header=el('header');this.title=el('h2');this.closeButton=this.button('×',()=>this.close(),'close');this.header.append(this.title,this.closeButton);
  this.list=el('div',undefined,'loot-items');this.list.setAttribute('role','list');this.status=el('p',undefined,'loot-status');this.status.setAttribute('role','status');this.status.setAttribute('aria-live','polite');
  this.allButton=this.button('',()=>{const r=this.loot.takeAll(),t=this.copy(),amount=r.picked.reduce((n,p)=>n+itemCount(p.item),0),failure=r.failed[0];this.status.textContent=[amount?t.picked+': '+amount:'',failure?t[failure.reason]||t.blocked:''].filter(Boolean).join(' · ');this.update();},'all');this.header.insertBefore(this.allButton,this.closeButton);this.root.append(this.header,this.list,this.status);document.body.append(this.root);
  // World refresh can reorder or remove nearby drops while a finger is down.
  // Leave the pressed target in the DOM until the gesture and its click finish.
  this.heldPointers=new Map();
  this.holdPointer=e=>{if(!this.opened||!e.target.closest?.('[data-loot-action]'))return;clearTimeout(this.heldPointers.get(e.pointerId));this.heldPointers.set(e.pointerId,null);};
  this.releasePointer=e=>{if(!this.heldPointers.has(e.pointerId))return;clearTimeout(this.heldPointers.get(e.pointerId));this.heldPointers.set(e.pointerId,setTimeout(()=>{this.heldPointers.delete(e.pointerId);this.update();},0));};
  this.root.addEventListener('pointerdown',this.holdPointer);
  for(const name of ['pointerup','pointercancel'])document.addEventListener(name,this.releasePointer,true);
  this.stop=e=>e.stopPropagation();for(const name of ['pointerdown','pointerup','click'])this.root.addEventListener(name,this.stop);
  this.escape=e=>{if(this.opened&&e.key==='Escape'){e.stopImmediatePropagation();this.close();}};document.addEventListener('keydown',this.escape);
  this.visibility=()=>{if(document.hidden)this.close();};document.addEventListener('visibilitychange',this.visibility);
  this.resize=()=>{if(window.innerHeight>window.innerWidth)this.close();};window.addEventListener('resize',this.resize);
  this.observer=new MutationObserver(()=>{if(document.body.classList.contains('menu-open')||document.body.classList.contains('pause-open'))this.close();});this.observer.observe(document.body,{attributes:true,attributeFilter:['class']});
 }
 copy(){return COPY[this.scene.language]||COPY.ru;}
 button(label,fn,action){const b=el('button',label,'auralis-button');b.type='button';b.dataset.lootAction=action;b.addEventListener('click',fn);return b;}
 show(id){
  if(this.heldPointers.size||this.loot.blocked()||!this.loot.nearbyDrops().some(d=>d.id===id))return false;
  this.region=this.scene.hero.region;this.selectedId=id;this.signature='';this.status.textContent='';this.opened=true;this.root.hidden=false;this.list.scrollTop=0;this.update();return true;
 }
 update(){
  if(!this.opened)return;
  if(this.scene.closed||this.scene.hero.region!==this.region||this.loot.blocked()){this.close();return;}
  const drops=this.loot.nearbyDrops();if(!drops.length){this.close();return;}
  if(this.heldPointers.size)return; // Taking an item still checks the live distance, expiry and capacity.
  // A marker can overlap the range of several corpses. Keep the actual
  // tapped drop first even if another drop becomes closer during play.
  const selected=drops.find(d=>d.id===this.selectedId);if(!selected)this.selectedId=null;
  const ordered=selected?[selected,...drops.filter(d=>d!==selected)]:drops;
  const language=this.scene.language||'ru',signature=JSON.stringify([language,this.selectedId,ordered.map(d=>[d.id,d.item.id,d.item.rarity,d.item.quantity])]);if(signature===this.signature)return;this.signature=signature;
  const t=this.copy();this.title.textContent=t.title+' · '+drops.length;this.root.setAttribute('aria-label',t.title);this.closeButton.setAttribute('aria-label',t.close);this.allButton.textContent=t.all;
  const scroll=this.list.scrollTop,focus=document.activeElement?.closest?.('[data-loot-id]')?.dataset.lootId;this.list.replaceChildren();
  for(const d of ordered){
   const item=d.item,def=groundDropDefinition(item),rarity=itemUiRarity(item,def),color=RARITY_COLORS[rarity]||RARITY_COLORS.common,row=el('article',undefined,'loot-row auralis-card');row.dataset.lootId=d.id;row.dataset.rarity=rarity;row.style.borderColor=color;row.setAttribute('role','listitem');if(d===selected)row.setAttribute('aria-current','true');
   const art=itemArt(item,def,this.scene.hero.classId);art.querySelector('rect')?.setAttribute('stroke',color);const copy=el('div',undefined,'loot-copy'),name=el('strong',groundDropName(item,language));const meta=[itemRarityLabel(item,language,def)];if(def?.slot)meta.push(t.level+' '+def.level);meta.push('×'+itemCount(item));copy.append(name,el('small',meta.join(' · ')));
   if(def?.allowedClasses?.length)copy.append(el('small',t.classes+': '+def.allowedClasses.map(id=>className(id,language)).join(', '),'loot-classes'));
   if(def?.slot){const effects=gearRows(item,this.scene.hero,language).filter(s=>s.value).map(({key,label,value,max})=>label+' '+gearRangeValue(key,value,max,language,true));if(effects.length)copy.append(el('small',effects.join(' · '),'loot-gear-stats'));}
   const pick=this.button(t.pickup,()=>{const r=this.loot.tryPickup(d.id);this.status.textContent=r.ok?t.picked+': '+groundDropName(r.item,language):t[r.reason]||t.blocked;this.update();},'pickup');pick.setAttribute('aria-label',t.pickup+': '+groundDropName(item,language));row.append(art,copy,pick);this.list.append(row);if(d.id===focus)pick.focus({preventScroll:true});
  }
  this.list.scrollTop=scroll;
 }
 close(){for(const timer of this.heldPointers.values())clearTimeout(timer);this.heldPointers.clear();this.opened=false;this.selectedId=null;this.root.hidden=true;this.signature='';this.list.replaceChildren();this.status.textContent='';}
 destroy(){this.close();this.observer.disconnect();this.root.removeEventListener('pointerdown',this.holdPointer);for(const name of ['pointerup','pointercancel'])document.removeEventListener(name,this.releasePointer,true);document.removeEventListener('keydown',this.escape);document.removeEventListener('visibilitychange',this.visibility);window.removeEventListener('resize',this.resize);for(const name of ['pointerdown','pointerup','click'])this.root.removeEventListener(name,this.stop);this.root.remove();}
}
