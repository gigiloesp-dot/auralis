import {approvedDungeonPortalImage} from './ApprovedDungeonPortalArt.js';
import {paintPortalMotion,paintSpritePortalMotion} from './PortalMotion.js';

// Decorative only. A cave shares the former gateway's ground anchor and uses
// the same interaction point, depth, and streaming lifetime. Paint once per
// region (four small transparent textures), not on every game frame.
const width=216,height=164,anchorX=108,anchorY=143;
const styles={
 forest:{
  body:['#c0bba0','#818a72','#566352','#334941'],shade:'#223b35',accent:'#73884d',light:'#b2aa6d',floor:'#305852',
  silhouette:[[-90,-3],[-73,-21],[-60,-48],[-49,-62],[-38,-88],[-18,-106],[3,-112],[26,-104],[43,-112],[52,-88],[66,-78],[77,-48],[89,-28],[96,-5],[68,6],[-60,7]],
  crown:[[-45,-69],[-36,-86],[-18,-99],[2,-104],[27,-97],[42,-105],[49,-85],[25,-81],[5,-91],[-14,-80],[-33,-77]],
  kind:'moss',seed:25
 },
 north:{
  body:['#d9e8ef','#8ea8bb','#56748a','#314859'],shade:'#2d4d69',accent:'#a6cddb',light:'#f1f8fb',floor:'#476373',
  silhouette:[[-92,-4],[-78,-25],[-69,-56],[-48,-72],[-45,-100],[-30,-93],[-7,-128],[11,-111],[28,-121],[51,-100],[63,-69],[86,-47],[89,-24],[98,-6],[65,7],[-59,7]],
  crown:[[-49,-80],[-45,-100],[-29,-93],[-7,-128],[11,-111],[28,-121],[48,-100],[39,-91],[16,-101],[-1,-94],[-17,-102],[-29,-82]],
  entrance:[[-35,-5],[-31,-29],[-25,-53],[-16,-72],[-4,-91],[4,-88],[15,-70],[26,-57],[31,-35],[37,-6],[23,1],[-25,0]],
  mouth:[[-26,-5],[-24,-27],[-18,-51],[-10,-69],[-2,-82],[9,-69],[20,-46],[27,-26],[28,-5],[13,0],[-16,0]],
  kind:'snow',seed:82
 },
 ancient:{
  body:['#c7c3ac','#939688','#626e68','#394945'],shade:'#323e3d',accent:'#809077',light:'#d1c5a5',floor:'#53625b',
  silhouette:[[-94,-4],[-77,-20],[-75,-40],[-56,-59],[-53,-82],[-39,-99],[-21,-96],[-14,-113],[10,-112],[28,-101],[47,-103],[56,-84],[72,-74],[78,-49],[90,-38],[98,-5],[73,6],[-67,6]],
  crown:[[-48,-83],[-38,-99],[-21,-96],[-14,-113],[10,-112],[31,-102],[47,-103],[54,-86],[31,-84],[11,-89],[-9,-85],[-29,-82]],
  entrance:[[-43,0],[-43,-48],[-38,-51],[-38,-70],[-29,-83],[27,-83],[39,-70],[39,-51],[44,-48],[44,0],[24,3],[-25,3]],
  mouth:[[-32,-4],[-32,-46],[-30,-50],[-30,-67],[-23,-73],[23,-73],[31,-67],[31,-45],[34,-41],[34,-4],[20,1],[-20,1]],
  kind:'lichen',seed:49
 },
 desert:{
  body:['#e8c897','#b28758','#805b44','#584337'],shade:'#654630',accent:'#b88f64',light:'#e5b789',floor:'#77563e',
  silhouette:[[-96,-4],[-81,-17],[-81,-32],[-64,-45],[-66,-58],[-51,-64],[-52,-81],[-33,-87],[-23,-107],[5,-112],[39,-104],[61,-83],[62,-63],[74,-55],[76,-41],[92,-24],[99,-5],[73,8],[-71,6]],
  crown:[[-51,-80],[-34,-85],[-23,-107],[5,-111],[38,-103],[58,-83],[42,-78],[27,-91],[3,-94],[-20,-92],[-35,-77]],
  entrance:[[-52,-3],[-51,-22],[-45,-42],[-38,-53],[-22,-63],[-8,-67],[11,-66],[29,-61],[43,-50],[50,-36],[55,-4],[32,2],[-29,2]],
  mouth:[[-44,-4],[-43,-20],[-36,-40],[-24,-51],[-9,-58],[10,-57],[26,-51],[37,-40],[43,-24],[45,-4],[28,0],[-23,0]],
  kind:'strata',seed:11
 }
};
Object.freeze(styles);
const defaultFacet=[
 [[-84,-8],[-68,-24],[-58,-48],[-46,-40],[-48,-14],[-60,5]],
 [[-67,-28],[-60,-53],[-47,-62],[-36,-64],[-43,-44],[-52,-33]],
 [[-53,-16],[-47,-44],[-34,-70],[-17,-85],[-8,-75],[-26,-42],[-24,-11]],
 [[-39,-73],[-26,-94],[-14,-97],[-7,-83],[-18,-74]],
 [[-16,-82],[-5,-99],[9,-98],[24,-87],[8,-76]],
 [[2,-73],[13,-90],[41,-90],[51,-66],[31,-61]],
 [[28,-65],[46,-66],[56,-47],[62,-20],[52,-7],[39,-21]],
 [[53,-60],[68,-53],[80,-25],[73,-12],[56,-17]],
 [[72,-17],[87,-25],[99,-5],[77,6],[59,-4]]
];
const cave=[[-40,-5],[-42,-21],[-38,-43],[-30,-60],[-18,-73],[-5,-78],[9,-77],[19,-67],[29,-61],[38,-44],[42,-22],[42,-5],[26,1],[-28,1]];
const interior=[[-31,-5],[-35,-20],[-31,-43],[-22,-60],[-9,-69],[7,-68],[19,-57],[27,-46],[32,-23],[32,-6],[20,0],[-22,0]];
function polygon(ctx,points){
 ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.closePath();
}
const fill=(ctx,points,color)=>{polygon(ctx,points);ctx.fillStyle=color;ctx.fill();};
const stroke=(ctx,points,color,weight=1)=>{
 ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.stroke();
};
function ellipse(ctx,x,y,rx,ry,color){
 ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();
}
function gradient(ctx,x,y,r,stops){
 const g=ctx.createRadialGradient(x,y,0,x,y,r);
 for(const [p,color] of stops)g.addColorStop(p,color);
 return g;
}
function cavePaint(ctx,s){
 let seed=s.seed,roll=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 ctx.save();ctx.translate(anchorX,anchorY);ctx.lineJoin='round';ctx.lineCap='round';
 // Flat grounding stones and light spilled out of the doorway.
 ellipse(ctx,1,1,97,11,'rgba(12,21,24,.24)');ellipse(ctx,0,4,70,10,'rgba(6,23,24,.20)');
 fill(ctx,[[-83,-4],[-47,-2],[-25,3],[-20,10],[-71,10],[-88,4]],s.floor);
 fill(ctx,[[33,-3],[72,-4],[86,4],[73,9],[39,8],[23,4]],s.floor);
 const stone=ctx.createLinearGradient(-24,-121,23,8);
 s.body.forEach((v,i)=>stone.addColorStop(i/3,v));
 fill(ctx,s.silhouette,stone);
 ctx.save();polygon(ctx,s.silhouette);ctx.clip();
 for(let i=0;i<defaultFacet.length;i++){
  const p=defaultFacet[i],color=i%3===0?s.body[1]:i%3===1?s.body[2]:s.body[0];
  const face=ctx.createLinearGradient(p[2][0]-10,p[2][1]-9,p[0][0]+10,p[0][1]+10);
  face.addColorStop(0,color);face.addColorStop(.58,i%2?s.body[1]:color);face.addColorStop(1,s.body[3]);
  ctx.globalAlpha=.56+(i%3)*.09;fill(ctx,p,face);
  ctx.globalAlpha=.62;stroke(ctx,p.slice(0,4),i%2?s.shade:s.light,1.05);
 }
 ctx.globalAlpha=.54;fill(ctx,s.crown,s.kind==='snow'?s.light:s.body[1]);
 ctx.globalAlpha=.65;stroke(ctx,s.crown.slice(0,8),s.light,1.3);
 // Fine strata in warm sandstone, split quartz in ice, lichen / moss otherwise.
 for(let i=0;i<(s.kind==='strata'?28:49);i++){
  const x=-92+184*roll(),y=-129+134*roll(),span=2+roll()*10;
  if(s.kind==='strata'){
   ctx.globalAlpha=.22+roll()*.24;
   stroke(ctx,[[x,y],[x+span,y+.4],[x+span*1.7,y+1.4]],i%2?s.light:s.shade,.65);
  }else if(s.kind==='snow'){
   ctx.globalAlpha=.26+roll()*.35;
   stroke(ctx,[[x,y],[x+span*.43,y+span*.33],[x+span*.62,y+span*.79]],i%3?s.light:s.accent,.8);
  }else{
   ctx.globalAlpha=.30+roll()*.28;
   ellipse(ctx,x,y,span*.42,span*.18,i%5?s.accent:s.light);
  }
 }
 // Mineral speckle and short broken brush strokes. Texture it only once,
 // so this small bake is independent of chunk count or active game frames.
 for(let i=0;i<870;i++){
  const x=-100+200*roll(),y=-129+139*roll(),r=.20+roll()*2.2;
  ctx.globalAlpha=.045+roll()*.13;
  ellipse(ctx,x,y,r,r*.44,i%4?s.body[0]:s.shade);
 }
 if(s.kind==='moss'||s.kind==='lichen'){
  for(let i=0;i<26;i++){
   const side=i<13?-1:1, x=side*(52+roll()*24),y=-2-roll()*38,r=.7+roll()*2.2;
   ctx.globalAlpha=.52;
   ellipse(ctx,x,y,r*1.6,r*.56,i%4?s.accent:s.light);
  }
 }
 ctx.globalAlpha=1;
 ctx.restore();
 polygon(ctx,s.silhouette);ctx.strokeStyle=s.shade;ctx.lineWidth=1.2;ctx.stroke();
 if(s.kind==='lichen'){
  // Broken masonry surrounding the natural cave: a distinct old lintel,
  // broad shoulders, and paired chisel marks still legible at camera scale.
  fill(ctx,[[-44,-74],[-38,-88],[-20,-91],[24,-87],[39,-81],[39,-73],[13,-73],[-26,-71]],s.body[0]);
  fill(ctx,[[-43,-74],[-32,-75],[35,-75],[39,-71],[26,-67],[-34,-68]],s.body[2]);
  stroke(ctx,[[-27,-80],[-14,-81],[-3,-79],[8,-79],[21,-80]],s.shade,1.2);
  for(const x of [-23,-10,8,21])stroke(ctx,[[x,-86],[x+2,-81],[x,-77]],s.shade,.85);
  for(const side of [-1,1]){
   const x=side*45;
   fill(ctx,[[x+side*7,-58],[x-side*4,-55],[x-side*3,-29],[x+side*11,-29],[x+side*14,-40]],s.body[1]);
   fill(ctx,[[x+side*11,-27],[x-side*3,-28],[x-side*3,-4],[x+side*13,-2],[x+side*18,-10]],s.body[2]);
   stroke(ctx,[[x-side*3,-30],[x+side*12,-30],[x+side*15,-33]],s.body[0],1.7);
  }
  fill(ctx,[[-28,0],[32,0],[41,5],[29,10],[-33,10],[-40,6]],s.body[2]);
  stroke(ctx,[[-33,5],[-3,5],[29,6]],s.body[0],1.15);
 }else if(s.kind==='snow'){
  // One split ice horn and secondary smaller calving sheets in the face.
  fill(ctx,[[-37,-89],[-8,-126],[-5,-105],[-17,-78]],'rgba(180,216,237,.74)');
  fill(ctx,[[10,-110],[26,-119],[41,-106],[38,-101],[31,-104],[25,-91]],'rgba(234,248,255,.82)');
  stroke(ctx,[[-33,-88],[-18,-105],[-8,-126]],'rgba(240,249,255,.92)',1.7);
 }else if(s.kind==='strata'){
  // Low arch cut in recognizable layers of wind-shaped sandstone.
  for(const [dy,l,r] of [[-94,-30,42],[-80,-53,62],[-62,-65,65],[-47,-70,77],[-30,-82,86],[-18,-91,92]]){
   const ps=[[l,dy],[l*.72,dy+1],[l*.44,dy-1],[0,dy+2],[r*.46,dy+1],[r*.75,dy+4],[r,dy+3]];
   stroke(ctx,ps,'rgba(78,48,35,.60)',1.35);
   stroke(ctx,ps.map(([x,y])=>[x,y-1.6]),'rgba(234,188,135,.54)',1.2);
  }
 }
 // Angular inner lip and cut, not a freestanding rectangle or a floating oval.
 const opening=s.entrance||cave,inside=s.mouth||interior;
 fill(ctx,opening,'#253840');
 stroke(ctx,opening.slice(0,-2),'rgba(142,187,190,.64)',1.55);
 fill(ctx,inside,'#101f2a');
 ctx.save();polygon(ctx,inside);ctx.clip();
 const blue=gradient(ctx,0,-12,64,[[0,'#c7f7ff'],[.12,'#72ddff'],[.30,'#238fcb'],[.57,'#124971'],[.83,'#132f46'],[1,'#101c27']]);
 ctx.fillStyle=blue;ctx.fillRect(-55,-93,110,97);
 stroke(ctx,[[-29,-10],[-30,-30],[-24,-47],[-17,-57]],'rgba(160,226,255,.52)',1.7);
 stroke(ctx,[[27,-12],[27,-25],[23,-40],[17,-49]],'rgba(116,204,249,.42)',1.3);
 for(let i=0;i<17;i++){
  const x=-23+46*roll(),y=-8-50*roll(),r=.35+roll()*1.7;
  ellipse(ctx,x,y,r,r*.75,i%3?'rgba(152,226,255,.48)':'rgba(220,248,255,.86)');
 }
 ctx.restore();
 ctx.save();ctx.translate(0,3);ctx.scale(1,.31);
 const spill=gradient(ctx,0,0,58,[[0,'rgba(173,248,255,.67)'],[.19,'rgba(90,212,255,.52)'],[.51,'rgba(47,139,220,.28)'],[1,'rgba(35,119,174,0)']]);
 ellipse(ctx,0,0,58,58,spill);ctx.restore();
 stroke(ctx,[[-18,4],[-11,5],[0,6],[12,5],[17,4]],'rgba(185,234,244,.55)',.95);
 // Smaller foundation chunks and one blue-reflecting face either side.
 for(const side of [-1,1]){
  const x=side*53,y=-3;
  fill(ctx,[[x-side*9,y+7],[x-side*3,y-1],[x+side*7,y-5],[x+side*15,y+1],[x+side*17,y+8]],s.body[2]);
  fill(ctx,[[x-side*3,y-1],[x+side*7,y-5],[x+side*15,y+1],[x+side*7,y+3]],s.body[0]);
  stroke(ctx,[[side*40,-10],[side*44,-18],[side*47,-31]],'rgba(94,187,229,.36)',1.25);
 }
 ctx.restore();
}

export function paintDungeonEntrance(scene,region,{arena=false}={}){
 const approved=approvedDungeonPortalImage(scene,region,{arena});
 if(approved)return approved;
 const style=styles[region];if(!style)return null;
 const key='auralis-dungeon-cave-'+region;
 if(!scene.textures.exists(key)){
  const texture=scene.textures.createCanvas(key,width*2,height*2),ctx=texture.context;
  ctx.save();ctx.scale(2,2);cavePaint(ctx,style);ctx.restore();texture.refresh();
 }
 return scene.add.image(0,0,key).setScale(.5).setOrigin(anchorX/width,anchorY/height);
}

// Keep the base image as the marker's first child for existing art readers.
export function paintDungeonEntranceMotion(scene,owner,image,region,{arena=false}={}){
 const key=image?.getData?.('dungeonPortalSprite');
 if(typeof key==='string')return paintSpritePortalMotion(scene,owner,image,key);
 const ancient=region==='ancient',desert=region==='desert';
 return paintPortalMotion(scene,owner,{y:ancient?-36:-34,rx:ancient?22:desert?28:20,ry:ancient?29:27,
  tone:arena?'violet':desert?'ember':region==='north'?'ice':'cyan'});
}
