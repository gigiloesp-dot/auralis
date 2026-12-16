import {GAME_CONFIG} from '../config/gameConfig.js';
import {EQUIPMENT_SLOTS} from '../equipment/armor.js';
import {itemName} from '../equipment/items.js';
import {equipmentSlotName} from './equipmentText.js';
import {itemRarityLabel} from './gearLabels.js';
import {itemArt} from './itemPresentation.js';
import {commitGearTest,getGearTestBackup,restoreGearTest,testGearOptions,testGearPatch,testLevelPatch,testGoldPatch,TEST_GOLD_AMOUNT} from '../systems/testGear.js';

const COPY={
 ru:{title:'Тестирование',hint:'Только на master-test. Изменения сохраняются в активном слоте, перед первым действием сохраняется копия.',level:'Уровень',gold:'Золото',goldAdded:'Золото начислено.',boost:'Поднять до',slot:'Тип предмета',item:'Предмет',rarity:'Редкость',give:'В рюкзак',restore:'Вернуть персонажа до теста',confirm:'Вернуть персонажа к состоянию до теста? Последующий прогресс и изменения рюкзака этого слота будут отменены.',max:'Максимальный уровень уже достигнут.',raised:'Уровень повышен.',added:'Предмет добавлен в рюкзак.',empty:'Нет предметов этого типа.',full:'Рюкзак полон. Освободи ячейку.',save:'Не удалось сохранить. Изменения не применены.',invalid:'Эта операция недоступна.'},
 en:{title:'Testing',hint:'Master-test only. Changes save to the active slot; a checkpoint is kept before the first change.',level:'Level',gold:'Gold',goldAdded:'Gold added.',boost:'Raise to level',slot:'Equipment type',item:'Item',rarity:'Rarity',give:'Add to backpack',restore:'Restore pre-test character',confirm:'Restore this character to the pre-test checkpoint? Later progress and backpack changes in this slot will be lost.',max:'Already at maximum level.',raised:'Level increased.',added:'Item added to backpack.',empty:'No items of this type.',full:'Backpack full. Free a slot first.',save:'Could not save. No changes were applied.',invalid:'This action is unavailable.'},
 es:{title:'Pruebas',hint:'Solo en master-test. Los cambios se guardan en la ranura activa y se crea una copia antes del primer cambio.',level:'Nivel',gold:'Oro',goldAdded:'Oro añadido.',boost:'Subir al nivel',slot:'Tipo de equipo',item:'Objeto',rarity:'Rareza',give:'Añadir a la mochila',restore:'Restaurar personaje anterior',confirm:'¿Restaurar el personaje al estado anterior a las pruebas? Se perderán el progreso y los cambios de mochila posteriores de esta ranura.',max:'Ya está al nivel máximo.',raised:'Nivel aumentado.',added:'Objeto añadido a la mochila.',empty:'No hay objetos de este tipo.',full:'La mochila está llena. Libera una casilla.',save:'No se pudo guardar. No se aplicaron cambios.',invalid:'Esta acción no está disponible.'}
};
const el=(tag,value,cls)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;if(cls)n.className=cls;return n;};
const button=(name,label,fn)=>{const n=el('button',label);n.type='button';n.dataset.gearTestAction=name;n.onclick=fn;return n;};
function select(name,lbl){
 const label=el('label',lbl),n=el('select');n.dataset.gearTestSelect=name;label.append(n);
 return {label,n};
}
function option(id,name){const n=el('option',name);n.value=id;return n;}
export function buildTestGearSettings(scene,lang,isActive){
 const t=COPY[lang]||COPY.ru,h=scene.hero,format=new Intl.NumberFormat(lang in COPY?lang:'ru');
 const panel=el('details',undefined,'test-gear-settings');
 panel.dataset.gearTest='';panel.append(el('summary',t.title),el('p',t.hint,'test-gear-hint'));
 const status=el('p','','test-gear-status');status.setAttribute('role','status');
 const info=el('p','','test-gear-info');
 const boost=button('boost',t.boost+' '+GAME_CONFIG.maxLevel,()=>{
  const result=isActive()?commitGearTest(scene,hero=>({patch:testLevelPatch(hero),error:'max'})):'invalid';
  status.textContent=t[result==='ok'?'raised':result];syncLevel();
 });
 const goldInfo=el('p','','test-gear-info');
 const gold=button('gold','+'+format.format(TEST_GOLD_AMOUNT)+' '+({ru:'золота',en:'gold',es:'de oro'}[lang]||'золота'),()=>{
  const result=isActive()?commitGearTest(scene,testGoldPatch):'invalid';
  status.textContent=t[result==='ok'?'goldAdded':result];syncLevel();
 });
 const restore=button('restore',t.restore,async()=>{
  if(!isActive()||!globalThis.confirm(t.confirm))return;
  restore.disabled=boost.disabled=give.disabled=gold.disabled=true;
  const result=await restoreGearTest(scene);
  if(result!=='ok'){status.textContent=t[result];restore.disabled=false;give.disabled=false;syncLevel();}
 });
 const syncLevel=()=>{
  info.textContent=h.name+' · '+t.level+' '+h.level;boost.disabled=h.level>=GAME_CONFIG.maxLevel;
  goldInfo.textContent=t.gold+': '+format.format(h.gold);gold.disabled=!testGoldPatch(h).patch;
  restore.hidden=!getGearTestBackup(scene);
 };
 const line=el('div',undefined,'test-gear-level');line.append(info,boost);
 const goldLine=el('div',undefined,'test-gear-level');goldLine.append(goldInfo,gold);
 const type=select('slot',t.slot),item=select('item',t.item),rarity=select('rarity',t.rarity);
 for(const slot of EQUIPMENT_SLOTS.filter(s=>testGearOptions(h,s).length))type.n.append(option(slot,equipmentSlotName(slot,lang)));
 const filters=el('div',undefined,'test-gear-filters');filters.append(type.label,item.label,rarity.label);
 const preview=el('span',undefined,'test-gear-preview');
 let choices=[];
 const give=button('give',t.give,()=>{
  const result=isActive()?commitGearTest(scene,hero=>testGearPatch(hero,item.n.value,rarity.n.value)):'invalid';
  status.textContent=t[result==='ok'?'added':result];syncLevel();
 });
 function draw(){
  const id=item.n.value;
  preview.replaceChildren();
  if(id)preview.append(itemArt({id,rarity:rarity.n.value},undefined,h.classId));
 }
 function refreshRarity(){
  const selected=item.n.value,prev=rarity.n.value,choice=choices.find(o=>o.id===selected);
  rarity.n.replaceChildren(...(choice?.rarities||[]).map(r=>option(r,itemRarityLabel({id:selected,rarity:r},lang))));
  if(choice?.rarities.includes(prev))rarity.n.value=prev;
  give.disabled=rarity.n.disabled=!choice;draw();
 }
 type.n.onchange=()=>{
  choices=testGearOptions(h,type.n.value);
  const old=item.n.value;
  item.n.replaceChildren(...choices.map(o=>option(o.id,t.level+' '+o.level+' · '+itemName(o,lang))));
  if(choices.some(o=>o.id===old))item.n.value=old;
  if(!choices.length)item.n.append(option('',t.empty));
  refreshRarity();
 };
 item.n.onchange=refreshRarity;rarity.n.onchange=draw;
 const actions=el('div',undefined,'test-gear-actions');actions.append(preview,give,restore);
 panel.append(line,goldLine,filters,actions,status);type.n.onchange();syncLevel();
 return panel;
}
