// Some authored decoration kinds intentionally have no painted atlases.
// Draw them to a single native 2x CanvasTexture once, keeping the original
// 160 x 176 logical cell, ground pivot, and all gameplay geometry.
const W=160,H=176,DENSITY=2;
const KEY='world-material-props-v1';
export const WORLD_MATERIAL_KINDS=Object.freeze(['cliff','ice','ruin1','ruin2']);
const propFrame=kind=>({texture:KEY,frame:kind,scale:1/DENSITY});
export const worldMaterialFrame=(textures,kind)=>WORLD_MATERIAL_KINDS.includes(kind)&&textures.exists(KEY)?propFrame(kind):null;
const rand=(i,seed)=>{let n=Math.imul(i+1,0x45d9f3b)^Math.imul(seed+31,0x27d4eb2d);n=Math.imul(n^(n>>>16),0x45d9f3b);return ((n^(n>>>15))>>>0)/4294967296;};
function path(ctx,points){
 ctx.beginPath();for(let i=0;i<points.length;i++){const [x,y]=points[i];if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);}
}
function poly(ctx,points,fill){path(ctx,points);ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
function line(ctx,points,stroke,width=1){path(ctx,points);ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
function grad(ctx,from,to,stops){const g=ctx.createLinearGradient(...from,...to);stops.forEach(([at,color])=>g.addColorStop(at,color));return g;}
function dot(ctx,x,y,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,r,r*.75,0,0,Math.PI*2);ctx.fill();}
function speckle(ctx,shape,seed,count,palette,rect=[24,38,116,110]){
 ctx.save();path(ctx,shape);ctx.closePath();ctx.clip();
 for(let i=0;i<count;i++){
  const [x,y,w,h]=rect,dx=x+rand(i,seed)*w,dy=y+rand(i,seed+1)*h;
  const r=.21+rand(i,seed+2)*1.12;dot(ctx,dx,dy,r,palette[i%palette.length]);
 }
 ctx.restore();
}
const cliffOutline=[[22,139],[29,83],[32,61],[60,22],[86,27],[108,39],[115,68],[125,104],[137,133],[123,144],[80,156],[46,151]];
function paintCliff(ctx){
 poly(ctx,cliffOutline,grad(ctx,[29,35],[133,150],[[0,'#546673'],[.46,'#637784'],[.78,'#344654'],[1,'#243945']]));
 const strata=[
  [[[22,139],[29,83],[54,59],[71,70],[58,115],[46,151]],'#556b78'],
  [[[31,78],[62,29],[88,51],[71,78],[62,119],[47,143]],'#8295a1'],
  [[[70,66],[91,52],[105,80],[82,103],[87,132],[80,155],[60,151]],'#566c7b'],
  [[[89,52],[109,48],[117,80],[124,103],[137,133],[125,142],[109,120]],'#455966'],
  [[[27,105],[48,88],[40,114],[25,134]],'#72838a'],
  [[[80,115],[103,91],[119,116],[125,142],[111,147],[81,154]],'#395565']
 ];
 for(const [shape,c] of strata)poly(ctx,shape,c);
 const cap=[[30,62],[37,49],[60,22],[86,27],[108,39],[116,65],[102,59],[91,60],[84,52],[78,64],[67,61],[59,77],[48,69],[44,85],[32,86]];
 poly(ctx,cap,grad(ctx,[52,23],[74,87],[[0,'#f1f8fb'],[.48,'#d7e7ec'],[1,'#8ba9be']]));
 poly(ctx,[[37,50],[60,22],[86,27],[100,39],[78,36],[72,48],[59,45],[48,55]],'#fbfdfe');
 for(const [p,c,w] of [
  [[[35,84],[47,87],[57,112],[55,128]],'#344b58',2],
  [[[48,70],[51,88],[59,98],[64,126]],'#a1aeb2',.7],
  [[[85,65],[83,85],[90,101],[86,125],[91,137]],'#283f4c',1.8],
  [[[112,75],[108,86],[115,105],[109,122],[117,138]],'#9aaeb8',1],
  [[[28,130],[58,125],[73,123],[80,119],[97,117]],'#364953',.8],
  [[[47,145],[70,139],[96,135],[110,128]],'#93a5ac',.7]
 ])line(ctx,p,c,w);
 speckle(ctx,cliffOutline,80,330,['#e9f4f31e','#1a252f24','#9ea6a426']);
}
const iceOutline=[[45,76],[58,64],[77,37],[87,62],[96,91],[109,116],[98,147],[71,153],[52,140]];
function paintIce(ctx){
 poly(ctx,iceOutline,grad(ctx,[45,42],[110,146],[[0,'#a5e8f4'],[.55,'#559ebd'],[1,'#2d617d']]));
 poly(ctx,[[45,76],[58,64],[77,37],[74,81],[70,126],[71,153],[52,140]],grad(ctx,[54,57],[73,151],[[0,'#f0fcfd'],[.43,'#a2dceb'],[1,'#4e8eab']]));
 poly(ctx,[[77,37],[87,62],[96,91],[109,116],[98,147],[89,125],[83,84]],'#69a8c0');
 poly(ctx,[[77,42],[80,87],[91,122],[98,147],[71,153],[73,112]],grad(ctx,[70,40],[96,151],[[0,'#b4e9f3'],[1,'#2c7499']]));
 for(const [p,c,w] of [[[[48,80],[60,69],[77,39],[75,85],[72,112]],'#dffbff',1],[[[60,86],[65,106],[58,126]],'#d0f0f3',.85],[[[85,76],[89,89],[101,113]],'#d5f3f6',.7],[[[71,119],[77,123],[86,141]],'#c5edf3',.8],[[[58,131],[68,138],[77,138]],'#d7f0f2',1]])line(ctx,p,c,w);
 speckle(ctx,iceOutline,51,150,['#d5fcff45','#2c668b25','#bce2ef36'],[39,33,73,125]);
}
const ruinBase=[[30,139],[42,108],[68,89],[91,91],[120,106],[130,136],[114,147],[79,156],[55,150]];
function paintRuin(ctx,tall){
 const squat=!tall;
 poly(ctx,ruinBase,grad(ctx,[31,95],[119,154],[[0,'#818779'],[.54,'#5a6157'],[1,'#3b4b42']]));
 for(const [i,p] of [[[36,129],[56,115],[72,114],[77,124],[52,140]],[[62,107],[85,94],[103,103],[82,117]],[[84,125],[107,107],[120,114],[111,132]],[[84,147],[104,133],[124,130],[121,141]]].entries())poly(ctx,p,['#878b78','#777f71','#77786a','#5b695b'][i]);
 speckle(ctx,ruinBase,33,260,['#ddc9aa29','#26382f32','#a6b69a37'],[34,86,95,70]);
 const block=(x,y,w,h,seed)=>{
  const shape=[[x,y+1],[x+w-4,y],[x+w,y+5],[x+w-1,y+h-1],[x+w-8,y+h+1],[x,y+h]];
  poly(ctx,shape,grad(ctx,[x,y],[x+w,y+h],[[0,'#b4b29a'],[.5,'#8e9282'],[1,'#505d52']]));
  poly(ctx,[[x+w-4,y+2],[x+w,y+5],[x+w-1,y+h-1],[x+w-7,y+h],[x+w-8,y+5]],'#5a665c');
  line(ctx,[[x+2,y+2],[x+w-7,y+1],[x+w-5,y+4]],'#d1c9aa',.9);
  line(ctx,[[x+1,y+h-1],[x+8,y+h-1],[x+w-8,y+h]],'#35483c',.8);
  speckle(ctx,shape,seed,32,['#e7e0c740','#39423644','#8b99755e'],[x,y,w,h]);
 };
 // Deep mortar/cladding links the individual blocks into solid piers.
 // A broken lintel's span is still physically supported at both ends.
 poly(ctx,[[51,47],[66,47],[66,120],[51,123]],'#46584b');
 poly(ctx,[[98,squat?47:66],[111,squat?47:66],[111,120],[97,123]],'#455247');
 for(let i=0;i<5;i++){
  block(48+(i%2),51+14*i,22,13,44+i);
  if(squat||i>0)block(96-(i%2),51+14*i,19,13,60+i);
 }
 if(squat){
  poly(ctx,[[43,47],[113,46],[115,53],[51,54]],'#596354');
  block(42,40,37,11,60);block(79.4,40,38.6,11,64);
 }else{
  block(43,45,32,8,7);
  const face=[[63,89],[61,75],[72,57],[80,52],[96,65],[100,82],[93,93],[74,97]];
  poly(ctx,face,grad(ctx,[62,55],[97,96],[[0,'#c4b995'],[.49,'#92886d'],[1,'#576455']]));
  line(ctx,[[67,84],[80,62],[93,84],[67,84]],'#4e6255',3);
  line(ctx,[[68,83],[80,63],[92,83],[68,83]],'#cfbe91',1);
  line(ctx,[[80,69],[80,80]],'#4e6255',1);
  speckle(ctx,face,79,80,['#e7e0c755','#39423644','#8b99755e'],[56,50,45,50]);
 }
 for(let i=0;i<44;i++){
  const x=40+rand(i,88)*81,y=129+rand(i,79)*12;if(y>132+Math.sin(x*.15)*3)dot(ctx,x,y,.7+rand(i,80)*2.1,i%3===0?'#88945d8c':'#566e4599');
 }
}
export function paintWorldMaterialProp(ctx,kind){
 if(!WORLD_MATERIAL_KINDS.includes(kind))return false;
 ctx.lineJoin='round';ctx.lineCap='round';
 const shadow=ctx.createRadialGradient(80,146,4,80,146,53);
 shadow.addColorStop(0,'#14231e6b');shadow.addColorStop(1,'#14231e00');
 ctx.save();ctx.translate(0,104.5);ctx.scale(1,.285);ctx.fillStyle=shadow;ctx.beginPath();ctx.arc(80,146,53,0,Math.PI*2);ctx.fill();ctx.restore();
 if(kind==='cliff')paintCliff(ctx);else if(kind==='ice')paintIce(ctx);else paintRuin(ctx,kind==='ruin2');
 return true;
}
export function ensureWorldMaterialProps(textures){
 if(textures.exists(KEY))return true;
 const atlas=textures.createCanvas?.(KEY,W*2*DENSITY,H*2*DENSITY);
 if(!atlas?.context)return false;
 const ctx=atlas.context;
 for(const [i,kind] of WORLD_MATERIAL_KINDS.entries()){
  const x=i%2*W*DENSITY,y=Math.floor(i/2)*H*DENSITY;
  ctx.save();ctx.translate(x,y);ctx.scale(DENSITY,DENSITY);paintWorldMaterialProp(ctx,kind);ctx.restore();
  atlas.add(kind,0,x,y,W*DENSITY,H*DENSITY);
 }
 atlas.refresh();
 return true;
}
