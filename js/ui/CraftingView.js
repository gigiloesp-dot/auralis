import {craftingRecipes,craftPreview,craftItem,craftingSources} from '../systems/crafting.js';
import {npcShopCategory} from '../npc/shopCategories.js';
import {isVipMerchant} from '../npc/settlementVipMerchants.js';
import {CLASS_NAMES,className} from '../i18n/entityNames.js';
import {itemName} from '../equipment/items.js';
import {equipmentSlotName} from './equipmentText.js';
import {itemArt} from './itemPresentation.js';
import {itemRarityLabel} from './gearLabels.js';
import {REGIONS} from '../world/worldData.js';
import {craftingText} from './craftingText.js';
const node=(tag,text,className)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(className)e.className=className;return e;};
const values=(recipes,key)=>[...new Set(recipes.map(r=>r[key]))];
const kinds={weapon:'weapons',armor:'armor',consumables:'jewelry'};
export class CraftingView{
 constructor(panel){this.panel=panel;this.reset();}
 reset(){this.path=[];this.selected=null;this.source=null;this.listTop=0;this.detailTop=0;this.status='';}
 text(result){
  const copy=craftingText(this.panel.language),t=this.panel.t;
  return {storage:t.storageFailure,save:t.storageFailure,full:t.full,capacity:t.full,ingredients:copy.materials,materials:copy.materials,funds:copy.funds,gold:copy.funds,level:t.merchantLevel}[result?.reason]||copy.invalid;
 }
 render(){
  const p=this.panel,l=p.language,t=craftingText(l),h=p.scene.hero,npc=p.npc,fmt=new Intl.NumberFormat(l);
  const vip=isVipMerchant(npc),category=npcShopCategory(npc);
  const stock=craftingRecipes(npc),recipes=vip?stock.filter(r=>r.item.rarity==='legendary'):stock;
  const section=node('section',undefined,'npc-craft');section.dataset.craftWorkshop=vip?'vip':category||'';
  section.setAttribute('aria-label',vip?t.vip:t[kinds[category]]||t.workshop);
  const content=node('div',undefined,'npc-craft-content'),list=node('nav',undefined,'npc-craft-catalog');
  list.setAttribute('aria-label',t.items);
  const detail=node('div',undefined,'npc-craft-detail'),header=node('div',undefined,'npc-craft-fixed');
  const scroller=node('div',undefined,'npc-craft-detail-scroll');detail.append(header,scroller);
  content.append(list,detail);section.append(content);p.root.append(section);
  const remember=()=>{this.listTop=list.scrollTop;this.detailTop=scroller.scrollTop;};
  const restore=(selector,align=false)=>{
   const target=p.root.querySelector(selector);target?.focus({preventScroll:true});
   if(align)target?.scrollIntoView({block:'nearest'});
  };
  const branch=(parent,depth,key,label,rows,renderChildren)=>{
   const id=key+'-'+depth,open=this.path[depth]===key;
   const button=p.action('',()=>{
    remember();this.path=this.path.slice(0,depth);if(!open)this.path.push(key);
    p.render();restore('[data-craft-branch="'+CSS.escape(id)+'"]',true);
   });
   button.dataset.craftBranch=id;button.dataset.craftKey=key;button.setAttribute('aria-expanded',String(open));
   button.append(node('span',open?'▾':'▸','npc-craft-caret'),node('span',label));
   parent.append(button);
   if(open){
    const group=node('div',undefined,'npc-craft-branch');parent.append(group);
    renderChildren(group,rows,depth+1);
   }
  };
  const leaves=(parent,rows)=>{
   for(const recipe of rows){
    const button=p.action('',()=>{
     remember();this.detailTop=0;this.selected=recipe.id;this.source=null;this.status='';
     p.render();restore('[data-craft-recipe="'+CSS.escape(recipe.id)+'"]');
    });
    button.dataset.craftRecipe=recipe.id;button.dataset.craftRarity=recipe.item.rarity;
    button.setAttribute('aria-pressed',String(recipe.id===this.selected));
    const copy=node('span',undefined,'npc-craft-leaf-label');
    copy.append(node('strong',itemName(recipe.item,l)),node('small',itemRarityLabel(recipe.item,l)));
    button.append(itemArt(recipe.item,undefined,recipe.classes[0]),copy);parent.append(button);
   }
  };
  const levels=(parent,rows,d)=>{
   for(const level of values(rows,'level').sort((a,b)=>a-b))
    branch(parent,d,String(level),t.level+' '+fmt.format(level),rows.filter(r=>r.level===level),leaves);
  };
  const types=(parent,rows,d)=>{
   const slots=values(rows,'slot');
   if(slots.length===1)return levels(parent,rows,d);
   for(const slot of slots)
    branch(parent,d,slot,slot==='scroll'?t.scroll:equipmentSlotName(slot,l),rows.filter(r=>r.slot===slot),levels);
  };
  const classes=(parent,rows,d)=>{
   for(const id of Object.keys(CLASS_NAMES).filter(id=>rows.some(r=>r.slot!=='scroll'&&r.classes.includes(id))))
    branch(parent,d,id,className(id,l),rows.filter(r=>r.slot!=='scroll'&&r.classes.includes(id)),types);
   const scrolls=rows.filter(r=>r.slot==='scroll');
   if(scrolls.length)branch(parent,d,'scroll',t.scroll,scrolls,levels);
  };
  if(vip)for(const [kind,label]of [['weapon',t.vipWeapons],['armor',t.armor]]){
   const rows=recipes.filter(r=>r.category===kind);if(rows.length)branch(list,0,kind,label,rows,classes);
  }
  else if(category==='consumables'){
   for(const [slot,label] of [['amulet',t.necklaces],['ring',t.rings],['scroll',t.enchantingScrolls],['galaKey',t.galaKeys]]){
    const rows=recipes.filter(recipe=>recipe.slot===slot);
    if(rows.length)branch(list,0,slot,label,rows,levels);
   }
  }else classes(list,recipes,0);
  if(!recipes.length)list.append(node('p',t.empty));
  list.scrollTop=this.listTop;list.onscroll=()=>{this.listTop=list.scrollTop;};
  const recipe=recipes.find(r=>r.id===this.selected);
  if(!recipe){header.append(node('p',t.choose));return;}
  const preview=craftPreview(h,npc,recipe.id);
  if(!preview?.recipe){header.append(node('p',this.text(preview)));return;}
  const title=node('div',undefined,'npc-craft-fixed-title');
  title.append(itemArt(recipe.item,undefined,recipe.classes[0]),node('strong',itemName(recipe.item,l)));
  header.append(title);
  const terms=node('div',undefined,'npc-craft-terms');
  terms.append(node('span',t.fee+': '+fmt.format(preview.gold)+' / '+fmt.format(preview.ownedGold)+' '+p.t.gold,'npc-craft-fee'),node('strong',fmt.format(100)+'%'));
  header.append(terms);
  const requirements=node('div',undefined,'npc-craft-ingredients'),requirementsTitle=node('div',undefined,'npc-craft-title');
  requirementsTitle.append(node('h3',t.ingredients),node('small',t.quantity));requirements.append(requirementsTitle);
  for(const ingredient of preview.ingredients){
   const item={id:ingredient.id,quantity:ingredient.quantity};
   const row=p.action('',()=>{
    this.source=this.source===ingredient.id?null:ingredient.id;this.detailTop=scroller.scrollTop;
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
  scroller.append(requirements);
  const feedback=node('p',this.status||(!preview.ok?this.text(preview):''),'npc-craft-feedback');
  feedback.setAttribute('role','status');
  const create=p.action(t.create,()=>{
   p.openTradeDialog({title:t.confirm,name:itemName(recipe.item,l),opener:create,price:preview.gold,confirmText:t.create,formatFailure:result=>this.text(result),onConfirm:()=>{
    const live=p.residents().find(n=>n.id===npc.id);
    if(p.scene.hero!==h||p.npc?.id!==npc.id||p.tab!=='craft'||!live||!(h.hp>0))return {ok:false,reason:'invalid'};
    const result=craftItem(h,live,recipe.id,()=>p.scene.save());
    if(result.ok){this.detailTop=scroller.scrollTop;this.status=t.created+': '+itemName(recipe.item,l);p.scene.refreshHud?.();p.render();}
    return result;
   }});
  });
  create.dataset.craftCreate=recipe.id;create.disabled=!preview.ok;
  header.append(create);scroller.append(feedback);scroller.scrollTop=this.detailTop;scroller.onscroll=()=>{this.detailTop=scroller.scrollTop;};
 }
}
