import {craftingRecipes,craftPreview,craftItem,craftingSources} from '../systems/crafting.js';
import {npcShopCategory} from '../npc/shopCategories.js';
import {CLASS_NAMES,className} from '../i18n/entityNames.js';
import {itemDefinition,itemName} from '../equipment/items.js';
import {equipmentSlotName} from './equipmentText.js';
import {itemArt,itemSummary} from './itemPresentation.js';
import {itemRarityLabel} from './gearLabels.js';
import {REGIONS} from '../world/worldData.js';
import {craftingText} from './craftingText.js';
const node=(tag,text,className)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(className)e.className=className;return e;};
const values=(recipes,key)=>[...new Set(recipes.map(r=>r[key]))];
const rarityOrder=['common','uncommon','rare','epic','legendary'];
const emptyFilters=()=>({class:'',type:'',level:'',quality:''});
const RECIPES_PER_PAGE=18;
const kinds={weapon:'weapons',armor:'armor',consumables:'jewelry'};

export class CraftingView{
 constructor(panel){this.panel=panel;this.reset();}
 reset(){this.filters=emptyFilters();this.page=0;this.selected=null;this.source=null;this.listTop=0;this.detailTop=0;this.status='';}
 text(result){
  const copy=craftingText(this.panel.language),t=this.panel.t;
  return {storage:t.storageFailure,save:t.storageFailure,full:t.full,capacity:t.full,ingredients:copy.materials,materials:copy.materials,funds:copy.funds,gold:copy.funds,level:t.merchantLevel}[result?.reason]||copy.invalid;
 }
 render(){
  const p=this.panel,l=p.language,t=craftingText(l),h=p.scene.hero,npc=p.npc,fmt=new Intl.NumberFormat(l);
  const recipes=craftingRecipes(npc),filter=this.filters;
  const section=node('section',undefined,'npc-craft');section.dataset.craftWorkshop=npcShopCategory(npc)||'';
  const heading=node('div',undefined,'npc-craft-heading');heading.append(node('h3',t[kinds[npcShopCategory(npc)]]||t.workshop),node('span',t.haveGold+': '+fmt.format(h.gold||0),'npc-craft-gold'));section.append(heading);
  const controls=node('div',undefined,'npc-craft-filters');
  const select=(key,choices,labelFor)=>{
   const label=node('label',undefined,'npc-craft-filter');label.append(node('span',t[key]));const input=node('select');input.dataset.craftFilter=key;
   for(const [value,title] of [['',t.all],...choices.map(value=>[String(value),labelFor(value)])]){
    const option=node('option',title);option.value=value;input.append(option);
   }
   if(!choices.some(v=>String(v)===filter[key]))filter[key]='';
   input.value=filter[key];input.disabled=!choices.length;
   input.onchange=()=>{
    this.filters[key]=input.value;this.page=0;this.selected=null;this.source=null;this.listTop=0;this.detailTop=0;this.status='';
    p.render();p.root.querySelector('[data-craft-filter="'+key+'"]')?.focus({preventScroll:true});
   };
   label.append(input);controls.append(label);
  };
  select('class',Object.keys(CLASS_NAMES).filter(id=>recipes.some(r=>r.classes.includes(id))),id=>className(id,l));
  const classRows=recipes.filter(r=>!filter.class||r.classes.includes(filter.class));
  select('type',values(classRows,'slot'),slot=>slot==='scroll'?t.scroll:equipmentSlotName(slot,l));
  const typeRows=classRows.filter(r=>!filter.type||r.slot===filter.type);
  select('level',values(typeRows,'level').sort((a,b)=>a-b),lv=>fmt.format(lv));
  const levelRows=typeRows.filter(r=>!filter.level||String(r.level)===filter.level);
  const qualities=rarityOrder.filter(r=>levelRows.some(item=>item.item.rarity===r));
  select('quality',qualities,rarity=>itemRarityLabel(levelRows.find(r=>r.item.rarity===rarity).item,l));
  const shown=levelRows.filter(r=>!filter.quality||r.item.rarity===filter.quality);
  section.append(controls);
  const content=node('div',undefined,'npc-craft-content'),column=node('div',undefined,'npc-craft-list'),list=node('div',undefined,'npc-craft-catalog');list.setAttribute('aria-label',t.items);
  const detail=node('div',undefined,'npc-craft-detail');column.append(list);content.append(column,detail);section.append(content);p.root.append(section);
  const pages=Math.max(1,Math.ceil(shown.length/RECIPES_PER_PAGE));
  this.page=Math.min(pages-1,this.page);
  if(pages>1){
   const paging=node('nav',undefined,'npc-craft-paging');paging.setAttribute('aria-label',t.items);
   const shift=(delta,which)=>{
    this.page+=delta;this.listTop=0;this.detailTop=0;this.selected=null;this.source=null;this.status='';
    p.render();(p.root.querySelector('[data-craft-page="'+which+'"]:enabled')||p.root.querySelector('[data-craft-page]:enabled'))?.focus({preventScroll:true});
   };
   const prev=p.action('‹',()=>shift(-1,'prev')),next=p.action('›',()=>shift(1,'next'));
   prev.dataset.craftPage='prev';prev.disabled=this.page===0;prev.setAttribute('aria-label',t.previous);
   next.dataset.craftPage='next';next.disabled=this.page>=pages-1;next.setAttribute('aria-label',t.next);
   const label=node('span',(this.page+1)+' / '+pages);label.setAttribute('aria-live','polite');paging.append(prev,label,next);column.append(paging);
  }
  for(const recipe of shown.slice(this.page*RECIPES_PER_PAGE,(this.page+1)*RECIPES_PER_PAGE)){
   const b=p.action('',()=>{
    this.listTop=list.scrollTop;this.detailTop=0;this.selected=recipe.id;this.source=null;this.status='';
    p.render();const target=p.root.querySelector('[data-craft-recipe="'+CSS.escape(recipe.id)+'"]');target?.focus({preventScroll:true});
   });
   b.dataset.craftRecipe=recipe.id;b.setAttribute('aria-pressed',String(recipe.id===this.selected));
   b.append(itemSummary(recipe.item,{language:l,classId:filter.class||recipe.classes[0]}));list.append(b);
  }
  if(!shown.length)list.append(node('p',t.empty));
  list.scrollTop=this.listTop;list.onscroll=()=>{this.listTop=list.scrollTop;};
  const recipe=shown.find(r=>r.id===this.selected);
  if(!recipe){detail.append(node('p',t.choose));return;}
  const preview=craftPreview(h,npc,recipe.id);
  if(!preview?.recipe){detail.append(node('p',this.text(preview)));return;}
  detail.append(itemSummary(recipe.item,{language:l,classId:filter.class||recipe.classes[0]}));
  const requirements=node('div',undefined,'npc-craft-ingredients'),requirementsTitle=node('div',undefined,'npc-craft-title');
  requirementsTitle.append(node('h3',t.ingredients),node('small',t.quantity));requirements.append(requirementsTitle);
  for(const ingredient of preview.ingredients){
   const item={id:ingredient.id,quantity:ingredient.quantity};
   const row=p.action('',()=>{
    this.source=this.source===ingredient.id?null:ingredient.id;this.detailTop=detail.scrollTop;
    p.render();
    p.root.querySelector('[data-craft-material="'+CSS.escape(ingredient.id)+'"]')?.focus({preventScroll:true});
    const sources=p.root.querySelector('.npc-craft-source');if(sources)sources.scrollIntoView({block:'nearest'});
   });
   row.dataset.craftMaterial=ingredient.id;row.setAttribute('aria-expanded',String(this.source===ingredient.id));
   row.append(itemArt(item),node('strong',itemName(item,l)),node('span',fmt.format(ingredient.owned)+' / '+fmt.format(ingredient.quantity),ingredient.owned<ingredient.quantity?'npc-craft-missing':'npc-craft-enough'));
   requirements.append(row);
   if(this.source===ingredient.id){
    const where=node('div',undefined,'npc-craft-source');where.append(node('strong',t.source));
    const sources=craftingSources(ingredient.id);
    for(const src of sources){
     const region=REGIONS[src.region]?.names?.[l]||src.region;
     const name=src.names?.[l]||src.name||t[src.kind];
     const levels=src.minLevel===src.maxLevel?src.minLevel:src.minLevel+'–'+src.maxLevel;
     const quantity=Array.isArray(src.quantity)?src.quantity:[src.quantity,src.quantity];
     const amount=Number.isFinite(quantity[0])?' ×'+fmt.format(quantity[0])+(quantity[1]>quantity[0]?'–'+fmt.format(quantity[1]):''):'';
     const chance=typeof src.chance==='number'?' · '+t.chance.toLocaleLowerCase(l)+': '+new Intl.NumberFormat(l,{style:'percent',maximumFractionDigits:2}).format(src.chance):'';
     const row=node('p',region+' · '+name+(src.minLevel?' · '+t.level+' '+levels:'')+chance+amount);
     where.append(row);
     if(src.examples?.length)where.append(node('small',t.examples+': '+src.examples.map(example=>example[l]||example.ru).filter(Boolean).join(', ')));
    }
    if(!sources.length)where.append(node('p',t.noSource));requirements.append(where);
   }
  }
  detail.append(requirements);
  const cost=node('p',t.fee+': '+fmt.format(preview.gold)+' '+p.t.gold,'npc-craft-fee');detail.append(cost);
  const feedback=node('p',this.status||(!preview.ok?this.text(preview):''),'npc-craft-feedback');
  feedback.setAttribute('role','status');
  const create=p.action(t.create,()=>{
   p.openTradeDialog({title:t.confirm,name:itemName(recipe.item,l),opener:create,price:preview.gold,confirmText:t.create,formatFailure:result=>this.text(result),onConfirm:()=>{
    const live=p.residents().find(n=>n.id===npc.id);
    if(p.scene.hero!==h||p.npc?.id!==npc.id||p.tab!=='craft'||!live||!(h.hp>0))return {ok:false,reason:'invalid'};
    const result=craftItem(h,live,recipe.id,()=>p.scene.save());
    if(result.ok){this.detailTop=detail.scrollTop;this.status=t.created+': '+itemName(recipe.item,l);p.scene.refreshHud?.();p.render();}
    return result;
   }});
  });
  create.dataset.craftCreate=recipe.id;create.disabled=!preview.ok;
  detail.append(create,feedback);detail.scrollTop=this.detailTop;detail.onscroll=()=>{this.detailTop=detail.scrollTop;};
 }
}
