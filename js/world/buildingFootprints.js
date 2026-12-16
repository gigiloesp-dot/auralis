import {climateFrame} from '../assets/climateArt.js';
import {desertFrame} from '../assets/desertArt.js';
import {environmentFrame} from '../assets/environmentArt.js';
import {unprojectSurface,projectSurface,surfaceDepth} from './surface.js';

// Convex sections traced in source-frame pixels at the ground contact, not
// sprite alpha bounds: roof, plants and shadows must not block ground travel.
const painted={
 house:[[[80,405],[218,319],[436,364],[300,473]],[[114,417],[152,402],[203,435],[162,455]]],
 ruin:[[[55,412],[110,388],[186,414],[169,453],[84,454]],[[290,417],[337,381],[460,405],[408,451],[332,442]]]
};
const desert={
 house:[[[55,403],[210,330],[455,374],[320,450]],[[111,420],[167,399],[230,424],[193,458],[119,451]]],
 tower:[[[70,426],[135,376],[217,395],[212,449],[129,452]],[[290,398],[349,378],[424,431],[376,451],[297,452]]],
 wall:[[[35,421],[87,380],[190,396],[218,423],[164,452],[79,441]],[[238,434],[291,394],[413,392],[463,433],[420,451],[291,455]]]
};
const climate={
 ruinHouse:[[[45,285],[177,238],[318,278],[197,331],[118,308]]],
 ivyWall:[[[41,323],[68,286],[130,265],[179,301],[151,325],[87,344]],[[220,258],[242,226],[304,218],[341,254],[294,283],[250,285]]],
 ruinTower:[[[64,305],[132,258],[227,253],[302,309],[236,340],[131,332]]]
};
// Final play-space footprints at the stone/ground contact. Keep the
// historical wider-scale placement templates above solely for plot stability.
// Standalone arches keep the prior two-pier trace and full arch opening.
const cityContact={
 ruinHouse:[[[45,285],[172,235],[315,276],[318,289],[270,312],[195,339],[118,319],[48,299]]],
 ruinTower:[[[64,305],[132,258],[227,253],[302,309],[302,318],[236,345],[131,340]]]
};
const fallback={
 house:[[[20,124],[78,97],[138,124],[78,150]]],
 ruin:[[[30,139],[72,112],[130,136],[80,155]]],
 ruin1:[[[30,139],[72,112],[130,136],[80,155]]],
 ruin2:[[[30,139],[72,112],[130,136],[80,155]]]
};

// Largest possible offset is bounded by the 2x Forest sprite scale. Used
// only to find neighboring chunks; exact collision uses the polygons.
export const BUILDING_CHUNK_REACH=400;
export function buildingObstacle(content,decoration,legacy){
 const {kind,x,y,scale}=decoration;
 const current=climate[kind]?{polygons:(decoration.cityGroundContact&&cityContact[kind])||climate[kind],size:384,frame:climateFrame(kind)}:
  content.id==='desert'&&desert[kind]?{polygons:desert[kind],size:512,frame:desertFrame(kind)}:
  painted[kind]?{polygons:painted[kind],size:512,frame:environmentFrame(kind)}:
  fallback[kind]?{polygons:fallback[kind],width:160,height:176,frame:{originX:.5,originY:145/176,scale:1}}:null;
 if(!current)return legacy;
 const anchor=projectSurface(x,y,content),{originX,originY,scale:assetScale}=current.frame;
 const polygons=current.polygons.map(vertices=>vertices.map(([px,py])=>unprojectSurface(anchor.x+(px-originX*(current.size||current.width))*assetScale*scale,anchor.y+(py-originY*(current.size||current.height))*assetScale*scale,content)));
 const points=polygons.flat(),minX=Math.min(...points.map(p=>p.x)),minY=Math.min(...points.map(p=>p.y)),maxX=Math.max(...points.map(p=>p.x)),maxY=Math.max(...points.map(p=>p.y));
 return {...legacy,x,y,r:Math.max(...points.map(p=>Math.hypot(p.x-x,p.y-y))),minX,minY,maxX,maxY,polygons};
}

// Compare actors to the solid front edge, not the artwork's lower transparent
// margin. Keep ordinary houses and all other regions on their prior sorting.
export function cityBuildingDrawDepth(c,obstacle){
 if(!obstacle?.polygons)return undefined;
 return Math.max(...obstacle.polygons.flat().map(p=>surfaceDepth(c,p.x,p.y)));
}
