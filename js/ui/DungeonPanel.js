import {GALA_SANCTUM,GALA_MODES,galaKeyCount} from '../dungeons/galaSanctum.js';
import {itemName} from '../equipment/items.js';
import {CATACOMB_MINION_RESPAWN_MS,CATACOMB_BOSS_RESPAWN_MS} from '../dungeons/catacombData.js';
import {VIPER_KEEP,VIPER_MODES,VIPER_RUN_LIMIT,viperRunsLeft} from '../dungeons/viperKeep.js';
import {DUNGEONS,DIFFICULTIES,dungeonDefinition,canEnterDungeon} from '../dungeons/dungeonSystem.js';
import {dungeonName} from '../dungeons/dungeonData.js';
import {CATACOMB_ENTRANCES,catacombDefinition,nearbyCatacombAction} from '../dungeons/catacombSystem.js';
const TEXT={
 ru:{enter:'Войти',leave:'Покинуть подземелье',choose:'Выбери сложность',level:'Требуемый уровень',close:'Закрыть',reward:'За победу над всеми боссами: опыт и золото. Награды и возрождение боссов отдельные для каждой сложности.',cooldown:'Боссы возрождаются через 60 минут. Пока идёт отсчёт, повторный вход не оживляет убитых мобов.',levelError:'Недостаточный уровень персонажа.',distance:'Подойди ближе ко входу.',dead:'Нельзя войти после смерти.',invalid:'Подземелье недоступно.',inside:'Сначала выйди из текущего подземелья.'},
 en:{enter:'Enter',leave:'Leave dungeon',choose:'Choose difficulty',level:'Required level',close:'Close',reward:'Defeat all bosses for experience and gold. Each difficulty has separate rewards and boss respawns.',cooldown:'Bosses respawn after 60 minutes. Re-entering during the cooldown does not revive defeated mobs.',levelError:'Your character level is too low.',distance:'Move closer to the entrance.',dead:'You cannot enter while dead.',invalid:'Dungeon unavailable.',inside:'Leave your current dungeon first.'},
 es:{enter:'Entrar',leave:'Salir de la mazmorra',choose:'Elige dificultad',level:'Nivel requerido',close:'Cerrar',reward:'Derrota a todos los jefes para ganar experiencia y oro. Cada dificultad tiene recompensas y reapariciones independientes.',cooldown:'Los jefes reaparecen a los 60 minutos. Entrar de nuevo durante la espera no revive a los monstruos derrotados.',levelError:'El nivel de tu personaje es demasiado bajo.',distance:'Acércate a la entrada.',dead:'No puedes entrar mientras estás muerto.',invalid:'Mazmorra no disponible.',inside:'Sal primero de la mazmorra actual.'}
};
const mobReset=CATACOMB_MINION_RESPAWN_MS/60000,bossReset=CATACOMB_BOSS_RESPAWN_MS/60000;
const FARM_TEXT={
 ru:{up:'Подняться на этаж',down:'Спуститься на этаж',leave:'Выйти из катакомб',quick:'Быстрый выход',hint:`Пять этажей для охоты. Монстры возрождаются через ${mobReset} минуты, босс через ${bossReset} минут.`},
 en:{up:'Go up to floor',down:'Go down to floor',leave:'Leave the catacombs',quick:'Quick exit',hint:`Five hunting floors. Monsters respawn after ${mobReset} minutes, the boss after ${bossReset} minutes.`},
 es:{up:'Subir al piso',down:'Bajar al piso',leave:'Salir de las catacumbas',quick:'Salida rápida',hint:`Cinco pisos de caza. Los monstruos reaparecen tras ${mobReset} minutos y el jefe tras ${bossReset} minutos.`}
};
const VIPER_TEXT={
 ru:{left:'Входов сегодня',limit:'Лимит на все три версии общий. Обновляется в полночь по времени Мадрида.',hint:'Пройди залы и победи змея. Добыча ×3, повышенный опыт.',time:'Ориентир: 20–25 мин на зачистку и 10–15 мин на босса.',daily:'На сегодня входы закончились.'},
 en:{left:'Entries left today',limit:'The three tiers share one limit. It resets at midnight Madrid time.',hint:'Clear the halls and defeat the serpent. Triple loot and bonus XP.',time:'Target: 20–25 min to clear the halls, then 10–15 min for the boss.',daily:'No entries left today.'},
 es:{left:'Entradas restantes hoy',limit:'Las tres versiones comparten el límite. Se renueva a medianoche, hora de Madrid.',hint:'Limpia los salones y derrota a la serpiente. Botín triple y experiencia adicional.',time:'Objetivo: 20–25 min para limpiar los salones y 10–15 min para el jefe.',daily:'No quedan entradas hoy.'}
};
const GALA_TEXT={
 ru:{hint:'Добыча и опыт ×3. Пеплогривый дракон может оставить особое кольцо или ожерелье.',price:'Вход расходует один ключ выбранного уровня. Уровень персонажа не ограничен.',time:'Ориентир: 15–20 мин до дракона, бой до 10 мин.',key:'Нет ключа для этой сложности.',storage:'Не удалось сохранить вход. Ключ остался в рюкзаке.'},
 en:{hint:'Triple loot and XP. The Cindercrest Dragon may drop a special ring or necklace.',price:'One key of the selected tier is consumed per entry. There is no character level gate.',time:'Target: 15–20 min to reach the dragon, up to 10 min for the fight.',key:'You do not have a key for this tier.',storage:'Could not save your entry. The key is still in your bag.'},
 es:{hint:'Botín y experiencia triples. El dragón puede soltar un anillo o collar especial.',price:'Cada entrada consume una llave del nivel elegido. No hay requisito de nivel de personaje.',time:'Objetivo: 15–20 min hasta el dragón y hasta 10 min de combate.',key:'No tienes una llave para este nivel.',storage:'No se pudo guardar la entrada. La llave sigue en tu bolsa.'}
};
const ENTRANCES=[...DUNGEONS,...CATACOMB_ENTRANCES,VIPER_KEEP,GALA_SANCTUM];
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
export class DungeonPanel{
 constructor(scene){
  this.scene=scene;this.opened=false;this.language=scene.language||'ru';this.text=TEXT[this.language]||TEXT.ru;
  this.button=el('button','','dungeon-interact');this.button.type='button';this.button.hidden=true;this.button.onclick=()=>{
   const scene=this.scene,hero=scene.hero;
   if(scene.regionContent?.farmCatacomb){
    const action=this.interactionTarget();
    if(action&&hero.hp>0){scene.controls?.reset();scene.withWorldLoading(scene.regionContent.region,()=>scene.world.useCatacombAction(action.direction));}
   }else if(hero.dungeonSession){scene.controls?.reset();scene.withWorldLoading(hero.returnLocation?.region,()=>scene.leaveDungeon?.());}
   else this.show();
  };
  this.root=el('section','','dungeon-panel');this.root.hidden=true;this.root.setAttribute('role','dialog');this.root.setAttribute('aria-modal','true');this.root.setAttribute('aria-label',this.text.choose);document.body.append(this.button,this.root);
  this.onKey=e=>{if(e.key==='Escape')this.close();};document.addEventListener('keydown',this.onKey);
 }
 nearest(){const h=this.scene.hero;return ENTRANCES.filter(d=>d.region===h.region&&Math.hypot(h.x-d.x,h.y-d.y)<=(d.radius||160)).sort((a,b)=>Math.hypot(h.x-a.x,h.y-a.y)-Math.hypot(h.x-b.x,h.y-b.y))[0];}
 interactionTarget(){
  const s=this.scene;
  return s.regionContent?.farmCatacomb?nearbyCatacombAction(s.hero,s.regionContent):s.hero.dungeonSession?s.regionContent?.exit:this.nearest();
 }
 blocked(){return ['inventoryPanel','characterPanel','skillsPanel','npcPanel','storagePanel','savePanel','mapPanel','travelPanel'].some(key=>this.scene[key]?.opened);}
 update(){
  const h=this.scene.hero;if(!h)return;const session=h.dungeonSession;
  if(this.scene.regionContent?.farmCatacomb){
   const portal=this.interactionTarget(),t=FARM_TEXT[this.language]||FARM_TEXT.ru;
   this.button.hidden=this.opened||this.blocked()||!portal||h.hp<=0;
   this.button.textContent=portal?(t[portal.direction]+(portal.toFloor?' '+portal.toFloor:'')):'';
   if(portal)this.button.dataset.catacombAction=portal.direction;else delete this.button.dataset.catacombAction;
   return;
  }
  delete this.button.dataset.catacombAction;
  if(session){const exit=this.scene.regionContent?.exit;this.button.hidden=this.opened||this.blocked()||!exit||h.hp<=0||Math.hypot(h.x-exit.x,h.y-exit.y)>(exit.radius||90);this.button.textContent=this.text.leave;}
  else{const d=this.nearest();this.button.hidden=this.opened||this.blocked()||!d||h.hp<=0;this.button.textContent=d?`${this.text.enter}: ${dungeonName(d,this.language)}`:'';if(this.opened&&!d)this.close();}
 }
 show(){const d=this.nearest();if(!d)return;for(const name of ['inventoryPanel','characterPanel','skillsPanel','npcPanel','storagePanel','savePanel','mapPanel','travelPanel'])this.scene[name]?.close();this.scene.controls?.reset();this.selected=d.id;this.opened=true;this.button.hidden=true;this.root.hidden=false;this.render();}
 close(){this.opened=false;this.root.hidden=true;}
 render(message=''){
  const farm=catacombDefinition(this.selected),d=farm||dungeonDefinition(this.selected),t=this.text;if(!d){this.close();return;}this.root.replaceChildren();const head=el('header');head.append(el('h2',dungeonName(d,this.language)));const close=el('button',t.close);close.type='button';close.onclick=()=>this.close();head.append(close);this.root.append(head);if(d!==GALA_SANCTUM)this.root.append(el('p',`${t.level}: ${d.level}`));
  if(d===GALA_SANCTUM){
   const ui=GALA_TEXT[this.language]||GALA_TEXT.ru,hero=this.scene.hero,choices=el('div','','dungeon-difficulties');
   this.root.append(el('p',ui.hint),el('p',ui.time),el('p',ui.price));
   let hasPass=false;
   for(const mode of Object.values(GALA_MODES)){
    const count=galaKeyCount(hero,mode.key),b=el('button',itemName({id:mode.key},this.language)+' ×'+count);
    b.type='button';b.dataset.galaDifficulty=mode.id;b.style.color=mode.color;b.disabled=count<1;
    hasPass ||= !b.disabled;
    b.onclick=async()=>{
     for(const choice of choices.children)choice.disabled=true;
     const result=await this.scene.withWorldLoading(d.region,()=>this.scene.enterDungeon?.(d.id,mode.id));
     if(result?.ok===false){this.render(ui[result.reason]||t[result.reason==='level'?'levelError':result.reason]||t.invalid);return;}
     this.close();
    };
    choices.append(b);
   }
   const status=el('p',message||(!hasPass?ui.key:''),'dungeon-status');status.setAttribute('role','status');
   this.root.append(choices,status);return;
  }
  if(d===VIPER_KEEP){
   const ui=VIPER_TEXT[this.language]||VIPER_TEXT.ru,hero=this.scene.hero,left=viperRunsLeft(hero),choices=el('div','','dungeon-difficulties');
   this.root.append(el('p',ui.hint),el('p',ui.time),el('p',ui.left+': '+left+'/'+VIPER_RUN_LIMIT),el('p',ui.limit));
   for(const mode of Object.values(VIPER_MODES)){
    const b=el('button',mode.names[this.language]+' · '+mode.level+'+');
    b.type='button';b.dataset.viperDifficulty=mode.id;b.style.color=mode.css;
    b.disabled=left===0||hero.level<mode.level;
    b.onclick=async()=>{
     for(const choice of choices.children)choice.disabled=true;
     const result=await this.scene.withWorldLoading(d.region,()=>this.scene.enterDungeon?.(d.id,mode.id));
     if(result?.ok===false){this.render(ui[result.reason]||t[result.reason==='level'?'levelError':result.reason]||t.invalid);return;}
     this.close();
    };
    choices.append(b);
   }
   const status=el('p',message||(left===0?ui.daily:hero.level<d.level?t.levelError:''),'dungeon-status');
   status.setAttribute('role','status');this.root.append(choices,status);return;
  }
  if(farm){
   const label=FARM_TEXT[this.language]||FARM_TEXT.ru;
   this.root.append(el('p',label.hint));
   const b=el('button',t.enter),status=el('p',message||(this.scene.hero.level<d.level?t.levelError:''),'dungeon-status');
   b.type='button';b.dataset.catacombEnter=d.id;b.disabled=this.scene.hero.level<d.level;
   status.setAttribute('role','status');
   b.onclick=async()=>{b.disabled=true;const result=await this.scene.withWorldLoading(d.region,()=>this.scene.enterDungeon?.(d.id,'easy'));if(result?.ok===false){b.disabled=false;this.render(t[result.reason==='level'?'levelError':result.reason]||t.invalid);return;}this.close();};
   this.root.append(b,status);return;
  }
  this.root.append(el('p',t.reward),el('p',t.cooldown),el('h3',t.choose));
  const choices=el('div','','dungeon-difficulties');for(const mode of Object.values(DIFFICULTIES)){
   const b=el('button',`${mode.names[this.language]||mode.names.ru} · HP/ATK ×${mode.multiplier}`);b.type='button';b.disabled=this.scene.hero.level<d.level;
   b.onclick=async()=>{const allowed=canEnterDungeon(this.scene.hero,d.id,mode.id);if(!allowed.ok){this.render(t[allowed.reason==='level'?'levelError':allowed.reason]||t.invalid);return;}const result=await this.scene.withWorldLoading(d.region,()=>this.scene.enterDungeon?.(d.id,mode.id));if(result?.ok===false){this.render(t[result.reason==='level'?'levelError':result.reason]||t.invalid);return;}this.close();};choices.append(b);
  }
  this.root.append(choices);const status=el('p',message||(this.scene.hero.level<d.level?t.levelError:''),'dungeon-status');status.setAttribute('role','status');this.root.append(status);
 }
 destroy(){document.removeEventListener('keydown',this.onKey);this.button.remove();this.root.remove();this.opened=false;}
}
