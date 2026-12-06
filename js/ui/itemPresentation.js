import {refinementRank} from '../equipment/refinement.js';
import {itemUiRarity,itemRarityLabel,gearStatLabel,gearRangeValue} from './gearLabels.js';
import {fittedCannoneerItemArt} from './cannoneerStarterItemArt.js';
import {fittedMageItemArt} from './mageStarterItemArt.js';
import {fittedPaladinItemArt} from './paladinStarterItemArt.js';
import {fittedWarriorItemArt} from './warriorStarterItemArt.js';
import {fittedAssassinItemArt} from './assassinStarterItemArt.js';
import {equipmentPrice,materialPrice} from '../systems/trading.js';
import {className} from '../characters/classes.js';
import {itemDefinition,itemName,itemCount,weaponAttackRange} from '../equipment/items.js';
import {itemIcon,itemIconKind,RARITY_COLORS} from './itemIcons.js';
import {fittedArcherItemArt} from './archerStarterItemArt.js';
const labels={
 ru:{level:'Ур.',quantity:'Количество',classes:'Класс',price:'Цена',sale:'Стоимость продажи',common:'Обычный',uncommon:'Необычный',rare:'Редкий',epic:'Эпический',legendary:'Легендарный'},
 en:{level:'Lv.',quantity:'Quantity',classes:'Class',price:'Price',sale:'Sale value',common:'Common',uncommon:'Uncommon',rare:'Rare',epic:'Epic',legendary:'Legendary'},
 es:{level:'Nv.',quantity:'Cantidad',classes:'Clase',price:'Precio',sale:'Valor de venta',common:'Común',uncommon:'Inusual',rare:'Raro',epic:'Épico',legendary:'Legendario'}
};
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
export function itemArt(item,definition=itemDefinition(item),classId){
 const art=node('span',undefined,'item-art-wrap');art.dataset.rarity=itemUiRarity(item,definition);
 const refined=definition?.slot?refinementRank(item):0;
 if(refined>=4)art.dataset.refineGlow=refined>=11?'bright':refined>=8?'blue':'warm';
 const fitted=fittedArcherItemArt(item,definition,classId)||fittedAssassinItemArt(item,definition,classId)||fittedWarriorItemArt(item,definition,classId)||fittedPaladinItemArt(item,definition,classId)||fittedMageItemArt(item,definition,classId)||fittedCannoneerItemArt(item,definition,classId);
 if(fitted){
  const rarity=RARITY_COLORS[art.dataset.rarity]||RARITY_COLORS.common;
  art.innerHTML='<svg class="item-art" data-item-kind="'+itemIconKind(item,definition)+'" data-fitted-art="'+(fitted.theme||'archer')+'-'+fitted.key+'" viewBox="0 0 48 48" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">'+
   '<rect x="1" y="1" width="46" height="46" rx="7" fill="#1c2c27" stroke="'+rarity+'" stroke-width="1.5"/>'+fitted.shape+'</svg>';
 }else art.innerHTML=itemIcon({...item,rarity:art.dataset.rarity},definition);
 return art;
}
// Shops, sale offers and storage share the same real icon and requirement text.
// Price and quantities remain supplied by the transaction model, never inferred here.
export function itemSummary(item,{language='ru',definition=itemDefinition(item),name=itemName(item,language),quantity=itemCount(item),price,currency='',classId}={}){
 const t=labels[language]||labels.ru,rarity=itemUiRarity(item,definition),root=node('span',undefined,'item-summary');root.dataset.rarity=rarity;
 root.append(itemArt(item,definition,classId));const copy=node('span',undefined,'item-summary-copy');const title=node('strong',name,'item-summary-name');title.style.color=RARITY_COLORS[rarity]||RARITY_COLORS.common;copy.append(title);
 const requirements=[itemRarityLabel(item,language,definition),`${t.level} ${definition?.level||1}`];
 if(definition?.slot==='weapon'){const {min,max}=weaponAttackRange(item,classId);if(max>0)requirements.push(gearStatLabel('attack',language)+' '+gearRangeValue('attack',min,max,language,true));}
 if(quantity!==undefined)requirements.push(`×${quantity}`);
 if(definition?.allowedClasses?.length)requirements.push(t.classes+': '+definition.allowedClasses.map(id=>className(id,language)).join(', '));
 copy.append(node('small',requirements.join(' · '),'item-summary-meta'));
 if(Number.isFinite(price))copy.append(node('small',t.price+': '+price+(currency?' '+currency:''),'item-summary-price'));
 root.append(copy);return root;
}

export function itemSaleValue(item){return itemDefinition(item)?.slot?Math.max(1,Math.floor(equipmentPrice(item)*.25)):materialPrice(item);}
export function itemSaleText(item,language='ru'){return (labels[language]||labels.ru).sale+': '+itemSaleValue(item);}
