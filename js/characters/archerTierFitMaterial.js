// Dark leather/cloth base sampled from each approved item. The icon crops
// have real cut-outs between paired items and around their display silhouettes.
// On the actor the registered pose mask is the coverage, not the icon alpha.
// Do not let gaps in the icon expose the starter outfit under the new piece.
const BASE=[
 [[62,38,26],[87,50,28],[63,37,24]],
 [[54,40,33],[69,53,47],[75,59,53]],
 [[61,41,32],[69,42,29],[80,55,42]],
 [[51,40,34],[62,51,45],[81,67,61]],
 [[59,46,39],[55,43,36],[124,104,84]],
 [[55,31,32],[62,38,36],[93,67,62]],
 [[58,45,33],[115,87,66],[115,86,67]],
 [[69,68,51],[88,67,43],[117,96,75]],
 [[62,39,32],[76,51,39],[88,65,55]],
 [[58,49,43],[69,57,48],[84,74,64]],
 [[61,57,63],[86,67,57],[100,80,68]],
];
// Keep the shaped neckline; do not extend the chest material across it.
const SLOTS=['pants','boots','gloves'];
export const archerFitBacking=(slot,tier)=>BASE[tier-1]?.[SLOTS.indexOf(slot)];
export const archerFitPadding=slot=>slot==='chest'?[10,12,10,7]:slot==='boots'?[15,9,15,4]:[15,9];
