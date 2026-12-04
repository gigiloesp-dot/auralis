import {snowRockContact} from './snowRockFootprints.js';
import {climateFrame} from '../assets/climateArt.js';
import {environmentFrame} from '../assets/environmentArt.js';
import {projectSurface,unprojectSurface,surfaceDepth} from './surface.js';

// Atlas pixels along the stone-to-ground contact, not the tall face,
// vegetation or soft shadows. Each section is convex for swept collision.
const ordinary=[
 [[104,444],[134,414],[204,397],[236,423],[212,454],[155,466],[109,460]],
 [[189,407],[242,369],[322,376],[394,404],[417,427],[376,444],[267,454]],
 [[235,456],[269,418],[331,406],[375,431],[401,452],[365,475],[280,478],[238,471]]
];
const volcanic=[
 [[32,273],[69,250],[322,247],[353,267],[340,310],[281,332],[183,343],[85,319],[35,296]]
];
const shapes={rock:{sections:ordinary,frame:environmentFrame('rock'),size:512},
 lavaRock:{sections:volcanic,frame:climateFrame('lavaRock'),size:384},
 snowRock:{frame:climateFrame('snowRock'),size:384}};

export function rockObstacle(content,decoration,legacy){
 const shape=shapes[decoration.kind];if(!shape)return legacy;
 // Select the snow trace when used; its surface imports can cycle back here
 // while ChunkWorld is initializing. The contact geometry is unchanged.
 const {frame,size}=shape,sections=decoration.kind==='snowRock'?[snowRockContact]:shape.sections,{x,y,scale}=decoration,anchor=projectSurface(x,y,content),zoom=scale*frame.scale;
 const polygons=sections.map(vertices=>vertices.map(([px,py])=>
  unprojectSurface(anchor.x+(px-frame.originX*size)*zoom,anchor.y+(py-frame.originY*size)*zoom,content)));
 const points=polygons.flat(),xs=points.map(p=>p.x),ys=points.map(p=>p.y);
 return {...legacy,polygons,minX:Math.min(...xs),minY:Math.min(...ys),maxX:Math.max(...xs),maxY:Math.max(...ys),
  r:Math.max(...points.map(p=>Math.hypot(p.x-x,p.y-y)))};
}
export function rockDrawDepth(content,obstacle){
 return Math.max(...obstacle.polygons.flat().map(p=>surfaceDepth(content,p.x,p.y)));
}
