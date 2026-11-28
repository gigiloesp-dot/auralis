import {uiText,uiLanguage} from '../i18n/uiText.js';
import {skillEffect} from '../combat/skillRuntime.js';
import {skillDescription,skillAdditionalDetails} from './skillDescriptions.js';
import {getSkills,skillRank} from '../skills/skillData.js';
import {getPassiveSkills,skillPanelText} from '../skills/passiveSkills.js';
import {assignSkillSlot,removeSkillSlot,equippedSkillSlot,normalizeSkillSlots} from '../skills/skillSlots.js';
import {createSkillDraft,draftSkillRank,draftSkillChanges,changeSkillDraft,saveSkillDraft} from '../skills/skillDraft.js';
import {skillTreeText,skillBranch,skillBranches} from '../skills/skillTree.js';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const iconNode=(skill,cls='skill-icon')=>{const node=el('span',undefined,cls);node.innerHTML=skill.iconSvg;node.setAttribute('aria-hidden','true');return node;};
const button=(label,callback,cls='')=>{const b=el('button',label,cls);b.type='button';b.onclick=callback;return b;};
export class SkillsPanel{
 constructor(scene){this.scene=scene;this.root=document.getElementById('skills-panel');this.root.className=((this.root.className||'')+' skill-tree-panel').trim();this.button=document.getElementById('skills-btn');this.opened=false;this.selected='active';this.branch='all';this.detailId=null;this.draft=null;this.pendingSlot=null;this.message='';this.onClick=()=>this.toggle();this.button?.addEventListener('click',this.onClick);this.onEscape=e=>{if(e.key==='Escape'&&this.opened)this.close();};document.addEventListener('keydown',this.onEscape);}
 get language(){return uiLanguage(this.scene);}
 t(key){return uiText(key,this.language);}
 tt(key){return skillTreeText(key,this.language);}
 toggle(){this.opened?this.close():this.show();}
 show(){this.scene.closePanels?.(this);for(const name of ['mapPanel','dungeonPanel','travelPanel','savePanel','storagePanel','npcPanel','inventoryPanel','characterPanel'])this.scene[name]?.close();this.scene.controls?.reset?.();this.draft=createSkillDraft(this.scene.hero);this.pendingSlot=null;this.message='';this.opened=true;this.root.hidden=false;this.render();}
 close(){this.opened=false;this.detailId=null;this.pendingSlot=null;this.draft=null;this.root.hidden=true;}
 selectSkill(id){this.selected=id.startsWith('passive_')?'passive':'active';this.detailId=id;this.pendingSlot=null;this.message='';this.render();}
 finishDetail(detail){const actions=el('div',undefined,'skill-detail-actions');for(const action of detail.querySelectorAll('.skill-point-actions'))actions.append(action);const body=el('div',undefined,'skill-detail-body');while(detail.firstChild)body.append(detail.firstChild);detail.replaceChildren(body);if(actions.childNodes.length)detail.append(actions);}
 change(id,delta){if(changeSkillDraft(this.scene.hero,this.draft,id,delta)){this.message='';this.render();}}
 saveDraft(){const result=saveSkillDraft(this.scene.hero,this.draft,()=>this.scene.save());this.message=result.ok?'saved':result.reason==='stale'?'stale':'saveFailed';if(result.ok){this.draft=createSkillDraft(this.scene.hero);this.scene.refreshSkillSlots?.();}this.render();}
 persistAssignment(change){const h=this.scene.hero,previous=h.skillSlots;
  if(!change())return;let saved=false;try{saved=this.scene.save()!==false;}catch{}
  if(!saved){h.skillSlots=previous;this.message='saveFailed';}else{this.message='';this.scene.refreshSkillSlots?.();}this.pendingSlot=null;this.render();
 }
 chooseSlot(skill,slot){const h=this.scene.hero;if(skillRank(h,skill.id)<1||h.level<skill.level)return;const assigned=normalizeSkillSlots(h)[slot-1];if(assigned&&assigned!==skill.id){this.pendingSlot={id:skill.id,slot};this.render();}else this.persistAssignment(()=>assignSkillSlot(h,skill.id,slot));}
 render(){
  const h=this.scene.hero,skills=getSkills(h.classId,this.language),r=this.root,oldList=r.querySelector('.skill-tree-grid'),oldBody=r.querySelector('.skill-detail-body'),scroll={treeTop:oldList?.scrollTop||0,treeLeft:oldList?.scrollLeft||0,detail:this.renderedDetailId===this.detailId&&this.renderedType===this.selected?(oldBody?.scrollTop||0):0};if(!this.draft)this.draft=createSkillDraft(h);r.replaceChildren();
  const head=el('header',undefined,'skill-heading'),close=button('✕',()=>this.close());close.setAttribute('aria-label',this.tt('close'));
  head.append(el('h2',this.t('Навыки · ')+(h.name||this.t('Герой'))),el('span',this.t('Очки навыков: ')+this.draft.points),close);r.append(head);
  const tabs=el('nav',undefined,'skill-tabs skill-type-tabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label',skillPanelText('types',this.language));
  for(const type of ['active','passive']){const tab=button(skillPanelText(type,this.language),()=>{this.selected=type;this.detailId=null;this.pendingSlot=null;this.render();},type===this.selected?'active':'');tab.id='skills-tab-'+type;tab.dataset.skillType=type;tab.setAttribute('role','tab');tab.setAttribute('aria-selected',String(type===this.selected));tab.setAttribute('aria-controls','skills-list-'+type);tab.tabIndex=type===this.selected?0:-1;tab.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();this.selected=e.key==='Home'?'active':e.key==='End'?'passive':type==='active'?'passive':'active';this.detailId=null;this.pendingSlot=null;this.render();this.root.querySelector('#skills-tab-'+this.selected)?.focus();};tabs.append(tab);}const toolbar=el('div',undefined,'skill-toolbar');toolbar.append(tabs);r.append(toolbar);
  const assigned=normalizeSkillSlots(h),slots=el('div',undefined,'skill-equipped-slots');slots.append(el('strong',this.t('Боевые слоты:')));
  for(let i=0;i<4;i++){const skill=skills.find(s=>s.id===assigned[i]);const b=button(String(i+1),()=>{if(skill)this.selectSkill(skill.id);},skill?'filled':'empty');b.setAttribute('aria-label',String(i+1)+(skill?' · '+skill.name:this.t(' · свободен')));if(skill){b.prepend(iconNode(skill,'skill-slot-icon'));b.title=skill.name;}slots.append(b);}toolbar.append(slots);
  const passive=this.selected==='passive',group=passive?getPassiveSkills(h.classId,this.language):skills;
  const layout=el('div',undefined,'skill-layout');r.append(layout);const tree=el('section',undefined,'skill-tree');layout.append(tree);
  if(!passive){const branches=el('nav',undefined,'skill-branch-tabs');branches.setAttribute('aria-label',this.tt('all'));for(const key of ['all',...skillBranches(skills)]){const b=button(this.tt(key),()=>{this.branch=key;this.render();},this.branch===key?'active':'');b.dataset.skillBranch=key;b.setAttribute('aria-pressed',String(this.branch===key));branches.append(b);}tree.append(branches);}
  const list=el('div',undefined,'skill-list skill-tree-grid');list.id='skills-list-'+this.selected;list.setAttribute('role','tabpanel');list.setAttribute('aria-labelledby','skills-tab-'+this.selected);tree.append(list);
  const branchKeys=passive?['passive']:skillBranches(skills).filter(key=>this.branch==='all'||this.branch===key),rows=new Map(branchKeys.map(key=>[key,2]));
  list.style.gridTemplateColumns='repeat('+branchKeys.length+', minmax(108px, 1fr))';
  for(let index=0;index<branchKeys.length;index++){const key=branchKeys[index],heading=el('h3',passive?skillPanelText('automatic',this.language):this.tt(key),'skill-branch-title');heading.style.gridColumn=String(index+1);heading.style.gridRow='1';list.append(heading);}
  // DOM order follows the unchanged catalog even when CSS arranges nodes into
  // separate role branches. Keyboard and assistive navigation remain stable.
  for(const skill of group){const branch=passive?'passive':skillBranch(skill);if(!branchKeys.includes(branch))continue;const rank=passive?skill.rank:draftSkillRank(this.draft,skill.id),locked=h.level<skill.level,slot=passive?null:equippedSkillSlot(h,skill.id);const card=button('',()=>this.selectSkill(skill.id),'skill-card skill-select'+(this.detailId===skill.id?' selected':'')+(locked?' skill-locked':'')+(rank>0?' skill-learned':''));card.style.gridColumn=String(branchKeys.indexOf(branch)+1);card.style.gridRow=String(rows.get(branch));rows.set(branch,rows.get(branch)+1);card.dataset.skillId=skill.id;card.dataset.rank=String(rank);card.dataset.locked=String(locked);card.setAttribute('aria-label',skill.name+' · '+this.tt('rank')+' '+rank+(locked?' · '+this.tt('locked'):''));card.setAttribute('aria-pressed',String(this.detailId===skill.id));card.append(iconNode(skill));const info=el('span',undefined,'skill-info');info.append(el('strong',skill.name),el('span',this.tt('rank')+' '+rank+(passive?'/1':'/5')+(slot?this.t(' · Слот ')+slot:'')),el('small',(locked?'🔒 ':'')+this.t('Уровень ')+skill.level));if(!passive&&rank!==skillRank(h,skill.id))info.append(el('span','+'+(rank-skillRank(h,skill.id))+' · '+this.tt('draft'),'skill-draft-badge'));card.append(info);list.append(card);}
  if(!passive)tree.append(el('p',this.tt('independent'),'skill-tree-note'));
  const detail=el('aside',undefined,'skill-detail');detail.setAttribute('aria-label',this.t('Описание навыка'));layout.append(detail);
  const skill=group.find(s=>s.id===this.detailId);
  if(!skill){detail.append(el('h3',this.t('Описание навыка')),el('p',passive?skillPanelText('hint',this.language):this.tt('choose')));}
  else if(passive){detail.append(iconNode(skill),el('h3',skill.name),el('p',this.tt('type')+': '+skillPanelText('passive',this.language)),el('p',skill.description),el('p',this.t('Требуемый уровень: ')+skill.level,'skill-stat'),el('p',skillPanelText('rank',this.language),'skill-stat'),el('p',skillPanelText('hint',this.language),'skill-note'));}
  else this.renderActiveDetail(detail,skill,assigned,skills);
  this.finishDetail(detail);
  const footer=el('footer',undefined,'skill-draft-footer');const note=el('span',this.message?this.tt(this.message):this.tt('draftHint'),'skill-draft-status');note.setAttribute('role','status');footer.append(note);const save=button(this.tt('save')+' ('+draftSkillChanges(this.draft)+')',()=>this.saveDraft(),'skill-save');save.disabled=draftSkillChanges(this.draft)===0;footer.append(save);r.append(footer);list.scrollTop=scroll.treeTop;list.scrollLeft=scroll.treeLeft;detail.querySelector('.skill-detail-body').scrollTop=scroll.detail;this.renderedDetailId=this.detailId;this.renderedType=this.selected;
 }
 renderActiveDetail(detail,skill,assigned,skills){
  const h=this.scene.hero,rank=draftSkillRank(this.draft,skill.id),savedRank=skillRank(h,skill.id),slot=equippedSkillSlot(h,skill.id),locked=h.level<skill.level,effect=skillEffect(h.classId,skill.index);
  detail.append(iconNode(skill),el('h3',skill.name),el('p',this.tt('type')+': '+skillPanelText('active',this.language),'skill-stat'),el('p',this.tt('purpose')+': '+skill.description));
  for(const line of [this.t('Требуемый уровень: ')+skill.level,this.t('Изучено: ')+savedRank+' / 5'+(rank!==savedRank?' · '+this.tt('draft')+' '+rank:''),this.t('Мана: ')+skill.mana,this.t('Перезарядка: ')+skill.cooldown+this.t(' сек.')])detail.append(el('p',line,'skill-stat'));
  detail.append(el('h4',this.tt('current')),el('p',rank?skillDescription(skill,rank,effect,this.language):this.tt('unlearned'),'skill-note skill-current-rank'));
  if(rank)for(const line of skillAdditionalDetails(skill,rank,h,this.language))detail.append(el('p',line,'skill-note skill-current-value'));
  if(rank<5){detail.append(el('h4',this.tt('next')),el('p',skillDescription(skill,rank+1,effect,this.language),'skill-note skill-next-rank'));for(const line of skillAdditionalDetails(skill,rank+1,h,this.language))detail.append(el('p',line,'skill-note skill-next-value'));}else detail.append(el('p',this.tt('max'),'skill-note'));
  if(locked)detail.append(el('p',this.t('Навык пока недоступен по уровню.'),'skill-unavailable'));
  else if(rank<5&&this.draft.points<1)detail.append(el('p',this.tt('noPoints'),'skill-unavailable'));
  const actions=el('div',undefined,'skill-point-actions'),minus=button('−',()=>this.change(skill.id,-1),'skill-minus'),plus=button('+',()=>this.change(skill.id,1),'skill-learn');minus.setAttribute('aria-label',this.tt('undo'));plus.setAttribute('aria-label',this.t('Изучить / улучшить (+1)'));minus.disabled=rank<=savedRank;plus.disabled=locked||rank>=5||this.draft.points<1;actions.append(minus,el('span',this.tt('rank')+' '+rank+'/5'),plus);detail.append(actions);
  if(savedRank>0&&!locked){
   detail.append(el('h4',slot?this.t('Установлен в слот ')+slot:this.t('Добавить в слот')));const choices=el('div',undefined,'skill-slot-choices');
   for(let i=1;i<=4;i++){const current=skills.find(s=>s.id===assigned[i-1]),label=String(i)+(current?' · '+current.name:this.t(' · свободен'));const b=button('',()=>this.chooseSlot(skill,i),slot===i?'active':'');if(current)b.append(iconNode(current,'skill-slot-icon'));b.append(el('span',label));b.dataset.slot=String(i);b.setAttribute('aria-label',label);choices.append(b);}detail.append(choices);
   if(this.pendingSlot?.id===skill.id){const confirm=el('div',undefined,'skill-replace-confirm');confirm.setAttribute('role','group');confirm.setAttribute('aria-label',this.tt('replace'));const current=skills.find(s=>s.id===assigned[this.pendingSlot.slot-1]);confirm.append(el('p',this.tt('replace')+' '+this.pendingSlot.slot+' · '+(current?.name||'')+' → '+skill.name));confirm.append(button(this.tt('confirm'),()=>{const target=this.pendingSlot.slot;this.persistAssignment(()=>assignSkillSlot(h,skill.id,target));},'skill-confirm-replace'),button(this.tt('cancel'),()=>{this.pendingSlot=null;this.render();},'skill-cancel-replace'));detail.append(confirm);}
   if(slot)detail.append(button(this.t('Снять из слота ')+slot,()=>this.persistAssignment(()=>removeSkillSlot(h,skill.id)),'skill-remove'));
  }else detail.append(el('p',rank>0&&!locked?this.tt('saveFirst'):this.t('Сначала изучи навык, чтобы добавить его в боевой слот.'),'skill-note'));
 }
 destroy(){document.removeEventListener('keydown',this.onEscape);this.button?.removeEventListener('click',this.onClick);this.close();}
}
