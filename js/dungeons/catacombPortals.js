import {approvedCatacombEntrance} from '../world/render/ApprovedDungeonPortalArt.js';
import {paintPortalPulseTarget} from '../world/render/PortalMotion.js';

// Outside portals follow the three marked clearings. Interior identities and
// persistent cooldowns are unchanged; exits resolve the current return point.
export const CATACOMB_PORTALS=Object.freeze([
 {id:'catacomb-troy',region:'north',x:2035,y:15136.96,returnX:2035,returnY:15226.96},
 {id:'catacomb-shadow',region:'ancient',x:1154.47,y:9242.04,returnX:1194.72,returnY:9161.54},
 {id:'catacomb-beast',region:'desert',x:17215,y:4975.98,returnX:17165.08,returnY:5050.86}
].map(Object.freeze));

const STYLES={
 arena:{dark:0x282728,stone:0x756453,light:0xa49276,edge:0xe6ca98,base:0x574b3f,mist:0x71ae9c,glow:0x71dacc,core:0xe2fff0},
 north:{dark:0x233d55,stone:0x49677d,light:0x7999b0,edge:0xcfedff,base:0x304c64,mist:0x6bbfee,glow:0x59d4fc,core:0xd9fbff},
 ancient:{dark:0x29233c,stone:0x56506d,light:0x756e86,edge:0xc2abc3,base:0x382f4a,mist:0x9c6ade,glow:0xb799ff,core:0xf9e3ff},
 desert:{dark:0x553324,stone:0x9c6945,light:0xc59462,edge:0xffd697,base:0x6f4935,mist:0xe89349,glow:0x65e3b8,core:0xedffc6}
};
const STEPS=14;
function arch(w,h,shoulder){
 const points=[[-w,0],[-w,-h+shoulder]];
 for(let i=1;i<=STEPS;i++){
  const a=Math.PI-i*Math.PI/STEPS;
  points.push([Math.cos(a)*w,-h+shoulder-Math.sin(a)*shoulder]);
 }
 return [...points,[w,0]];
}
function polygon(g,points,color,alpha=1){
 g.fillStyle(color,alpha).beginPath().moveTo(...points[0]);for(const p of points.slice(1))g.lineTo(...p);
 g.closePath().fillPath();
}
function stroke(g,points,width,color,alpha=1){
 g.lineStyle(width,color,alpha).beginPath().moveTo(...points[0]);for(const p of points.slice(1))g.lineTo(...p);
 g.strokePath();
}
function inset(g,color,dx=0){
 polygon(g,[[dx-1,-10],[dx-7,-3],[dx-3,1],[dx+4,-4]],color,.65);
}

