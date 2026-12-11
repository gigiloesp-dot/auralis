import {getPortrait} from '../assets/portraits.js';
import {heroAttackRange} from '../combat/heroAttackRange.js';
import {InventoryPanel} from './InventoryPanel.js';
import {EquipmentPreview} from './EquipmentPreview.js';
import {equipmentSummary,equipmentCandidateReason} from './equipmentUiActions.js';
import {equipmentText,equipmentSlotName} from './equipmentText.js';
import {itemName,itemDefinition,equipmentItemSlot} from '../equipment/items.js';
import {itemArt,itemSummary} from './itemPresentation.js';
import {className} from '../characters/classes.js';
import {itemUiRarity,gearValue,gearRangeValue,gearStatLabel} from './gearLabels.js';
import {RARITY_COLORS} from './itemIcons.js';
export const CHARACTER_SLOTS=Object.freeze(['chest','pants','gloves','boots','weapon','amulet','ring','ring2','shield']);
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const button=(text,fn,cls)=>{const b=node('button',text,cls);b.type='button';b.onclick=fn;return b;};
export class EquipmentPanel extends InventoryPanel{
 constructor(scene){const root=node('section',undefined,'equipment-panel');root.hidden=true;root.id='equipment-panel';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');document.body.append(root);super(scene,{root,bindButton:false});this.preview=null;}
 get copy(){return equipmentText(this.language);}
 show(){this.scene.closePanels?.(this);this.scene.controls?.reset?.();this.opened=true;this.root.hidden=false;this.selected=null;this.anchor=null;this.render();}
 close(){super.close();this.preview?.destroy();this.preview=null;}
 notice(message){super.notice(message);let status=this.root.querySelector('.equipment-detail-status');if(!status){status=node('p',undefined,'equipment-detail-status');status.setAttribute('role','alert');this.root.querySelector('.item-detail-body')?.prepend(status);}status.textContent=message;}
 extraDetailActions(actions){if(this.selected?.source==='equip'){const slot=this.selected.key;if(slot==='shield'&&this.scene.hero.classId!=='paladin')return;const change=button(this.copy.change,()=>this.chooseReplacement(slot),'equipment-change');change.dataset.equipmentAction='change';actions.append(change);}}
 openSlot(slot,anchor){this.closeDetail();this.slotAnchor=anchor;if(this.scene.hero.equipment[slot])this.select('equip',slot,anchor);else this.chooseReplacement(slot);}
 chooseReplacement(slot){this.closeDetail();const h=this.scene.hero,anchor=this.root.querySelector('[data-equipment-slot="'+slot+'"]');if(!anchor||anchor.disabled)return;this.slotAnchor=anchor;
  const popup=node('section',undefined,'equipment-choice-popup');popup.setAttribute('role','dialog');popup.setAttribute('aria-label',this.copy.choose+' · '+equipmentSlotName(slot,this.language));const header=node('header');header.append(node('h3',this.copy.choose+' · '+equipmentSlotName(slot,this.language)),button('✕',()=>this.closeDetail(),'equipment-choice-close'));popup.append(header);const list=node('div',undefined,'equipment-choice-list');popup.append(list);let count=0;
  h.inventory.forEach((item,index)=>{if(itemDefinition(item)?.slot!==equipmentItemSlot(slot))return;count++;const reason=equipmentCandidateReason(h,item,slot);const row=button('',()=>{this.closeDetail();this.selected={source:'bag',key:index,equipmentSlot:slot};this.anchor=anchor;this.renderDetail();},'equipment-candidate');row.dataset.equipmentCandidate=String(index);row.append(itemSummary(item,{language:this.language,classId:h.classId}));if(reason){row.append(node('small',this.copy[reason]||this.copy.invalid));row.disabled=true;}list.append(row);});
  if(!count)list.append(node('p',this.copy.noCandidates));this.root.append(popup);
 }
 render(){
  this.preview?.destroy();this.preview=null;const r=this.root,h=this.scene.hero,t=this.copy;r.replaceChildren();r.setAttribute('aria-label',t.title);
  const header=node('header',undefined,'equipment-heading');header.append(node('h2',t.title+' · '+(h.name||className(h.classId,this.language))),node('span',className(h.classId,this.language)+' · Lv '+h.level),button('✕',()=>this.close(),'equipment-close'));r.append(header);
  const layout=node('main',undefined,'equipment-character-layout'),figure=node('section',undefined,'equipment-figure');layout.append(figure);
  const avatarFrame=node('div',undefined,'equipment-avatar-frame'),avatar=node('img',undefined,'equipment-avatar');avatar.alt=(h.name||className(h.classId,this.language))+' · '+className(h.classId,this.language);avatar.width=320;avatar.height=260;avatar.dataset.previewClass=h.classId;const status=node('p',t.loading,'equipment-preview-status');avatarFrame.append(avatar);figure.append(avatarFrame,status);
  const portrait=getPortrait(h.classId),closeUp=node('span',undefined,'equipment-face-portrait');
  closeUp.style.backgroundImage='url("'+portrait.url+'")';closeUp.style.backgroundSize=portrait.backgroundSize;closeUp.style.backgroundPosition=portrait.backgroundPosition;
  closeUp.setAttribute('role','img');closeUp.setAttribute('aria-label',h.name||className(h.classId,this.language));figure.append(closeUp);
  for(const slot of CHARACTER_SLOTS){const item=h.equipment[slot],label=equipmentSlotName(slot,this.language)+(slot==='ring'?' I':slot==='ring2'?' II':''),b=button('',()=>this.openSlot(slot,b),'equipment-cell equipment-slot-'+slot);b.dataset.equipmentSlot=slot;b.setAttribute('aria-label',label+': '+(item?itemName(item,this.language):t.empty));b.title=label+': '+(item?itemName(item,this.language):t.empty);b.append(item?itemArt(item,undefined,h.classId):slot==='shield'&&h.classId!=='paladin'?itemArt({id:'paladinStarterShield'},undefined,'paladin'):node('span','+','empty-slot-icon'),node('small',label));if(item)b.style.borderColor=RARITY_COLORS[itemUiRarity(item)]||RARITY_COLORS.common;if(slot==='shield'&&h.classId!=='paladin'){b.disabled=true;b.title=t.unsupported;b.setAttribute('aria-label',label+': '+t.unsupported);}figure.append(b);}
  const summary=node('aside',undefined,'equipment-summary'),stats=equipmentSummary(h),magic=h.classId==='mage',attack=heroAttackRange(h,magic);summary.append(node('h3',this.t('Характеристики персонажа')));
  for(const [key,label,value]of [['hp',t.hp,Math.floor(h.hp)+' / '+h.maxHp],['mp',t.mp,h.mp+' / '+h.maxMp],[magic?'magicAttack':'physicalAttack',this.t(magic?'Магическая атака':'Физическая атака'),gearRangeValue('attack',attack.min,attack.max,this.language)],['defense',t.defense,gearValue('defense',stats.defense,this.language)],['criticalChance',t.critical,gearValue('criticalChance',stats.criticalChance,this.language)],['doubleHitChance',t.double,stats.doubleHitChance+'%'],['attackSpeedBonus',t.speed,gearValue('attackSpeedBonus',stats.attackSpeedBonus,this.language,true)],['lootBonus',t.loot,stats.lootBonus+'%'],...['criticalDamageBonus','lifeSteal'].filter(k=>k==='lifeSteal'||stats[k]>0).map(k=>[k,gearStatLabel(k,this.language),gearValue(k,stats[k],this.language,true)])]){const row=node('div',undefined,'stat-line');row.dataset.equipmentStat=key;row.append(node('span',label),node('strong',String(value)));summary.append(row);}if(h.classId!=='paladin'&&h.equipment.shield)summary.append(button(t.legacyShield,()=>this.select('equip','shield',summary),'equipment-legacy-shield'));layout.append(summary);r.append(layout);const foot=node('p','','inventory-message equipment-notice');foot.setAttribute('role','status');r.append(foot);
  this.preview=new EquipmentPreview(this.scene,avatar,status);this.preview.refresh(h).then(ok=>{if(!ok&&this.opened&&this.preview?.image===avatar){status.hidden=false;status.textContent=t.unavailable;}});
 }
 destroy(){this.preview?.destroy();super.destroy();this.root.remove();}
}
