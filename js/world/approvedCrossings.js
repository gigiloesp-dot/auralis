// AUR-218: two owner-approved river crossings. Their approaches connect to
// existing access trails on both banks without changing authored road IDs.
const path=(id,width,coordinates)=>({
 id,width,secondary:true,accessTrail:true,
 points:coordinates.map(([x,y])=>({x,y}))
});
const FOREST=[
 path('aur218-forest-deck',92,[[6805,9736],[7029,9764]]),
 path('aur218-forest-west',42,[[6645,9790],[6725,9710],[6805,9736]]),
 path('aur218-forest-east',42,[[7029,9764],[7079,9674],[7329,9444],[7659,9104],[7839,9034],[7859,9004],[7889,8854],[7829,8790]])
];
const ANCIENT=[
 path('aur218-ancient-deck',92,[[8608,2300],[8832,2300]]),
 path('aur218-ancient-west',42,[[7728,3060],[7688,2940],[7688,2850],[7738,2750],[7878,2630],[8208,2530],[8568,2370],[8608,2300]]),
 path('aur218-ancient-east',42,[[8832,2300],[9032,2140],[9072,2140]])
];
export const approvedCrossingPaths=region=>region==='forest'?FOREST:region==='ancient'?ANCIENT:[];

// These are the two fixed foreground crowns that cover the new Forest deck
// from the isometric camera. Their collision, placement and depth stay intact.
export const isForestCrossingCanopy=d=>(
 (d.kind==='oak'&&Math.hypot(d.x-7039.46,d.y-9885.44)<1)||
 (d.kind==='pine'&&Math.hypot(d.x-7078.42,d.y-9832.71)<1)
);
