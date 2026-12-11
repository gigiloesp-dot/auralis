// Display-only palette. The existing regional raster is the source of every
// hill, forest and dune; the atlas never invents or moves geography.
const palettes={
 forest:{paper:[225,211,172],ink:[66,68,39],tint:[123,134,77],shore:'#785d38',water:'#74a1ac',waterEdge:'#426878'},
 north:{paper:[221,222,210],ink:[50,64,76],tint:[107,136,151],shore:'#6e6c63',water:'#80a9bc',waterEdge:'#486b83'},
 ancient:{paper:[223,208,184],ink:[72,57,62],tint:[133,115,126],shore:'#785d50',water:'#7899ad',waterEdge:'#465f76'},
 desert:{paper:[235,208,154],ink:[101,66,34],tint:[182,122,61],shore:'#8c6138',water:'#6e9fa8',waterEdge:'#456c75'},
};
const cave={paper:[220,206,173],ink:[70,58,47],tint:[126,108,81],shore:'#7a654b',water:'#719fa9',waterEdge:'#4d6972'};
export const atlasPalette=(id,dungeon=false)=>dungeon?cave:palettes[id]||palettes.forest;
const clamp=(x,low=0,high=1)=>Math.min(high,Math.max(low,x));
const grainAt=(x,y)=>(Math.imul(x+28657,374761393)^Math.imul(y+109,668265263))>>>0;
const rgb=(rgb)=>`rgb(${rgb.join(' ')})`;
export function atlasPaper(ctx,w,h,palette){
 const vignette=ctx.createRadialGradient(w*.49,h*.46,0,w*.5,h*.5,Math.hypot(w,h)*.54);
 vignette.addColorStop(0,rgb(palette.paper.map(x=>Math.min(255,x+22))));vignette.addColorStop(.7,rgb(palette.paper));vignette.addColorStop(1,rgb(palette.paper.map((x,i)=>x-[29,35,47][i])));
 ctx.fillStyle=vignette;ctx.fillRect(0,0,w,h);
 // Deterministic fibers: no texture downloads and no repaint during movement.
 const im=ctx.getImageData(0,0,w,h),data=im.data;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const hash=grainAt(x,y),cloud=Math.sin(.024*x+.014*y)*Math.sin(.034*y-.016*x),n=((hash^(hash>>>13))&15)*.64-5+cloud*3;
  const off=(x+y*w)*4;for(let i=0;i<3;i++)data[off+i]+=n;
 }
 ctx.putImageData(im,0,0);
}
export function atlasTopography(ctx,w,h,palette){
 const im=ctx.getImageData(0,0,w,h),data=im.data,lum=new Uint8Array(w*h);
 for(let i=0,k=0;i<data.length;i+=4,k++)lum[k]=(data[i]*.26+data[i+1]*.6+data[i+2]*.14);
 // Fine ink follows the actual terrain edges instead of masking the map
 // with a static illustration. The pale midtones leave labels legible.
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const k=x+y*w,i=k*4,l=lum[k],r=data[i],g=data[i+1],b=data[i+2];
  const edge=(lum[k+(x+1<w?1:0)]-lum[k-(x>0?1:0)]+lum[k+(y+1<h?w:0)]-lum[k-(y>0?w:0)])*.5;
  const shade=clamp(.17+(123-l)*.0035+clamp(edge*.009,-.10,.28),.03,.73);
  const hatch=(x+2*y)%9<2?clamp((132-l+Math.max(0,edge)*2)*.0011,0,.075):0;
  const chromaR=(r-l)*.28,chromaG=(g-l)*.28,chromaB=(b-l)*.28;
  const blue=clamp((b-Math.max(r,g)+5)*.021,0,.35),warm=clamp((r-g)*.08,0,3),grain=((grainAt(x,y)>>>24)&7)-3.5;
  for(let ch=0;ch<3;ch++){
   const paper=palette.paper[ch]+17,land=paper*(1-shade-hatch)+palette.ink[ch]*(shade+hatch);
   data[i+ch]=land*(1-blue)+[99,143,158][ch]*blue+(palette.tint[ch]-paper)*.045+(ch===0?chromaR:ch===1?chromaG:chromaB)+warm*[1,.25,-.6][ch]+grain;
  }
 }
 ctx.putImageData(im,0,0);
}
