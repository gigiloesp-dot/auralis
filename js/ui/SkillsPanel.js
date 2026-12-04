import {archerSkillValues} from '../skills/archerExpansion.js';
import {uiText,uiLanguage} from '../i18n/uiText.js';
import {skillEffect} from '../combat/skillRuntime.js';
import {skillDescription,skillAdditionalDetails,passiveRankDescription} from './skillDescriptions.js';
import {getSkills,skillRank,skillRankLevel} from '../skills/skillData.js';
import {getPassiveSkills,skillPanelText} from '../skills/passiveSkills.js';
import {assignSkillSlot,removeSkillSlot,equippedSkillSlot,normalizeSkillSlots} from '../skills/skillSlots.js';
import {createSkillDraft,draftSkillRank,draftSkillChanges,changeSkillDraft,saveSkillDraft} from '../skills/skillDraft.js';
import {skillTreeText} from '../skills/skillTree.js';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const iconNode=(skill,cls='skill-icon')=>{const node=el('span',undefined,cls);node.innerHTML=skill.iconSvg;node.setAttribute('aria-hidden','true');return node;};
const button=(label,callback,cls='')=>{const b=el('button',label,cls);b.type='button';b.onclick=callback;return b;};
export class SkillsPanel{
 constructor(scene){this.scene=scene;this.root=document.getElementById('skills-panel');this.root.className=((this.root.className||'')+' skill-tree-panel').trim();this.button=document.getElementById('skills-btn');this.opened=false;this.selected='active';this.detailId=null;this.draft=null;this.pendingSlot=null;this.message='';this.carouselLeft={active:0,passive:0};this.onClick=()=>this.toggle();this.button?.addEventListener('click',this.onClick);this.onEscape=e=>{if(e.key!=='Escape'||!this.opened)return;if(this.detailId)this.closeDetail();else this.close();};document.addEventListener('keydown',this.onEscape);this.onResize=()=>{if(this.opened){this.syncCarousel?.();this.positionPopup();}};globalThis.window?.addEventListener?.('resize',this.onResize);}
 get language(){return uiLanguage(this.scene);}
 t(key){return uiText(key,this.language);}
 tt(key){return skillTreeText(key,this.language);}
 toggle(){this.opened?this.close():this.show();}
 show(){this.scene.closePanels?.(this);for(const name of ['mapPanel','dungeonPanel','travelPanel','savePanel','storagePanel','npcPanel','inventoryPanel','characterPanel'])this.scene[name]?.close();this.scene.controls?.reset?.();this.draft=createSkillDraft(this.scene.hero);this.detailId=null;this.pendingSlot=null;this.message='';this.carouselLeft={active:0,passive:0};this.root.querySelector('.skill-carousel')?.scrollTo(0,0);this.opened=true;this.root.hidden=false;this.render();}
 close(){this.opened=false;this.detailId=null;this.pendingSlot=null;this.draft=null;this.syncCarousel=null;this.root.hidden=true;}
 closeDetail(){this.detailId=null;this.pendingSlot=null;this.render();}
 selectSkill(id){this.selected=id.startsWith('passive_')?'passive':'active';this.detailId=id;this.pendingSlot=null;this.message='';this.render();}
 change(id,delta){if(changeSkillDraft(this.scene.hero,this.draft,id,delta)){this.message='';this.render();}}
 saveDraft(){const result=saveSkillDraft(this.scene.hero,this.draft,()=>this.scene.save());this.message=result.ok?'saved':result.reason==='stale'?'stale':'saveFailed';if(result.ok){this.draft=createSkillDraft(this.scene.hero);this.scene.refreshSkillSlots?.();}this.render();}
 persistAssignment(change){const h=this.scene.hero,previous=h.skillSlots;if(!change())return;let saved=false;try{saved=this.scene.save()!==false;}catch{}if(!saved){h.skillSlots=previous;this.message='saveFailed';}else{this.message='';this.scene.refreshSkillSlots?.();}this.pendingSlot=null;this.render();}
 chooseSlot(skill,slot){const h=this.scene.hero;if(skillRank(h,skill.id)<1||h.level<skill.level)return;const assigned=normalizeSkillSlots(h)[slot-1];if(assigned&&assigned!==skill.id){this.pendingSlot={id:skill.id,slot};this.render();}else this.persistAssignment(()=>assignSkillSlot(h,skill.id,slot));}
 render(){
  const h=this.scene.hero,skills=getSkills(h.classId,this.language),r=this.root,oldTree=r.querySelector('.skill-tree'),oldBody=r.querySelector('.skill-detail-body'),horizontal=h.classId==='archer';
  if(horizontal&&oldTree?.dataset.skillLane&&this.opened)this.carouselLeft[oldTree.dataset.skillLane]=oldTree.scrollLeft;
  const scroll={top:oldTree?.scrollTop||0,left:horizontal?this.carouselLeft[this.selected]:(oldTree?.scrollLeft||0),detail:this.renderedDetailId===this.detailId?(oldBody?.scrollTop||0):0};
  if(!this.draft)this.draft=createSkillDraft(h);r.replaceChildren();this.syncCarousel=null;
  const head=el('header',undefined,'skill-heading'),close=button('✕',()=>this.close());close.setAttribute('aria-label',this.tt('close'));head.append(el('h2',this.t('Навыки · ')+(h.name||this.t('Герой'))),el('span',this.t('Очки навыков: ')+this.draft.points),close);r.append(head);
  const tabs=el('nav',undefined,'skill-tabs skill-type-tabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label',skillPanelText('types',this.language));
  for(const type of ['active','passive']){const tab=button(skillPanelText(type,this.language),()=>{this.selected=type;this.detailId=null;this.pendingSlot=null;this.render();},type===this.selected?'active':'');tab.id='skills-tab-'+type;tab.dataset.skillType=type;tab.setAttribute('role','tab');tab.setAttribute('aria-selected',String(type===this.selected));tab.setAttribute('aria-controls','skills-list-'+type);tab.tabIndex=type===this.selected?0:-1;tab.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();this.selected=e.key==='Home'?'active':e.key==='End'?'passive':type==='active'?'passive':'active';this.detailId=null;this.pendingSlot=null;this.render();this.root.querySelector('#skills-tab-'+this.selected)?.focus();};tabs.append(tab);}r.append(tabs);
  const passive=this.selected==='passive',group=passive?getPassiveSkills(h.classId,this.language):h.classId==='archer'?[...skills].sort((a,b)=>a.level-b.level):skills,tree=el('section',undefined,'skill-tree'),canvas=el('div',undefined,'skill-tree-canvas'+(passive?' skill-passive-canvas':''));tree.setAttribute('aria-label',this.tt('tree'));tree.append(canvas);r.append(tree);
  canvas.id='skills-list-'+this.selected;canvas.setAttribute('role','tabpanel');canvas.setAttribute('aria-labelledby','skills-tab-'+this.selected);
  // The Archer uses one row in unlock order; other classes still use their
  // existing tree layout until their own UI is migrated.
  const expanded=group.length>(passive?2:5),columns=passive?3:5;
  if(horizontal){
   tree.classList.add('skill-carousel');tree.dataset.skillLane=this.selected;
   tree.tabIndex=0;
   canvas.classList.add('skill-carousel-track');
  }else{
   // Decorative grouping, never a gameplay prerequisite.
   const connections=el('div',undefined,'skill-tree-connections');connections.setAttribute('aria-hidden','true');connections.dataset.visualOnly='true';connections.innerHTML=passive?'<svg viewBox="0 0 1000 178" preserveAspectRatio="none"><path d="M320 56 H680"/></svg>':'<svg viewBox="0 0 1000 178" preserveAspectRatio="none"><path d="M140 79 H290 V34 H440 M290 79 V124 H440 M440 34 H790 M440 124 H790"/></svg>';canvas.append(connections);
   if(expanded){
    canvas.classList.add('skill-tree-expanded');
    canvas.style.minWidth=(columns*157)+'px';
    canvas.style.height=(Math.ceil(group.length/columns)*100+12)+'px';
    connections.hidden=true;
   }
  }
  for(let index=0;index<group.length;index++)this.renderNode(canvas,group[index],index,passive,expanded?columns:0,horizontal);
  const footer=el('footer',undefined,'skill-draft-footer'),note=el('span',this.message?this.tt(this.message):this.tt(horizontal?'carouselHint':expanded?'independent':'visualGrouping'),'skill-draft-status');note.setAttribute('role','status');footer.append(note);
  if(horizontal)this.addCarouselNavigation(tree,canvas,footer,group.length);
  const save=button(this.tt('save')+' ('+draftSkillChanges(this.draft)+')',()=>this.saveDraft(),'skill-save');save.disabled=draftSkillChanges(this.draft)===0;footer.append(save);r.append(footer);
  const skill=group.find(s=>s.id===this.detailId);if(skill)this.renderPopup(skill,passive,normalizeSkillSlots(h),skills,scroll.detail);
  tree.scrollTop=horizontal?0:scroll.top;tree.scrollLeft=scroll.left;
  tree.onscroll=()=>{this.syncCarousel?.();this.positionPopup();};
  this.syncCarousel?.();this.positionPopup();this.renderedDetailId=this.detailId;
 }
 addCarouselNavigation(tree,track,footer,total){
  const rail=el('div',undefined,'skill-carousel-navigation');
  const range=el('span','1 / '+total,'skill-carousel-range');
  const stride=()=>track.children.length>1?track.children[1].offsetLeft-track.children[0].offsetLeft:156;
  const max=()=>Math.max(0,tree.scrollWidth-tree.clientWidth);
  const page=(sign)=>tree.scrollTo({left:Math.max(0,Math.min(max(),tree.scrollLeft+sign*stride()*Math.max(1,Math.floor(tree.clientWidth/stride())-1))),behavior:globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  const back=button('‹',()=>page(-1),'skill-carousel-back'),next=button('›',()=>page(1),'skill-carousel-next');
  back.setAttribute('aria-label',this.tt('carouselBack'));next.setAttribute('aria-label',this.tt('carouselNext'));
  rail.append(back,range,next);footer.append(rail);
  tree.onkeydown=e=>{
   if(e.target!==tree||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
   e.preventDefault();
   if(e.key==='Home'||e.key==='End')tree.scrollLeft=e.key==='Home'?0:max();
   else page(e.key==='ArrowRight'?1:-1);
  };
  tree.addEventListener('wheel',e=>{
   // Mouse wheels can operate the rail too; native trackpad/touch pans stay native.
   if(!e.deltaY||Math.abs(e.deltaX)>=Math.abs(e.deltaY)||e.ctrlKey||!max())return;
   e.preventDefault();tree.scrollLeft+=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?tree.clientWidth:1);
  },{passive:false});
  this.syncCarousel=()=>{
   const area=tree.getBoundingClientRect();let start=0,end=0;
   for(const [i,card] of [...track.children].entries()){
    const b=card.getBoundingClientRect(),middle=(b.left+b.right)/2;
    if(middle<area.left||middle>area.right)continue;
    if(!start)start=i+1;end=i+1;
   }
   range.textContent=(start===end?start:(start+'–'+end))+' / '+total;
   back.disabled=tree.scrollLeft<2;next.disabled=tree.scrollLeft>=max()-2;
  };
 }
 positionPopup(){
  const popup=this.root.querySelector('.skill-popup'),tree=this.root.querySelector('.skill-tree'),icon=this.root.querySelector('[data-skill-id="'+this.detailId+'"]');if(!popup||!tree||!icon)return;
  popup.style.left='';popup.style.top='';popup.style.transform='';popup.dataset.placement='center';
  if(typeof this.root.getBoundingClientRect!=='function'||typeof popup.getBoundingClientRect!=='function')return;
  const bounds=this.root.getBoundingClientRect(),area=tree.getBoundingClientRect(),at=icon.getBoundingClientRect(),size=popup.getBoundingClientRect();
  if(![bounds.width,area.height,at.width,size.width,size.height].every(n=>Number.isFinite(n)&&n>0)||size.height>area.height-16)return;
  const top=Math.max(area.top+8,Math.min(area.bottom-size.height-8,at.top+at.height/2-size.height/2));
  for(const left of [at.right+12,at.left-size.width-12])if(left>=bounds.left+8&&left+size.width<=bounds.right-8){popup.style.left=(left-bounds.left)+'px';popup.style.top=(top-bounds.top)+'px';popup.style.transform='none';popup.dataset.placement='adjacent';return;}
 }
 renderNode(canvas,skill,index,passive,columns=0,horizontal=false){
  const ranked=!passive||skill.ranked;
  const h=this.scene.hero,rank=!ranked?(h.level>=skill.level?skill.rank:0):draftSkillRank(this.draft,skill.id),savedRank=!ranked?rank:skillRank(h,skill.id),locked=h.level<skill.level,position=columns?[(index%columns+.5)*100/columns,8+Math.floor(index/columns)*100]:passive?[[32,32],[68,32]][index]:[[14,55],[44,10],[44,100],[79,10],[79,100]][index];
  const node=el('article',undefined,'skill-node'+(locked?' skill-node-locked':''));node.dataset.skillNode=skill.id;if(!horizontal){node.style.left=position[0]+'%';node.style.top=position[1]+'px';}const row=el('div',undefined,'skill-node-controls');
  if(ranked){const minus=button('−',()=>this.change(skill.id,-1),'skill-node-minus skill-minus');minus.dataset.undoSkill=skill.id;minus.setAttribute('aria-label',this.tt('undo')+' · '+skill.name);minus.disabled=rank<=savedRank;row.append(minus);}
  const icon=button('',()=>this.selectSkill(skill.id),'skill-select'+(this.detailId===skill.id?' selected':'')+(locked?' skill-locked':'')+(rank>0?' skill-learned':''));icon.dataset.skillId=skill.id;icon.dataset.rank=String(rank);icon.dataset.locked=String(locked);icon.setAttribute('aria-label',skill.name+' · '+this.tt('rank')+' '+rank+(locked?' · '+this.tt('locked'):''));icon.setAttribute('aria-pressed',String(this.detailId===skill.id));icon.title=skill.name;icon.append(iconNode(skill),el('span',rank+'/'+(ranked?'5':'1'),'skill-rank'));row.append(icon);
  if(ranked){const plus=button('+',()=>this.change(skill.id,1),'skill-node-plus skill-learn');plus.dataset.learnSkill=skill.id;plus.setAttribute('aria-label',this.t('Изучить / улучшить (+1)')+' · '+skill.name);const nextLevel=skillRankLevel(skill,rank+1);plus.disabled=h.level<nextLevel||rank>=5||this.draft.points<1;if(h.level<nextLevel&&rank<5)plus.title=this.tt('nextRankLevel')+' '+nextLevel;row.append(plus);}node.append(row);
  const level=el('span',(locked?'🔒 ':'')+this.t('Уровень ')+skill.level+(rank!==savedRank?' · +'+(rank-savedRank):''),'skill-node-level');node.append(level);if(horizontal||columns){const name=el('span',skill.name,horizontal?'skill-node-name':'skill-node-level');if(!horizontal)name.style.cssText='display:block;margin:3px auto 0;max-width:145px';node.append(name);}canvas.append(node);
 }
 renderPopup(skill,passive,assigned,skills,scrollTop){
  const popup=el('aside',undefined,'skill-detail skill-popup');popup.setAttribute('role','dialog');popup.setAttribute('aria-label',this.t('Описание навыка'));popup.dataset.detailSkill=skill.id;
  const header=el('header',undefined,'skill-popup-heading'),close=button('✕',()=>this.closeDetail(),'skill-popup-close');close.setAttribute('aria-label',this.tt('close'));header.append(iconNode(skill),el('h3',skill.name),close);popup.append(header);
  const body=el('div',undefined,'skill-detail-body');popup.append(body);
  if(passive&&skill.ranked)this.renderRankedPassive(body,skill);
  else if(passive)body.append(el('p',this.tt('type')+': '+skillPanelText('passive',this.language)),el('p',skill.description),el('p',this.t('Требуемый уровень: ')+skill.level,'skill-stat'),el('p',this.scene.hero.level>=skill.level?skillPanelText('rank',this.language):this.tt('locked'),'skill-stat'),el('p',skillPanelText('hint',this.language),'skill-note'));
  else this.renderActiveDetail(body,popup,skill,assigned,skills);
  this.root.append(popup);body.scrollTop=this.pendingSlot?body.scrollHeight:scrollTop;
 }
 renderRankedPassive(body,skill){
  const rank=draftSkillRank(this.draft,skill.id),saved=skillRank(this.scene.hero,skill.id);
  body.append(el('p',this.tt('type')+': '+skillPanelText('passive',this.language),'skill-stat'),el('p',skill.description),
   el('p',this.t('Требуемый уровень: ')+skill.level+' · '+this.t('Изучено: ')+saved+' / 5','skill-stat'),
   el('p',skillPanelText('hint',this.language),'skill-note'),
   el('h4',this.tt('current')),el('p',rank?passiveRankDescription(skill.key,rank,this.language):this.tt('unlearned'),'skill-current-rank'));
  if(rank<5){
   body.append(el('h4',this.tt('next')),el('p',passiveRankDescription(skill.key,rank+1,this.language),'skill-next-rank'),
    el('p',this.tt('nextRankLevel')+' '+skillRankLevel(skill,rank+1),'skill-note skill-next-level'));
  }else body.append(el('p',this.tt('max'),'skill-note'));
 }
 renderActiveDetail(body,popup,skill,assigned,skills){
  const h=this.scene.hero,rank=draftSkillRank(this.draft,skill.id),savedRank=skillRank(h,skill.id),slot=equippedSkillSlot(h,skill.id),locked=h.level<skill.level,effect=skillEffect(h.classId,skill.index);
  const costs=archerSkillValues(skill,h);
  body.append(el('p',this.t('Мана: ')+costs.mana+' · '+this.t('Перезарядка: ')+costs.cooldown+this.t(' сек.'),'skill-cost-summary'));
  body.append(el('p',this.tt('type')+': '+skillPanelText('active',this.language),'skill-stat'),el('p',this.t('Требуемый уровень: ')+skill.level+' · '+this.t('Изучено: ')+savedRank+' / 5'+(rank!==savedRank?' · '+this.tt('draft')+' '+rank:''),'skill-stat'),el('p',this.tt('purpose')+': '+skill.description));
  body.append(el('h4',this.tt('current')),el('p',rank?skillDescription(skill,rank,effect,this.language):this.tt('unlearned'),'skill-note skill-current-rank'));if(rank)for(const line of skillAdditionalDetails(skill,rank,h,this.language))body.append(el('p',line,'skill-note skill-current-value'));
  if(rank<5){body.append(el('h4',this.tt('next')),el('p',skillDescription(skill,rank+1,effect,this.language),'skill-note skill-next-rank'));for(const line of skillAdditionalDetails(skill,rank+1,h,this.language))body.append(el('p',line,'skill-note skill-next-value'));}else body.append(el('p',this.tt('max'),'skill-note'));
  if(rank<5&&h.classId==='archer')body.append(el('p',this.tt('nextRankLevel')+' '+skillRankLevel(skill,rank+1),'skill-note skill-next-level'));
  if(locked)body.append(el('p',this.t('Навык пока недоступен по уровню.'),'skill-unavailable'));else if(rank<5&&this.draft.points<1)body.append(el('p',this.tt('noPoints'),'skill-unavailable'));
  if(savedRank>0&&!locked){
   body.append(el('h4',slot?this.t('Установлен в слот ')+slot:this.t('Добавить в слот')));
   const actions=el('div',undefined,'skill-detail-actions'),choices=el('div',undefined,'skill-slot-choices');
   for(let i=1;i<=4;i++){const current=skills.find(s=>s.id===assigned[i-1]),label=String(i)+(current?' · '+current.name:this.t(' · свободен')),b=button('',()=>this.chooseSlot(skill,i),slot===i?'active':'');b.append(el('span',String(i),'skill-slot-number'));if(current)b.prepend(iconNode(current,'skill-slot-icon'));b.dataset.slot=String(i);b.setAttribute('aria-label',label);b.setAttribute('aria-pressed',String(slot===i));b.title=label;choices.append(b);}actions.append(choices);
   if(slot){const remove=button('×',()=>this.persistAssignment(()=>removeSkillSlot(h,skill.id)),'skill-remove');remove.setAttribute('aria-label',this.t('Снять из слота ')+slot);remove.title=this.t('Снять из слота ')+slot;actions.append(remove);}popup.append(actions);
   if(this.pendingSlot?.id===skill.id){const confirm=el('div',undefined,'skill-replace-confirm');confirm.setAttribute('role','group');confirm.setAttribute('aria-label',this.tt('replace'));const current=skills.find(s=>s.id===assigned[this.pendingSlot.slot-1]);confirm.append(el('p',this.tt('replace')+' '+this.pendingSlot.slot+' · '+(current?.name||'')+' → '+skill.name));confirm.append(button(this.tt('confirm'),()=>{const target=this.pendingSlot.slot;this.persistAssignment(()=>assignSkillSlot(h,skill.id,target));},'skill-confirm-replace'),button(this.tt('cancel'),()=>{this.pendingSlot=null;this.render();},'skill-cancel-replace'));body.append(confirm);body.scrollTop=body.scrollHeight;}
  }else body.append(el('p',rank>0&&!locked?this.tt('saveFirst'):this.t('Сначала изучи навык, чтобы добавить его в боевой слот.'),'skill-note'));
 }
 destroy(){globalThis.window?.removeEventListener?.('resize',this.onResize);document.removeEventListener('keydown',this.onEscape);this.button?.removeEventListener('click',this.onClick);this.close();}
}
