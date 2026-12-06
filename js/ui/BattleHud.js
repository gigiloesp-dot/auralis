import {activeSkillCosts} from '../combat/skillRuntime.js';
import {bindTouchAction} from '../input/bindTouchAction.js';
import {normalizeSkillSlots} from '../skills/skillSlots.js';
import {getSkills} from '../skills/skillData.js';
import {usePotion} from '../systems/potions.js';
import {potionImage,potionDescription} from './potionPresentation.js';
import {itemArt} from './itemPresentation.js';
import {itemName} from '../equipment/items.js';
import {quickItemCount,quickItemKind,normalizeQuickItemSlots,windPotionRemaining} from '../systems/quickItems.js';
import {quickItemText,quickItemFailure} from './quickItemText.js';
import {text} from '../i18n/messages.js';
export class BattleHud{
 constructor(scene){this.scene=scene;this.bindings=[];this.potionState={};
  document.querySelectorAll('#skills .skill').forEach((button,index)=>{const fn=()=>{if(scene.panelsOpen()||!scene.sys.isActive())return;const id=normalizeSkillSlots(scene.hero)[index];if(id){const result=scene.monsters.useSkill(id,scene.playNow);if(!result.ok&&['target','mana'].includes(result.reason))scene.notify(text(result.reason==='target'?'noTarget':'mana',scene.language));this.update();scene.refreshHud();}};this.bindings.push(bindTouchAction(button,fn));});
  this.root=document.createElement('div');this.root.id='potions';this.buttons={};
  this.quickButtons=Array.from({length:2},(_,i)=>{
   const b=document.createElement('button');b.type='button';b.className='potion quick-item-slot';b.dataset.quickItemSlot=String(i+1);
   const art=document.createElement('span'),count=document.createElement('span'),timer=document.createElement('span');
   art.className='quick-item-art';count.className='potion-count';timer.className='potion-cooldown';timer.hidden=true;
   art.setAttribute('aria-hidden','true');b.append(art,count,timer);this.root.append(b);
   this.bindings.push(bindTouchAction(b,async()=>{
    if(scene.panelsOpen()||!scene.sys.isActive()||this.quickBusy)return;
    this.quickBusy=true;
    try{
     const result=await scene.useQuickSlot(i);
     if(!result?.ok)scene.notify(quickItemFailure(result?.reason,scene.language));
    }finally{this.quickBusy=false;this.update();}
   }));
   return {b,art,count,timer};
  });
  for(const resource of ['hp','mp']){const b=document.createElement('button');b.type='button';b.className='potion '+resource;b.setAttribute('aria-label',text(resource+'Potion',scene.language));this.bindings.push(bindTouchAction(b,()=>{if(!scene.panelsOpen()&&scene.sys.isActive()&&usePotion(scene.hero,resource,scene.playNow,this.potionState)){scene.save();scene.refreshHud();this.update();}}));const count=document.createElement('span'),cooldown=document.createElement('span');count.className='potion-count';cooldown.className='potion-cooldown';cooldown.hidden=true;b.append(potionImage(resource),count,cooldown);this.root.append(b);this.buttons[resource]=b;}document.getElementById('actions').append(this.root);this.update();
 }
 update(){const s=this.scene,h=s.hero,key=h.classId+':'+s.language;if(this.skillKey!==key){this.skillKey=key;this.skillList=getSkills(h.classId,s.language);}const skills=this.skillList,ids=normalizeSkillSlots(h);document.querySelectorAll('#skills .skill').forEach((b,i)=>{const skill=skills.find(k=>k.id===ids[i]),remaining=skill?s.monsters.skillRemaining(skill.id,s.playNow):0;const iconState=skill&&remaining<=0&&skill.iconSvg?skill.id:String(remaining>0?Math.ceil(remaining):i+1);if(b.dataset.iconState!==iconState){if(skill&&remaining<=0&&skill.iconSvg)b.innerHTML=skill.iconSvg;else b.textContent=remaining>0?Math.ceil(remaining):skill?skill.icon:i+1;b.dataset.iconState=iconState;}b.title=skill?skill.name:text('emptySkill',s.language)+' '+(i+1);b.setAttribute('aria-label',b.title);b.disabled=!skill||remaining>0||h.mp<activeSkillCosts(skill,h).mana||h.hp<=0;});for(const [resource,b]of Object.entries(this.buttons)){const left=Math.max(0,Math.ceil(((this.potionState.readyAt||0)-s.playNow)/1000));b.title=potionDescription(resource,s.language);b.querySelector('.potion-count').textContent=String(h.potions?.[resource]||0);const timer=b.querySelector('.potion-cooldown');timer.hidden=!left;timer.textContent=left?String(left):'';b.disabled=h.hp<=0||left>0||!(h.potions?.[resource]>0)||h[resource]>=h[resource==='hp'?'maxHp':'maxMp'];}this.updateQuickItems();}
 updateQuickItems(){
  const s=this.scene,h=s.hero,t=quickItemText(s.language),entries=normalizeQuickItemSlots(h);
  for(const [i,{b,art,count,timer}] of this.quickButtons.entries()){
   const id=entries[i],kind=quickItemKind(id),number=kind?quickItemCount(h,id):0,resource=kind==='hp'||kind==='mp';
   const left=resource?Math.max(0,Math.ceil(((this.potionState.readyAt||0)-s.playNow)/1000)):kind==='wind'?Math.ceil(windPotionRemaining(h)/1000):0;
   const name=resource?text(kind+'Potion',s.language):id?itemName({id},s.language):'';
   const signature=[id,number,left,h.hp>0,resource&&h[kind]>=h[kind==='hp'?'maxHp':'maxMp'],s.language,this.quickBusy].join('/');
   if(b.dataset.quickState===signature)continue;
   b.dataset.quickState=signature;
   if(b.dataset.quickItemId!==(id||'')){
    b.dataset.quickItemId=id||'';
    if(resource||kind==='wind')art.replaceChildren(potionImage(kind));
    else if(id)art.replaceChildren(itemArt({id,rarity:'common'}));
    else art.textContent=String(i+1);
   }
   count.hidden=!kind;count.textContent=kind?String(number):'';
   timer.hidden=!left;timer.textContent=left?String(left):'';
   b.title=kind?t.slot+' '+(i+1)+': '+name+' · ×'+number:t.empty+' '+(i+1);
   b.setAttribute('aria-label',b.title);
   b.disabled=!kind||h.hp<=0||!number||left>0||this.quickBusy||resource&&h[kind]>=h[kind==='hp'?'maxHp':'maxMp'];
  }
 }
 destroy(){for(const cleanup of this.bindings)cleanup();this.bindings=[];this.root.remove();}
}
