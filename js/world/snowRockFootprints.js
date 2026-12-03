import {climateFrame} from '../assets/climateArt.js';
import {projectSurface,unprojectSurface,surfaceDepth} from './surface.js';

// Only the reported northern boulders are corrected here. The other
// decorations, including their legacy collision radii, are unchanged.
const reported=new Set(['2510,2415','2650,2510','3033,4605','5367,5915']);
const isReported=(c,d)=>c.id==='north'&&d.kind==='snowRock'&&reported.has(Math.round(d.x)+','+Math.round(d.y));
// Trace hard rock at its contact with the ground, not upper faces, snow
// sprigs, shadows, or the transparent strip below the atlas artwork.
const footprint=[[33,273],[88,250],[266,249],[335,266],[352,294],[302,322],[237,345],[139,345],[77,327],[35,298]];
function contact(c,d,x,y){
 const p=projectSurface(d.x,d.y,c),frame=climateFrame('snowRock'),size=384,scale=frame.scale*d.scale;
 return unprojectSurface(p.x+(x-frame.originX*size)*scale,p.y+(y-frame.originY*size)*scale,c);
}
export function reportedSnowRockObstacle(c,d,legacy){
 if(!isReported(c,d))return legacy;
 const points=footprint.map(([x,y])=>contact(c,d,x,y)),mins=k=>Math.min(...points.map(p=>p[k])),maxs=k=>Math.max(...points.map(p=>p[k]));
 return {...legacy,minX:mins('x'),minY:mins('y'),maxX:maxs('x'),maxY:maxs('y'),polygons:[points],
  r:Math.max(...points.map(p=>Math.hypot(p.x-d.x,p.y-d.y)))};
}
export function snowRockDrawDepth(c,d){
 if(!isReported(c,d))return surfaceDepth(c,d.x,d.y);
 const front=contact(c,d,192,345);
 return surfaceDepth(c,front.x,front.y);
}
