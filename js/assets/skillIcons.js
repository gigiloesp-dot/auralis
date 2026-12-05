// One consistent vector icon system, with a distinct drawn motif for each skill.
const colors={warrior:'#e4aa55',archer:'#8fbd68',mage:'#8dbaed',paladin:'#eddd8d',assassin:'#b896d8',cannoneer:'#dd9670'};
const motifs={
 warrior:['M12 36L35 9l5 5-27 24M10 26l13 12M11 37l-4 5','M24 6L39 13v13Q36 37 24 43Q12 37 9 26V13zM24 13v21','M12 11q28-5 24 22q-10 16-25 1M12 11l1 11 10-9M21 32l12-14','M9 26L25 10v31L9 26zM30 17q12 7 0 14M33 10q21 14 0 28','M12 7l25 28-8 8L8 13zM30 7L8 36M26 36h15'],
 archer:['M12 7q29 17 0 34M12 7v34M8 24h33M34 17l7 7-7 7','M9 31l15-21 15 21M9 31h30M16 31v10M32 31v10M24 13v22','M7 15h34M33 9l8 6-8 6M7 25h34M33 19l8 6-8 6M7 35h34M33 29l8 6-8 6','M5 24Q24 3 43 24Q24 45 5 24zM24 17a7 7 0 1 0 0 14a7 7 0 1 0 0-14','M10 7v31M5 32l5 8 5-8M24 3v32M19 29l5 8 5-8M38 7v31M33 32l5 8 5-8'],
 mage:['M25 5Q38 21 34 31Q31 43 20 41Q5 36 13 22Q20 30 25 5z','M24 5l16 9v15L24 43 8 29V14zM24 12v23M14 18l20 12M14 30l20-12','M9 39L39 9M27 8h13v13M19 17l12 12M13 24l11 11M5 13l10 1M34 35l9 4','M24 5v9M24 35v8M5 24h9M35 24h8M10 10l7 7M31 31l7 7M10 38l7-7M31 17l7-7M24 17l7 7-7 7-7-7z','M10 35Q4 23 16 21Q25 18 26 29Q27 42 14 41M20 21L39 5M26 29L43 12M30 33l12-11'],
 paladin:['M19 6h10v13h13v10H29v13H19V29H6V19h13z','M24 6L39 13v14Q36 36 24 42Q12 36 9 27V13zM24 14v20M15 24h18','M20 9h8v11h11v8H28v11h-8V28H9v-8h11zM7 7l5 5M41 7l-5 5M7 41l5-5M41 41l-5-5','M24 4L38 13v15L24 40 10 28V13zM4 33q20 20 40 0M24 13v16M18 21h12','M11 9l13 14 13-14M24 23v19M7 17l17 13 17-13M19 4h10'],
 assassin:['M9 39L32 6l8 10-24 27M9 39l-3 4M12 29l11 9','M8 27Q24 7 40 27M12 28l-5 8M36 28l5 8M19 22l5 5 5-5M15 9l-5-4M33 9l5-4','M11 37L32 7l7 9-23 26M13 29l12 9M8 10q-8 13 1 14q9-1-1-14z','M6 30h15l-7 10M7 16h22l-7 10M23 6h18v18M41 6L20 27','M10 8l28 31M38 8L10 39M8 24h10M30 24h10M24 5v9M24 34v9'],
 cannoneer:['M9 29l7-17 25 10-7 17zM11 18l25 10M10 30l-6 9M33 8l4-4M40 14l5-1','M15 8h18l8 12-6 21H13L7 20zM16 17h16M18 25h12M21 8v9','M7 25l13-10 10 5-13 11zM28 10l12-5M32 20l13-1M28 30l12 6M21 33l8 11','M16 13h16v24H16zM19 7h10v6M20 22h8M24 18v8M9 19l-5-3M39 19l5-3','M24 5l5 12 13-7-6 14 9 7-15 2-6 12-6-12-15-2 9-7-6-14 13 7z']
};
motifs.archer.push(
 'M5 24h37m-9-8 9 8-9 8M14 13v22m9-22v22',
 'M24 7c7 10 13 16 13 23a13 13 0 0 1-26 0c0-7 6-13 13-23zM18 29q3 6 8 7',
 'M7 25h21m-13-8-8 8 8 8M30 12l10 12-10 12',
 'M24 7v9m0 16v9M7 24h9m16 0h9M16 24a8 8 0 1 0 16 0 8 8 0 1 0-16 0z',
 'M8 34l11-18 9 13 12-16m-9 0h9v9',
 'M24 6v36M8 15l32 18M8 33l32-18M21 11l3 5 3-5m-6 26 3-5 3 5',
 'M10 15l14-8 14 8v12c-2 8-8 13-14 16-6-3-12-8-14-16zM17 25q8-11 14 0',
 'M9 35l26-24m-13 1h14v14M11 14l4 4m15 17 4 4',
 'M11 8q18 5 18 17T17 41M37 8q-18 5-18 17t12 16M14 20h20M14 30h20',
 'M9 31h30m-25 8h20M24 6q14 15 5 22-13-3-5-22zM14 12l2 5m21 0-3 5',
 'M14 9l8 24 11-2 5-24m-16 9 15-6M11 15l3 12',
 'M7 28l10-15 6 8 6-11 12 18M14 34h20',
 'M6 22h8l6 12 8-20 5 8h9',
 'M9 25a15 15 0 1 1 6 12M9 25V14m0 11h11M24 14v10l6 4'
);
motifs.assassin.push(
 "M8 35q17-2 30-23m-24 22 17-11m-20 1 4 6-7 5",
 "M6 19q8-10 18 0t18 0M6 27q8-10 18 0t18 0M6 35q8-10 18 0t18 0",
 "M14 34a14 14 0 1 1 20-20m-6 2 7-3 2 7M34 34a14 14 0 0 1-13 3M6 16l7-1 1 8",
 "M24 5l15 19-15 19L9 24zM17 25q7-11 14 0-7 9-14 0zm7-3v6",
 "M8 37L24 15m-4 23 14-22m-4 23 12-19M10 15l4-7 2 7",
 "M24 5l4 15 15 4-15 4-4 15-4-15-15-4 15-4zM11 9l4 5m18 19 4 5",
 "M7 28h23m-15-8-8 8 8 8M18 14l16-6-4 9m-8 0 12-9",
 "M21 7q-17 20-5 24 11 2 10-9zM34 15q-13 14-4 17 9 2 7-8zM23 33q-8 9 0 10 5 0 0-10z",
 "M24 6l14 18-13 18L9 24zM27 8l-9 13 10 3-10 16M5 10l5 4m28 22 5 4",
 "M30 8a17 17 0 1 0 10 25c-13 3-22-9-10-25zM35 10l4 6 6 1-5 5",
 "M12 12l12-6 12 6v14q-1 10-12 16-11-6-12-16zM16 23h16m-8-9v18",
 "M5 24q19-22 38 0-19 22-38 0zm19-7v14m-7-7h14",
 "M13 11h22l-5 7v15l5 5H13l5-5V18zM18 23h12m-12 5h12",
 "M6 34L22 18l7 7 12-15m-11 0h11v11M8 15h10m-5-5v10",
 "M7 27h10l4-13 7 23 4-10h9M23 7h3",
 "M7 20a17 17 0 0 1 31-5m0-7v8h-8M41 28a17 17 0 0 1-31 6m0 7v-8h8M24 13v12l5 3"
);
const cache=new Map();
export function skillIcon(skill){
 const classId=skill.classId||String(skill.id||'warrior_0').split('_')[0],index=Math.max(0,Math.min((motifs[classId]?.length||5)-1,Number(skill.index)||0));
 const key=classId+':'+index;if(cache.has(key))return cache.get(key);
 const path=motifs[classId]?.[index]||motifs.warrior[0],color=colors[classId]||colors.warrior;
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="100%" height="100%" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="10" fill="#172b26" stroke="${color}" stroke-width="2"/><path d="${path}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;cache.set(key,svg);return svg;
}
