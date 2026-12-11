let t=100000;
Date.now=()=>t;let seed=78755;
Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
process.on('message',m=>{if(Number.isSafeInteger(m.clock)&&m.clock>=t){t=m.clock;process.send?.({clock:t});}});