// A stone arch with a layered, slow pulse, not a freestanding HUD effect.
// Inter-floor links use the same arch, animation and ground anchor as the
// entrance. Quick exits keep their distinct art so they do not imply stairs.
export const CATACOMB_FLOOR_PORTAL_SCALE=2/3;
export function paintCatacombPortal(scene,region,{interior=false,direction='enter'}={}){
 const floorLink=interior&&(direction==='up'||direction==='down');
 const approved=interior&&!floorLink?null:approvedCatacombEntrance(scene,region,direction);
 if(approved)return approved.setScale(floorLink?CATACOMB_FLOOR_PORTAL_SCALE:1);
 if(floorLink){
  const fallback=paintCatacombPortal(scene,region,{direction});
  return fallback.setScale(CATACOMB_FLOOR_PORTAL_SCALE);
 }
 const p=STYLES[region]||STYLES.ancient,body=scene.add.container(0,0),rock=scene.add.graphics();
 const light=scene.add.graphics(),face=scene.add.graphics(),height=interior?84:104;
 body.setData('catacombPortalArt',region);body.setData('portalDirection',direction);body.add([rock,light,face]);
 rock.fillStyle(p.mist,.17).fillEllipse(0,2,interior?107:138,28).fillStyle(p.dark,.64).fillEllipse(0,4,interior?87:125,17);
 if(!interior){
  const summit=region==='north'?[21,-116]:region==='desert'?[4,-117]:[-6,-118];
  polygon(rock,[[-77,0],[-65,-49],[-61,-68],[-38,-88],[-26,-104],summit,[47,-86],[64,-67],[68,-44],[78,0]],p.dark);
  polygon(rock,[[-76,0],[-62,-49],[-44,-74],[-24,-82],[-19,-32],[-42,-2]],p.stone);
  polygon(rock,[[-61,-68],[-38,-88],[-26,-104],summit,[32,-86],[-13,-73],[-31,-82]],p.light);
  polygon(rock,[[16,-81],[47,-85],[64,-67],[68,-44],[78,0],[39,-4],[28,-30]],p.stone);
  polygon(rock,[[44,-74],[60,-63],[65,-41],[75,-5],[51,-17],[45,-48]],p.base);
  stroke(rock,[[-63,-14],[-55,-35],[-44,-45],[-49,-62]],1.8,p.dark);
  stroke(rock,[[57,-14],[50,-37],[37,-47],[39,-64],[53,-67]],1.5,p.dark);
  stroke(rock,[[-52,-69],[-31,-85],[-24,-98],summit],1.2,p.edge,.53);
  if(region==='north'){
   polygon(rock,[[-59,-69],[-44,-83],[-29,-91],[-26,-104],summit,[43,-88],[51,-78],[34,-82],[26,-76],[12,-80],[6,-71],[-8,-81],[-18,-75],[-32,-84],[-43,-71]],p.edge,.92);
   for(const [x,y,length] of [[-60,-54,17],[-53,-59,13],[48,-66,16],[57,-56,19],[63,-48,11]])polygon(rock,[[x-3,y],[x+5,y],[x+1,y+length]],p.edge,.74);
  }else if(region==='desert'){
   for(const [y,x,w] of [[-19,-67,22],[-34,-62,21],[-50,-57,19],[-21,47,19],[-40,47,16],[-65,42,12]])stroke(rock,[[x,y],[x+w*.48,y+2],[x+w,y-2]],2,p.edge,.44);
   polygon(rock,[[-75,0],[-69,-11],[-49,-9],[-39,0]],p.light,.86);
   polygon(rock,[[40,0],[51,-7],[69,-11],[78,0]],p.light,.86);
  }else{
   stroke(rock,[[-69,-25],[-61,-38],[-63,-51],[-55,-64],[-58,-73]],2.8,0x73775c,.8);
   for(const [x,y] of [[-60,-32],[-66,-50],[-56,-59],[52,-35],[57,-45]])rock.fillStyle(0x959b6c,.55).fillEllipse(x,y,7,3.8);
   stroke(rock,[[64,-19],[56,-29],[59,-44],[55,-56]],1.8,0x777960,.66);
  }
 }else{
  polygon(rock,[[-61,0],[-55,-46],[-64,-63],[-46,-85],[-26,-96],[20,-96],[48,-86],[61,-67],[56,-45],[62,0]],p.dark,.94);
  polygon(rock,[[-59,0],[-52,-33],[-51,-58],[-43,-79],[-28,-86],[-25,-53],[-46,0]],p.stone);
  polygon(rock,[[33,-78],[53,-63],[55,-41],[60,0],[44,0],[39,-36]],p.stone);
  stroke(rock,[[-59,-48],[-52,-60],[-42,-63],[-44,-78]],1.5,p.edge,.34);
  stroke(rock,[[45,-79],[48,-69],[56,-66],[54,-56],[57,-44]],1.5,p.edge,.33);
 }
 // Outer ashlar arch. A recessed inner opening has three broad light strokes,
 // tiny embers and varied contrasting cracks so the stone never reads flat.
 polygon(rock,arch(42,height,43),p.stone);
 const outline=arch(42,height,43),inner=arch(28,height-14,35);
 stroke(rock,outline,3,p.edge,.76);
 polygon(rock,inner,p.dark);
 polygon(rock,arch(23,height-20,29),0x111028,.94);
 stroke(rock,inner,2,p.glow,.55);
 for(let i=0;i<7;i++){
  const a=Math.PI-i*Math.PI/6,x=Math.cos(a),y=Math.sin(a);
  stroke(rock,[[x*28,-height+49-y*35],[x*38,-height+43-y*41]],1.5,p.dark,.78);
 }
 for(const x of [-35,35])for(const y of [-12,-31,-51])stroke(rock,[[x-6,y-2],[x,y+1],[x+6,y-1]],1.3,p.dark,.82);
 const floor=[[-48,1],[-33,-7],[33,-7],[48,1],[42,8],[-44,8]];
 polygon(rock,floor,p.base);stroke(rock,[floor[0],floor[1],floor[2],floor[3]],1,p.edge,.94);
 inset(rock,p.edge,-51);inset(rock,p.edge,52);

 const opening=height-20;
 polygon(light,arch(22,opening,29),p.glow,.26);
 stroke(light,[[-17,-18],[-13,-31],[-16,-47],[-6,-63],[-3,-opening+3]],2.3,p.glow,.68);
 stroke(light,[[14,-14],[16,-28],[11,-42],[15,-52],[6,-67]],2,p.core,.73);
 light.fillStyle(p.glow,.20).fillEllipse(0,1,71,16).fillStyle(p.core,.79);
 for(const [x,y,r] of [[-9,-22,1.3],[3,-13,1.0],[15,-32,1.2],[3,-42,.9],[-14,-47,1.15],[-4,-61,1.4],[8,-57,.8]])light.fillCircle(x,y,r);
 const arrowY=interior?-42:-52,chevron=direction==='down'?[[ -8,arrowY-5],[0,arrowY+4],[8,arrowY-5]]:direction==='leave'||direction==='quick'?[[3,arrowY-7],[-5,arrowY],[3,arrowY+7]]:[[-8,arrowY+5],[0,arrowY-4],[8,arrowY+5]];
 if(interior){
  stroke(face,chevron,3,p.glow,.76);stroke(face,chevron,1.4,p.core,.99);
  if(direction==='quick')stroke(face,[[10,arrowY-7],[2,arrowY],[10,arrowY+7]],1.4,p.core,.91);
 }else polygon(face,[[0,-height-4],[7,-height+3],[0,-height+12],[-7,-height+3]],p.core,.89);
 const tone=region==='desert'?'mint':region==='north'?'ice':region==='arena'?'mint':'violet';
 paintPortalPulseTarget(scene,light,light,{tone,low:.60});
 return body;
}
