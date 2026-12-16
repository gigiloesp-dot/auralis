// Treat CSS size, logical framing and backing resolution separately. At
// common Android landscape sizes the canvas uses a 2× raster; the pixel cap
// prevents disproportionately expensive buffers on large/low-memory devices.
export function renderMetrics(width,height,dpr=1,memory){
 const low=Number.isFinite(memory)&&memory<=2,budget=low?1_100_000:2_400_000,max=low?1.5:2;
 const density=Math.max(1,Math.min(max,dpr||1,Math.sqrt(budget/(width*height))));
 const backingWidth=Math.max(1,Math.floor(width*density)),backingHeight=Math.max(1,Math.floor(height*density));
 return {width,height,backingWidth,backingHeight,scaleX:backingWidth/width,scaleY:backingHeight/height};
}
