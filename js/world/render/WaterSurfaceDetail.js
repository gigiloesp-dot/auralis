// Small, deterministic shapes painted into the streamed ground texture.
// Dimensions are in unprojected world units, so this ink is stable as the
// camera pans and has no separate draw calls during the frame.
const ink=(a,b,c=0)=>{const n=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return n-Math.floor(n);};
const night={shade:0x102e33,reflect:0x76beb5,glint:0xd9eee0,bottom:0x6da58a};
export const WATER_DETAIL=Object.freeze({
 forest:night,north:{shade:0x173951,reflect:0x7bb5cb,glint:0xe9f9ff,bottom:0x9ecfd2},
 ancient:{shade:0x182d36,reflect:0x8db6a4,glint:0xd9edd1,bottom:0x9bb193},
 desert:{shade:0x1c4d48,reflect:0x7ac6b7,glint:0xe8fadd,bottom:0xa0c694},
 cave:{shade:0x122937,reflect:0x729ba3,glint:0xbbd8d2,bottom:0x679486}
});
const dot=(x,y)=>({x,y});
export function paintStillSurface(g,chunk,{x,y,rx,ry,contains,tone='forest',detail=1}){
 if(x+rx<chunk.x||x-rx>chunk.x+chunk.width||y+ry<chunk.y||y-ry>chunk.y+chunk.height)return;
 const t=WATER_DETAIL[tone]||night,step=Math.max(13,23/detail);
 // Bend neighboring ribbons together with a slow phase field. They appear
 // as broken reflected shapes rather than a grid of identical squiggles.
 const project=(x,y)=>dot(x-chunk.x,y-chunk.y);
 for(let j=Math.floor(Math.max(y-ry,chunk.y-38)/step);j*step<Math.min(y+ry,chunk.y+chunk.height+38);j++)
  for(let i=Math.floor(Math.max(x-rx,chunk.x-38)/step);i*step<Math.min(x+rx,chunk.x+chunk.width+38);i++){
   const h=ink(i,j),v=ink(j,i,3),wx=(i+h*.94)*step,wy=(j+v*.94)*step;
   const band=.5+.5*Math.sin(wx*.017+wy*.027+.7*Math.sin(wy*.043)),
    long=5+ink(i,j,7)*23,depth=1.5+band*5,bow=(ink(i,j,5)-.55)*7;
   const a=[];
   for(let p=0;p<7;p++){const u=p/6,d=(u-.5)*long,k=Math.sin(u*Math.PI)*bow; a.push(dot(wx+d+k,wy-d+k));}
   // All highlights must stay in the water, including the bottom shading.
   if(!a.every(p=>contains(p.x,p.y)&&contains(p.x+depth,p.y+depth)))continue;
   const lower=a.map((p,k)=>{const off=depth*Math.sin(k*Math.PI/6);return dot(p.x+off,p.y+off);}).reverse();
   g.fillStyle(h>.40?t.reflect:t.shade,.09+band*.16).fillPoints([...a,...lower].map(p=>project(p.x,p.y)),true);
   if(v>.44)g.lineStyle(v>.85?.9:.7,v>.73?t.glint:t.bottom,.10+band*.22).strokePoints(a.slice(1,6).map(p=>project(p.x,p.y)),false);
   if(v>.90&&band>.35){
    const p=a[3];g.fillStyle(t.glint,.39).fillEllipse(p.x-chunk.x,p.y-chunk.y,2.4,1.35);
   }
  }
}
