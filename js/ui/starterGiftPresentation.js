// The same little hand-crafted chest is reused at each milestone. Keep the
// dark silhouette and bronze clasp readable against the actual mobile HUD.
export const starterGiftIcon=`<svg width="35" height="31" viewBox="0 0 58 48" aria-hidden="true">
 <defs>
  <linearGradient id="starter-lid" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#b4824d"/><stop offset=".34" stop-color="#795430"/><stop offset="1" stop-color="#51351f"/></linearGradient>
  <linearGradient id="starter-front" x2=".15" y2="1"><stop stop-color="#936039"/><stop offset=".56" stop-color="#68472d"/><stop offset="1" stop-color="#392619"/></linearGradient>
  <linearGradient id="starter-metal" x2="1" y2=".9"><stop stop-color="#69695c"/><stop offset=".4" stop-color="#3a3933"/><stop offset="1" stop-color="#22231e"/></linearGradient>
  <linearGradient id="starter-bronze" x2=".92" y2="1"><stop stop-color="#e0b56c"/><stop offset=".58" stop-color="#ad7e43"/><stop offset="1" stop-color="#654628"/></linearGradient>
 </defs>
 <ellipse cx="29" cy="42.5" rx="26" ry="3.3" fill="#17150f" opacity=".8"/>
 <path d="M5 22 10 12Q12 8 18 7L42 4Q48 5 51 9L55 18 54 34 47 39 12 43 4 38Z" fill="#351f15" stroke="#1b1610" stroke-width="2.1" stroke-linejoin="round"/>
 <path d="m44 19 10-1v16l-8 5-2-2Z" fill="#493127"/>
 <path d="m6 22 39-4 1 21-35 3-6-4Z" fill="url(#starter-front)" stroke="#2b2218" stroke-width="1.2"/>
 <path d="m6 21 5-10q4-3 10-4l22-3q7 1 11 14l-9 4z" fill="url(#starter-lid)" stroke="#302217" stroke-width="1.3"/>
 <path d="M12 14q8-1 16-3l11-2m-30 9 10-.4 19-4m-26 13 9-1 9-.5m-17 8q7-2 12-1l6-.7m1 4 9-1M45 6l3 5 3 6" fill="none" stroke="#d3a26b" stroke-opacity=".53" stroke-width=".8" stroke-linecap="round"/>
 <path d="m9 17 10-1m-6 14 12-1m-8 10 12-1m8-3 5-.5" fill="none" stroke="#352316" stroke-opacity=".9" stroke-width=".8" stroke-linecap="round"/>
 <path d="m14 10 5-1-3 10-1 21-4 1 1-22Zm25-5 5-.6 3.5 13.6 1 21-5 1-1-21Z" fill="url(#starter-metal)" stroke="#29271e" stroke-width="1.2" stroke-linejoin="round"/>
 <path d="m13 19 3.5-9m-3.5 22 .7-9m28.7-17.5 3.5 12.8 1 17" fill="none" stroke="#a1977b" stroke-width=".85" stroke-opacity=".66" stroke-linecap="round"/>
 <path d="M6 22 44 19l10-2m-48 21 6 4m34-4 8-5" fill="none" stroke="#9e7350" stroke-width="1.05" stroke-linecap="round"/>
 <path d="m25 18 9-1 L35 26 31 30 25 27Z" fill="url(#starter-bronze)" stroke="#46301c" stroke-width="1.2"/>
 <path d="M29.5 22.2a1.2 1.2 0 0 1 1.4 1.65l.4 2.45-2.25.18.25-2.4a1.2 1.2 0 0 1 .2-1.88Z" fill="#332718"/>
 <path d="M27 19.5l4.8-.6M5 25l2.7.7m40-4.1 3-.8" fill="none" stroke="#eec788" stroke-width=".7" stroke-opacity=".7" stroke-linecap="round"/>
 <path d="M15.3 14.8h.1m-.9 10h.1m-.6 10h.1m30.1-20.2h.1m1.3 8h.1m.5 11h.1" stroke="#c1ab80" stroke-linecap="round" stroke-width="1.45"/>
</svg>`;
const copy={
 ru:{name:level=>'Сундук '+level+'-го уровня',step:'Награда за уровень',open:'Открыть сундук',locked:'Откроется на уровне',earned:'Награда получена',all:'Все награды сундука получены.',bag:'Освободи места в рюкзаке:',potions:'Освободи место в сумке для зелий: нужно по',save:'Не удалось сохранить награду. Попробуй ещё раз.',invalid:'Эта награда больше недоступна.',gold:'Золото',hp:'Зелье здоровья',mp:'Зелье маны'},
 en:{name:level=>'Level '+level+' chest',step:'Reward for level',open:'Open chest',locked:'Unlocks at level',earned:'Reward claimed',all:'All chest rewards claimed.',bag:'Free up backpack slots:',potions:'Free space in your potion pouch for each type:',save:'Could not save your reward. Try again.',invalid:'This reward is no longer available.',gold:'Gold',hp:'Health potion',mp:'Mana potion'},
 es:{name:level=>'Cofre de nivel '+level,step:'Recompensa del nivel',open:'Abrir cofre',locked:'Se desbloquea en el nivel',earned:'Recompensa recogida',all:'Has recogido todas las recompensas del cofre.',bag:'Libera espacios en la mochila:',potions:'Haz sitio en tu bolsa de pociones para cada tipo:',save:'No se pudo guardar la recompensa. Inténtalo otra vez.',invalid:'Esta recompensa ya no está disponible.',gold:'Oro',hp:'Poción de salud',mp:'Poción de maná'}
};
export const starterGiftText=language=>copy[language]||copy.ru;
